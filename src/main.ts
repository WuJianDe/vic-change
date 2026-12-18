import { Camera } from './camera'
import { drawMakeup } from './makeup'
import { drawHair, type Hair } from './hair'
import type { Look } from './palette'
import { mountEditor } from './editor'
import coords from './portrait.json'
import altCoords from './portrait-alt.json'
import { sampleFace } from './skinSample'

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!

const canvas = get<HTMLCanvasElement>('#preview')
const ctx = canvas.getContext('2d', { alpha: false })!
const portraits = [new Image(), new Image()]
const landmarks = [coords, altCoords].map(list => list.map(([x, y]) => ({ x: x / 1e6, y: y / 1e6 })))
let portrait = portraits[0]
let demoPoints = landmarks[0]
const switchPortrait = get<HTMLButtonElement>('#switch-portrait')
const mirror = get('.mirror')
const notice = get('#notice')
const quality = get('#quality')
const fit = get<HTMLButtonElement>('#fit')
const eyewear = get<HTMLButtonElement>('#eyewear')
const compare = get<HTMLButtonElement>('#compare')
const cameraButton = get<HTMLButtonElement>('#camera-toggle')
const dialog = get<HTMLDialogElement>('#permission')

let look: Look
let hair: Hair | null = null
let comparing = false
let mode: 'demo' | 'starting' | 'live' = 'demo'
let lastFrame: ImageBitmap | undefined
let points = demoPoints
let statusMessage = ''

function showStatus(message = '') {
  if (message === statusMessage) return
  statusMessage = message
  notice.textContent = message
  notice.hidden = !message
}

// 畫面和定位點來自同一幀，最後才在 CSS 一起鏡像。
function paint() {
  const source = lastFrame ?? portrait
  if (!lastFrame && !portrait.naturalWidth) return
  if (canvas.width !== source.width) canvas.width = source.width
  if (canvas.height !== source.height) canvas.height = source.height
  ctx.drawImage(source, 0, 0)
  if (!comparing && points.length) {
    drawMakeup(ctx, points, look, source, mode === 'live' && eyewear.getAttribute('aria-pressed') === 'true')
    if (hair) drawHair(ctx, points, hair)
  }
}

let sampleStart = 0
let completed = 0

// 只計算完成繪製的新影格，調整色票或按住比較時的重繪不計入。
function updateQuality() {
  const now = performance.now()
  const size = `${canvas.width} × ${canvas.height}`
  if (!sampleStart) {
    sampleStart = now
    completed = 0
    quality.textContent = size
    return
  }
  completed++
  const elapsed = now - sampleStart
  if (elapsed < 1000) return
  quality.textContent = `${size} · ${(completed * 1000 / elapsed).toFixed(1)} FPS`
  completed = 0
  sampleStart = now
}

function setMode(next: typeof mode) {
  mode = next
  mirror.dataset.mode = mode
  sampleStart = 0
  quality.hidden = mode !== 'live'
  if (quality.hidden) quality.textContent = ''
  fit.hidden = mode !== 'live'
  eyewear.hidden = mode !== 'live'
  switchPortrait.hidden = mode !== 'demo'
  picker.sourceChanged()
  const labels = {
    demo: ['示範人像', '開啟鏡頭'],
    starting: ['準備中', '取消開啟'],
    live: ['鏡頭使用中', '關閉鏡頭'],
  }
  get('.status span').textContent = labels[mode][0]
  get('#camera-toggle span').textContent = labels[mode][1]
}

function backToPortrait(message = '') {
  camera.stop()
  lastFrame?.close()
  lastFrame = undefined
  points = demoPoints
  setMode('demo')
  showStatus(message)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  paint()
}

const camera = new Camera((bitmap, landmarks) => {
  lastFrame?.close()
  lastFrame = bitmap
  points = landmarks
  if (mode !== 'live') setMode('live')
  showStatus(points.length ? '' : '請正面看向鏡頭，讓整張臉出現在畫面中')
  paint()
  updateQuality()
}, backToPortrait)

function askToStart(start: boolean) {
  dialog.returnValue = ''
  get('#dialog-title').textContent = start ? '使用攝影機試妝' : '影像與隱私'
  get('#video-settings').hidden = !start
  get('#accept').hidden = !start
  get('button[value="cancel"]').textContent = start ? '取消' : '知道了'
  dialog.showModal()
}

eyewear.onclick = () => {
  const enabled = eyewear.getAttribute('aria-pressed') !== 'true'
  eyewear.setAttribute('aria-pressed', String(enabled))
  get('#eyewear span').textContent = enabled ? '眼鏡模式開啟' : '眼鏡模式'
  paint()
}
fit.onclick = () => {
  const full = mirror.classList.toggle('full')
  fit.ariaLabel = fit.title = full ? '放大置中' : '顯示完整畫面'
}
get('#privacy').onclick = () => askToStart(false)
cameraButton.onclick = () => mode === 'demo' ? askToStart(true) : backToPortrait()
dialog.onclose = () => {
  if (dialog.returnValue !== 'start') return
  setMode('starting')
  showStatus('請允許使用攝影機，正在準備臉部追蹤…')
  const height = Number(get<HTMLSelectElement>('#resolution').value)
  camera.start(height === 720 || height === 1080 ? height : 2160)
}
window.addEventListener('pagehide', () => backToPortrait())

function setCompare(value: boolean) {
  if (value === comparing || (value && compare.disabled)) return
  comparing = value
  compare.setAttribute('aria-pressed', String(value))
  get('#compare span').textContent = value ? '原畫面' : '按住看原畫面'
  paint()
}

compare.onpointerdown = event => {
  if (event.button === 0) setCompare(true)
}
compare.onpointerleave = compare.onpointercancel = compare.onlostpointercapture = () => setCompare(false)
compare.oncontextmenu = event => event.preventDefault()
window.addEventListener('pointerup', () => setCompare(false))
window.addEventListener('blur', () => setCompare(false))
compare.onblur = () => setCompare(false)
compare.onkeydown = event => {
  if (event.code === 'Space' || event.key === 'Enter') {
    event.preventDefault()
    setCompare(true)
  }
}
compare.onkeyup = () => setCompare(false)

const picker = mountEditor((next, style) => {
  look = next
  hair = style
  compare.disabled = !hair && !Object.values(look).some(item => item?.intensity)
  if (compare.disabled) setCompare(false)
  paint()
}, () => mode === 'starting' ? null : sampleFace(lastFrame ?? portrait, points))

switchPortrait.disabled = true
switchPortrait.onclick = () => {
  const i = portrait === portraits[0] ? 1 : 0
  portrait = portraits[i]
  demoPoints = landmarks[i]
  points = demoPoints
  showStatus()
  picker.sourceChanged()
  picker.thumbnails(portrait, demoPoints)
  paint()
}
portraits.forEach((image, i) => {
  image.onload = () => {
    switchPortrait.disabled = portraits.some(item => !item.naturalWidth)
    if (portrait !== image) return
    paint()
    picker.thumbnails(portrait, demoPoints)
  }
  image.onerror = () => {
    if (mode === 'demo') showStatus('無法載入示範人像，請重新整理或開啟鏡頭。')
  }
  image.src = i === 0 ? '/portrait.png' : '/portrait-alt.png'
})
