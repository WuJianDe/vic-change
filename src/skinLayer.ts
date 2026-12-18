import type { PixelPoint, Point, Shade } from './geometry'
import type { Look } from './palette'

// 只在低解析度的臉部區域計算色差，主畫布保留原始影格的細節。
export const resolution = 288
const tail = resolution - 1
const clamp = (x: number) => Math.max(0, Math.min(1, x))
function smooth(t: number) {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}

const median = (a: number[]) => a.sort((u, v) => u - v)[Math.floor(a.length / 2)]

function luma(pixels: Uint8ClampedArray, i: number) {
  return (pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) * 0.25
}

// 從臉頰、額頭取相對色差。每次只和同一幀相比，不用固定膚色範圍。
export function measureLight(image: ImageData, point: PixelPoint) {
  const pixels = image.data
  const lights: number[] = []
  const warmth: number[] = []
  const redness: number[] = []
  for (const index of [50, 280, 205, 425, 151, 101, 330]) {
    const p = point(index)
    const x = Math.min(tail - 1, Math.max(1, Math.round(p.x)))
    const y = Math.min(tail - 1, Math.max(1, Math.round(p.y)))
    let brightness = 0, red = 0, blue = 0
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = ((y + dy) * resolution + x + dx) * 4
        brightness += luma(pixels, i)
        red += pixels[i] - pixels[i + 1]
        blue += pixels[i] - pixels[i + 2]
      }
    }
    lights.push(brightness / 9)
    warmth.push(blue / (brightness + 9 * 48))
    redness.push(red / (brightness + 9 * 48))
  }
  return { brightness: median(lights), warmth: median(warmth), redness: median(redness) }
}

// 眉上網格未必畫到髮際。沿著額頭的延伸線累計仍接近膚色的長度，
// 取樣一旦進入一段深色髮絲就停止，避免因單一亮點跨過髮際。
export function foreheadCoverage(image: ImageData, from: Point, to: Point, brightness: number) {
  let coverage = 0
  let confidence = 1
  for (let step = 0; step < 16; step++) {
    const t = (step + 0.5) / 16
    const x = Math.round(from.x + t * (to.x - from.x))
    const y = Math.round(from.y + t * (to.y - from.y))
    if (x <= 0 || y <= 0 || x >= tail || y >= tail) break
    const i = (y * resolution + x) * 4
    const a = image.data
    // 同時參考上下左右的像素，降低視訊雜訊讓髮際邊界跳動的機會。
    const row = resolution * 4
    const level = (luma(a, i - 4) + luma(a, i + 4) + 2 * luma(a, i)
      + luma(a, i - row) + luma(a, i + row)) / 6
    const weight = smooth((level / Math.max(brightness, 1) - 0.58) / 0.35)
    confidence = Math.min(confidence, weight)
    coverage += confidence
  }
  return coverage / 16
}

// 8 位元 RGB 經 1:2:1 加權後，亮度與亮度差的絕對值都只有 1021 種。
// 每幀重算對應的係數並沿用緩衝區，不再對整張臉重複做相同的除法。
const levels = 4 * 255 + 1
const detailGain = new Float64Array(levels)
const visibility = new Float64Array(levels)
const colorPenalty = new Float64Array(levels)

// 先修正明暗與色偏，再讓原畫面的細紋透出。不同色號的提亮量有上限，
// 由同一幀的中間調決定，避免用白色去填暗部，或讓選擇深色時陰影整片變黑。
export function finishBase(original: ImageData, blurred: ImageData, look: Look, brightness: number) {
  const a = original.data
  const b = blurred.data
  const shade = look.foundation
  const amount = shade?.intensity ?? 0
  const focus = look.softFocus?.intensity ?? 0
  const hex = Number.parseInt(shade?.color.slice(1) ?? '0', 16)
  const r = hex >> 16, g = (hex >> 8) & 255, blue = hex & 255
  const target = (r + g * 2 + blue) * 0.25
  const lift = (target < brightness ? 27 : 20) * Math.tanh((target - brightness) / 108) * amount
  const colorMix = 0.45 * amount
  const strength = 0.14 * amount + 0.46 * focus
  for (let i = 0; i < detailGain.length; i++) {
    const detail = i * 0.25
    detailGain[i] = strength / (1 + detail * detail / 169)
  }
  for (let i = 0; i < a.length; i += 4) {
    const y = luma(a, i)
    const mean = luma(b, i)
    // 在明暗交界減弱柔化。小色斑可被遮蓋，毛髮、輪廓和深色邊緣仍保留。
    const detail = mean - y
    const blend = detailGain[Math.abs(detail) * 4]
    const level = y + detail * blend
    const exposure = clamp((level + 36) / (brightness + 36))
    const delta = lift * (0.42 + 0.58 * exposure) * (lift > 0 ? clamp((255 - level) / 50) : clamp(level / 50))
    // 較深的粉底在亮面不放大色彩飽和度，以免陰影偏橘。
    const chroma = Math.min(1.06, (level + 35) / (target + 35)) * colorMix
    const base = level * colorMix + delta - target * chroma
    const keep = 1 - colorMix
    b[i] = base + r * chroma + (a[i] + (b[i] - a[i]) * blend) * keep
    b[i + 1] = base + g * chroma + (a[i + 1] + (b[i + 1] - a[i + 1]) * blend) * keep
    b[i + 2] = base + blue * chroma + (a[i + 2] + (b[i + 2] - a[i + 2]) * blend) * keep
    b[i + 3] = a[i + 3]
  }
}

// 只掃過旋轉橢圓的外框。明度和膚色分開調整，不會把整塊皮膚塗成色票的顏色。
export function applySkinPatch(image: ImageData, light: ReturnType<typeof measureLight>, shade: Shade,
                               kind: 'correct' | 'base' | 'cover', center: Point, angle: number,
                               rx: number, ry: number) {
  if (rx < 1 || ry < 1) return
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const extentX = Math.hypot(rx * cos, ry * sin)
  const extentY = Math.hypot(rx * sin, ry * cos)
  const left = Math.max(0, Math.floor(center.x - extentX))
  const right = Math.min(image.width, Math.ceil(center.x + extentX))
  const top = Math.max(0, Math.floor(center.y - extentY))
  const bottom = Math.min(image.height, Math.ceil(center.y + extentY))

  const hex = Number.parseInt(shade.color.slice(1), 16)
  const r = hex >> 16, g = (hex >> 8) & 255, blue = hex & 255
  const target = (r + g * 2 + blue) * 0.25
  const { brightness, warmth, redness } = light
  const lift = (target < brightness ? 27 : 20) * Math.tanh((target - brightness) / 108)
  const shadowRange = Math.max(26, brightness * 0.32)
  const pixels = image.data
  for (let y = top; y < bottom; y++) {
    const dy = y + 0.5 - center.y
    let i = (y * image.width + left) * 4
    for (let x = left; x < right; x++, i += 4) {
      const dx = x + 0.5 - center.x
      const u = (dx * cos + dy * sin) / rx
      const v = (dy * cos - dx * sin) / ry
      const edge = 1 - u * u - v * v
      if (edge <= 0 || !pixels[i + 3]) continue

      const amount = smooth(edge / 0.91) * shade.intensity
      const level = luma(pixels, i)
      const red = pixels[i] - pixels[i + 1]
      const warm = pixels[i] - pixels[i + 2]
      const shadow = smooth((brightness - level) / shadowRange)
      const chroma = Math.min(1.06, (level + 35) / (target + 35))
      let targetRed = (r - g) * chroma
      let targetWarm = (r - blue) * chroma
      let strength = 0.45
      let delta = lift * (0.42 + 0.58 * clamp((level + 36) / (brightness + 36)))
      if (kind === 'correct') {
        // 用同一張臉的色差估計青灰程度。暗沉處才提高遮蓋，在正常膚色上少量校色。
        const skinWarm = warmth * (level + 48)
        const grey = smooth((skinWarm - warm) / 30)
        const need = Math.max(grey, shadow)
        targetWarm = 0.58 * skinWarm + 0.42 * targetWarm
        targetRed = 0.58 * redness * (level + 48) + 0.42 * targetRed
        strength = 0.32 + 0.43 * need
        delta = Math.max(0.5, 2 + 14 * shadow + 3 * grey + 0.34 * lift)
      } else if (kind === 'cover') {
        strength = 0.49 + 0.19 * shadow
        delta = 0.62 * delta + 14 * shadow
      }

      // 將兩組色差還原為 RGB，保持原圖的局部明暗與毛孔細節。
      const dr = (targetRed - red) * strength
      const dw = (targetWarm - warm) * strength
      const add = delta * (delta > 0 ? clamp((255 - level) / 48) : clamp(level / 48)) + (2 * dr + dw) * 0.25
      pixels[i] += amount * add
      pixels[i + 1] += amount * (add - dr)
      pixels[i + 2] += amount * (add - dw)
    }
  }
}

// 用能重現目標顏色的最小覆蓋率，讓影格的高頻紋理盡量透出。
function coverage(value: number, delta: number) {
  return delta > 0 ? delta / (255 - value) : delta < 0 ? -delta / value : 0
}

export function isolatePigment(original: ImageData, painted: ImageData, light: ReturnType<typeof measureLight>) {
  const a = original.data
  const b = painted.data
  const brightness = Math.max(1, light.brightness)
  for (let i = 0; i < visibility.length; i++) {
    const y = i * 0.25
    const ratio = y / brightness
    const dark = smooth((ratio - 0.30) / 0.37)
    const flare = smooth((1.85 - ratio) / 0.53) * smooth((251 - y) / 25)
    colorPenalty[i] = 1 - 0.78 * dark
    visibility[i] = dark * flare
  }
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], g = a[i + 1], blue = a[i + 2]
    const dr = b[i] - r, dg = b[i + 1] - g, db = b[i + 2] - blue
    if (!(dr || dg || db) || !a[i + 3]) {
      b[i + 3] = 0
      continue
    }

    const index = r + 2 * g + blue
    const y = index * 0.25
    const warm = (r - blue) / (y + 48)
    const red = (r - g) / (y + 48)
    const deviation = Math.abs(warm - light.warmth) + Math.abs(red - light.redness) * 0.65
    // 額頭陰影、局部泛紅與鬍根不能各自變成遮罩破洞。只有亮度和色偏
    // 同時異常時才大幅退色，並保留非常暗的頭髮、深鏡框與鏡片反光。
    let keep = visibility[index]
    if (blue >= r) {
      const cool = smooth((blue - r + Math.min(0, light.warmth * (y + 48)) + 1) / 30)
      keep *= 1 - cool
    }
    if (deviation > 0.15) keep *= 1 - smooth((deviation - 0.15) / 0.30) * colorPenalty[index]
    const alpha = Math.max(0.04, coverage(r, dr), coverage(g, dg), coverage(blue, db))
    b[i] = r + dr / alpha
    b[i + 1] = g + dg / alpha
    b[i + 2] = blue + db / alpha
    b[i + 3] = alpha * keep * 255
  }
}
