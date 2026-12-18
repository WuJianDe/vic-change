type Point = { x: number; y: number }
type FrameHandler = (bitmap: ImageBitmap, points: Point[], capturedAt: number) => void
type TrackerMessage =
  | { type: 'ready' }
  | { type: 'result'; bitmap: ImageBitmap; points: Point[]; timestamp: number }
  | { type: 'error'; message: string }

interface Session {
  video: HTMLVideoElement
  stream?: MediaStream
  worker?: Worker
  frameId?: number
  next?: { bitmap: ImageBitmap; timestamp: number }
  resultTimer?: ReturnType<typeof setTimeout>
  startupTimer?: ReturnType<typeof setTimeout>
}

function cameraError(error: unknown): string {
  switch (error instanceof Error && error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return '未取得鏡頭權限，請在瀏覽器或 Windows 隱私權設定中允許使用攝影機。'
    case 'NotFoundError':
      return '找不到攝影機，請確認裝置已連接後再試一次。'
    case 'NotReadableError':
    case 'AbortError':
      return '無法讀取攝影機，請確認鏡頭開關，並關閉可能占用鏡頭的程式。'
    default:
      return '無法開啟攝影機，請確認裝置狀態後再試一次。'
  }
}

function releaseStream(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.onended = null
    track.stop()
  }
}

// 各項能力上限不一定能同時達成。保留已取得的尺寸，再優先嘗試最高解析度。
async function preferNativeMode(track: MediaStreamTrack) {
  if (!track.getCapabilities || !track.getSettings || !track.applyConstraints) return
  const caps = track.getCapabilities()
  const current = track.getSettings()
  const width = caps.width?.max ?? current.width
  const height = caps.height?.max ?? current.height
  const frameRate = caps.frameRate?.max ?? current.frameRate
  if (!width || !height || !current.width || !current.height) return
  if (width <= current.width && height <= current.height &&
      (!frameRate || frameRate <= (current.frameRate ?? 0))) return

  await track.applyConstraints({
    width: { min: current.width, ideal: width },
    height: { min: current.height, ideal: height },
    frameRate: { ideal: frameRate },
    advanced: [{ width: { exact: width }, height: { exact: height } }],
  })
}

export class Camera {
  private current: Session | null = null
  private readonly onFrame: FrameHandler
  private readonly onError: (message: string) => void

  constructor(onFrame: FrameHandler, onError: (message: string) => void) {
    this.onFrame = onFrame
    this.onError = onError
  }

  start(height: 720 | 1080 | 2160 = 2160): void {
    this.stop()
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError('請使用 Chrome 或 Edge，並從本機網址或 HTTPS 開啟試妝鏡。')
      return
    }

    const session = { video: document.createElement('video') }
    if (!session.video.requestVideoFrameCallback || !session.video.cancelVideoFrameCallback) {
      this.onError('此瀏覽器無法讀取即時影格，請更新 Chrome 或 Edge 後再試。')
      return
    }
    this.current = session
    void this.open(session, height).catch(error => this.fail(session, cameraError(error)))
  }

  stop(): void {
    const session = this.current
    if (!session) return
    this.current = null
    const { video, worker, stream, frameId } = session
    if (frameId !== undefined) video.cancelVideoFrameCallback(frameId)
    clearTimeout(session.startupTimer)
    clearTimeout(session.resultTimer)
    session.next?.bitmap.close()
    worker?.terminate()
    if (stream) releaseStream(stream)
    video.pause()
    video.srcObject = null
  }

  private fail(session: Session, message: string) {
    if (this.current !== session) return
    this.stop()
    this.onError(message)
  }

  private async open(session: Session, height: number) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: height * 16 / 9 },
        height: { ideal: height },
        frameRate: { ideal: 60 },
      },
      audio: false,
    })

    // 使用者可能在瀏覽器詢問權限時已取消，或已開始下一次試妝。
    if (this.current !== session) {
      releaseStream(stream)
      return
    }
    session.stream = stream
    session.startupTimer = setTimeout(() => {
      this.fail(session, '等待鏡頭或追蹤模型逾時，請重新開啟鏡頭。')
    }, 20000)
    const track = stream.getVideoTracks()[0]
    const disconnected = () => this.fail(session, '攝影機已中斷，請確認連線後重新開啟。')
    if (!track || track.readyState === 'ended') return disconnected()
    track.onended = disconnected
    try {
      if (height === 2160) await preferNativeMode(track)
    } catch {
      // 部分驅動程式不接受重新協商，沿用第一次取得的可用模式。
    }
    if (this.current !== session) return

    const { video } = session
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    video.onerror = disconnected
    await video.play()
    if (this.current !== session) return

    try {
      this.track(session)
    } catch {
      this.fail(session, '無法啟動臉部追蹤，請更新瀏覽器後再試一次。')
    }
  }

  private track(session: Session) {
    const { video } = session
    const worker = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
    session.worker = worker
    let busy = false
    let capturing = false
    let newerFrame = false
    const submit = (bitmap: ImageBitmap, timestamp: number) => {
      busy = true
      session.resultTimer = setTimeout(() => {
        this.fail(session, '臉部追蹤未回應，請重新開啟鏡頭。')
      }, 10000)
      try {
        worker.postMessage({ type: 'frame', bitmap, timestamp, live: true }, [bitmap])
      } catch {
        bitmap.close()
        this.fail(session, '無法讀取鏡頭畫面，請重新開啟鏡頭。')
      }
    }

    // 定位時可同時準備下一幀。最多留一張待送影格，較舊的立即釋放。
    const prepare = async () => {
      capturing = true
      newerFrame = false
      const timestamp = performance.now()
      try {
        const bitmap = await createImageBitmap(video)
        if (this.current !== session) {
          bitmap.close()
          return
        }
        if (busy) {
          session.next?.bitmap.close()
          session.next = { bitmap, timestamp }
        } else {
          submit(bitmap, timestamp)
        }
      } catch {
        this.fail(session, '無法讀取鏡頭畫面，請重新開啟鏡頭。')
      }
      capturing = false
      if (newerFrame && this.current === session) void prepare()
    }
    const capture = () => {
      if (this.current !== session) return
      session.frameId = video.requestVideoFrameCallback(capture)
      if (capturing) newerFrame = true
      else void prepare()
    }

    worker.onerror = worker.onmessageerror = () =>
      this.fail(session, '臉部追蹤發生錯誤，請重新開啟鏡頭。')
    worker.onmessage = ({ data }: MessageEvent<TrackerMessage>) => {
      if (this.current !== session) {
        if (data.type === 'result') data.bitmap.close()
        return
      }
      if (data.type === 'error') {
        this.fail(session, data.message)
      } else if (data.type === 'ready') {
        session.frameId = video.requestVideoFrameCallback(capture)
      } else {
        if (session.startupTimer !== undefined) {
          clearTimeout(session.startupTimer)
          session.startupTimer = undefined
        }
        clearTimeout(session.resultTimer)
        busy = false
        if (session.next) {
          const { bitmap, timestamp } = session.next
          session.next = undefined
          submit(bitmap, timestamp)
        }
        if (this.current !== session) {
          data.bitmap.close()
          return
        }
        try {
          this.onFrame(data.bitmap, data.points, data.timestamp)
        } catch {
          data.bitmap.close()
          this.fail(session, '無法合成試妝畫面，請重新開啟鏡頭。')
        }
      }
    }
  }
}
