import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate as flush } from 'node:timers/promises'
import { Camera } from '../src/camera.ts'

function setup(t) {
  const track = { readyState: 'live', stop() { this.readyState = 'ended' } }
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] }
  const video = {
    async play() {},
    pause() {},
    requestVideoFrameCallback(fn) { this.tick = fn; return 1 },
    cancelVideoFrameCallback() { this.tick = null },
  }
  const worker = {
    sent: [],
    postMessage(data, transfer) {
      assert.deepEqual(transfer, [data.bitmap])
      this.sent.push(data)
    },
    reply(data) { this.onmessage({ data }) },
    terminate() { this.stopped = true },
  }
  const errors = []
  const frames = []
  const camera = new Camera((bitmap) => {
    frames.push(bitmap)
    bitmap.close()
  }, message => errors.push(message))

  navigator.mediaDevices = { getUserMedia: async () => stream }
  globalThis.document = { createElement: () => video }
  globalThis.Worker = class { constructor() { return worker } }
  globalThis.createImageBitmap = async () => ({ close() { this.closed = true } })
  t.after(() => {
    camera.stop()
    delete navigator.mediaDevices
    delete globalThis.document
    delete globalThis.Worker
    delete globalThis.createImageBitmap
  })
  return { camera, video, stream, track, worker, errors, frames }
}

test('向鏡頭要求 4K 60 FPS，裝置另有更高規格時再協商，保留已取得的尺寸', async t => {
  const { camera, track, stream, worker } = setup(t)
  let request, upgrade
  navigator.mediaDevices.getUserMedia = async options => { request = options; return stream }
  track.getCapabilities = () => ({ width: { max: 7680 }, height: { max: 4320 }, frameRate: { max: 120 } })
  track.getSettings = () => ({ width: 3840, height: 2160, frameRate: 60 })
  track.applyConstraints = async options => { upgrade = options }
  camera.start()
  await flush()
  assert.equal(request.audio, false)
  assert.deepEqual(request.video.width, { ideal: 3840 })
  assert.deepEqual(request.video.height, { ideal: 2160 })
  assert.deepEqual(request.video.frameRate, { ideal: 60 })
  assert.deepEqual(upgrade.width, { min: 3840, ideal: 7680 })
  assert.deepEqual(upgrade.height, { min: 2160, ideal: 4320 })
  assert.deepEqual(upgrade.frameRate, { ideal: 120 })
  assert.equal(typeof worker.onmessage, 'function')
})

test('手選 1080p 或 720p 時保留 60 FPS 目標，不再要求最高解析度', async t => {
  const { camera, track, stream } = setup(t)
  const requests = []
  navigator.mediaDevices.getUserMedia = async ({ video }) => { requests.push(video); return stream }
  let queried = false
  track.getCapabilities = () => { queried = true; return {} }
  track.getSettings = () => ({})
  track.applyConstraints = async () => {}
  for (const height of [1080, 720]) {
    track.readyState = 'live'
    camera.start(height)
    await flush()
    camera.stop()
  }
  assert.deepEqual(requests.map(v => [v.width.ideal, v.height.ideal, v.frameRate.ideal]),
    [[1920, 1080, 60], [1280, 720, 60]])
  assert.equal(queried, false)
})

test('裝置不支援最高模式的組合時沿用原本的視訊軌', async t => {
  const { camera, track, video, stream, worker, errors } = setup(t)
  track.getCapabilities = () => ({ width: { max: 1920 }, height: { max: 1080 } })
  track.getSettings = () => ({ width: 1280, height: 720 })
  let attempts = 0
  track.applyConstraints = async () => {
    attempts++
    throw new DOMException('Unsupported mode', 'OverconstrainedError')
  }
  camera.start()
  await flush()
  assert.equal(attempts, 1)
  assert.equal(video.srcObject, stream)
  assert.equal(typeof worker.onmessage, 'function')
  assert.deepEqual(errors, [])
})

test('切換解析度時關閉鏡頭，不會因遲到的設定結果重新開始播放', async t => {
  const { camera, video, worker, track, errors } = setup(t)
  const pending = Promise.withResolvers()
  track.getCapabilities = () => ({ width: { max: 3840 }, height: { max: 2160 } })
  track.getSettings = () => ({ width: 1920, height: 1080 })
  track.applyConstraints = () => pending.promise
  camera.start()
  await flush()
  camera.stop()
  pending.resolve()
  await flush()
  assert.equal(video.srcObject, null)
  assert.equal(track.readyState, 'ended')
  assert.equal(worker.onmessage, undefined)
  assert.deepEqual(errors, [])
})

test('缺少影片影格 API 時先提示更新，不請求攝影機', async t => {
  const { camera, video, errors } = setup(t)
  delete video.requestVideoFrameCallback
  let requested = false
  navigator.mediaDevices.getUserMedia = async () => { requested = true }
  camera.start()
  await flush()
  assert.equal(requested, false)
  assert.match(errors[0], /更新/)
})

test('拒絕鏡頭權限時提示使用者，不啟動追蹤', async t => {
  const { camera, worker, errors } = setup(t)
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError') }
  camera.start()
  await flush()
  assert.match(errors[0], /權限/)
  assert.equal(worker.onmessage, undefined)
})

test('等待授權時取消，仍會釋放稍後才取得的視訊軌', async t => {
  const { camera, stream, track, worker, errors } = setup(t)
  const pending = Promise.withResolvers()
  navigator.mediaDevices.getUserMedia = () => pending.promise
  camera.start()
  camera.stop()
  pending.resolve(stream)
  await flush()
  assert.equal(track.readyState, 'ended')
  assert.equal(worker.onmessage, undefined)
  assert.deepEqual(errors, [])
})

test('關閉鏡頭會取消回呼、停止追蹤並丟棄遲到的影格', async t => {
  const { camera, video, track, worker, frames, errors } = setup(t)
  camera.start()
  await flush()
  worker.reply({ type: 'ready' })
  await video.tick()
  camera.stop()
  worker.reply({ ...worker.sent[0], type: 'result', points: [] })
  assert.equal(track.readyState, 'ended')
  assert.equal(video.srcObject, null)
  assert.equal(video.tick, null)
  assert.equal(worker.stopped, true)
  assert.equal(worker.sent[0].bitmap.closed, true)
  assert.deepEqual(frames, [])
  assert.deepEqual(errors, [])
})

test('預取期間只保留最新一張，關閉後釋放未送出的影格', async t => {
  const { camera, video, worker, frames } = setup(t)
  const snapshots = []
  globalThis.createImageBitmap = async () => {
    const bitmap = { close() { this.closed = true } }
    snapshots.push(bitmap)
    return bitmap
  }
  camera.start()
  await flush()
  worker.reply({ type: 'ready' })
  for (let i = 0; i < 3; i++) {
    video.tick()
    await flush()
  }
  assert.equal(snapshots[1].closed, true)
  assert.equal(worker.sent.length, 1)
  worker.reply({ ...worker.sent[0], type: 'result', points: [] })
  assert.equal(worker.sent[1].bitmap, snapshots[2])
  assert.equal(frames[0], snapshots[0])
  video.tick()
  await flush()
  camera.stop()
  assert.equal(snapshots[3].closed, true)
})

test('第一幀成功後追蹤停止回應，逾時即停止視訊並提示', async t => {
  const { camera, video, worker, track, errors } = setup(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  camera.start()
  await flush()
  worker.reply({ type: 'ready' })
  video.tick()
  await flush()
  worker.reply({ ...worker.sent[0], type: 'result', points: [] })
  t.mock.timers.tick(30000)
  assert.equal(track.readyState, 'live')
  video.tick()
  await flush()
  t.mock.timers.tick(10000)
  assert.equal(track.readyState, 'ended')
  assert.equal(worker.stopped, true)
  assert.match(errors[0], /未回應/)
})

test('合成例外時關閉鏡頭及影格並顯示提示', async t => {
  const { video, track, worker, errors } = setup(t)
  const camera = new Camera(() => { throw new Error('render') }, message => errors.push(message))
  t.after(() => camera.stop())
  camera.start()
  await flush()
  worker.reply({ type: 'ready' })
  video.tick()
  await flush()
  worker.reply({ ...worker.sent[0], type: 'result', points: [] })
  assert.equal(worker.sent[0].bitmap.closed, true)
  assert.equal(track.readyState, 'ended')
  assert.match(errors[0], /合成/)
})

test('裝置斷線會釋放資源並顯示提示', async t => {
  const { camera, video, track, worker, errors } = setup(t)
  camera.start()
  await flush()
  track.onended()
  assert.equal(video.srcObject, null)
  assert.equal(worker.stopped, true)
  assert.match(errors[0], /中斷/)
})

test('追蹤忙碌時合併更新，收到結果後只送最新一幀', async t => {
  const { camera, video, worker, frames } = setup(t)
  camera.start()
  await flush()
  worker.reply({ type: 'ready' })
  await video.tick()
  await video.tick()
  assert.equal(worker.sent.length, 1)
  worker.reply({ ...worker.sent[0], type: 'result', points: [] })
  assert.deepEqual(frames, [worker.sent[0].bitmap])
  await flush()
  assert.equal(worker.sent.length, 2)
  worker.reply({ ...worker.sent[1], type: 'result', points: [] })
  await flush()
  assert.equal(worker.sent.length, 2)
})
