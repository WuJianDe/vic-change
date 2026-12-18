/// <reference lib="webworker" />
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'

type Frame = { type: 'frame'; bitmap: ImageBitmap; timestamp: number; live?: boolean }

// 只縮小定位用的副本，原始影格和正規化座標一起送回畫布。
let analysis: OffscreenCanvasRenderingContext2D | undefined
function trackingInput(frame: ImageBitmap) {
  const { width, height } = frame
  const scale = 768 / Math.max(width, height)
  if (scale >= 1) return frame
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  if (!analysis || analysis.canvas.width !== w || analysis.canvas.height !== h) {
    analysis = new OffscreenCanvas(w, h).getContext('2d', { alpha: false, willReadFrequently: true }) ?? undefined
  }
  if (!analysis) return frame
  analysis.drawImage(frame, 0, 0, w, h)
  return analysis.canvas
}

const worker = self as unknown as Pick<DedicatedWorkerGlobalScope, 'onmessage' | 'postMessage'>

async function start() {
  const tracker = await FaceLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
    baseOptions: { modelAssetPath: '/face_landmarker.task' },
    runningMode: 'VIDEO',
    numFaces: 1,
  })
  worker.onmessage = ({ data }: MessageEvent<Frame>) => {
    const { bitmap, timestamp } = data
    try {
      const result = tracker.detectForVideo(data.live ? trackingInput(bitmap) : bitmap, timestamp)
      const points = result.faceLandmarks[0]?.map(({ x, y }) => ({ x, y })) ?? []
      worker.postMessage({ type: 'result', bitmap, points, timestamp }, [bitmap])
    } catch (error) {
      bitmap.close()
      console.error(error)
      worker.postMessage({ type: 'error', message: '無法分析鏡頭畫面，請重新開啟鏡頭。' })
    }
  }
  worker.postMessage({ type: 'ready' })
}

start().catch(error => {
  console.error(error)
  worker.postMessage({ type: 'error', message: '臉部定位模型載入失敗，請重新整理再試。' })
})
