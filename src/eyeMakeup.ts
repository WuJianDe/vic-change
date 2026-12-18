import { contour, distance, mix, sides, type PixelPoint, type Point, type Shade } from './geometry'
import type { Look } from './palette'

type Context = CanvasRenderingContext2D

// 先靠相乘疊出深淺，再染入少量色相。深眉和睫毛下緣也看得出不同棕色。
function pigment(ctx: Context, shape: Path2D, depth: number, tint: number) {
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = depth
  ctx.fill(shape)
  ctx.globalCompositeOperation = 'color'
  ctx.globalAlpha = tint
  ctx.fill(shape)
}

function powder(ctx: Context, top: Point[], bottom: Point[], width: number, shade: Shade) {
  const high = top.map((p, i) => mix(p, bottom[i], [0.45, 0.22, 0.05, 0.04, 0.18][i]))
  const low = top.map((p, i) => mix(p, bottom[i], [0.5, 0.85, 0.96, 0.96, 0.7][i]))
  const tint = ctx.createLinearGradient(high[0].x, 0, high[4].x, 0)
  tint.addColorStop(0, shade.color + '00')
  tint.addColorStop(0.29, shade.color)
  tint.addColorStop(0.64, shade.color + 'd0')
  tint.addColorStop(1, shade.color + '00')
  // 只在原眉毛之間補色，眉頭和眉尾淡出，留下原本的毛流與空隙。
  ctx.save()
  ctx.fillStyle = tint
  ctx.filter = `blur(${width * 0.042}px)`
  pigment(ctx, contour([...high, ...low.reverse()]), shade.intensity * 0.43, shade.intensity * 0.49)
  ctx.restore()
}

function tintBrows(ctx: Context, top: Point[], bottom: Point[], width: number, shade: Shade) {
  // 眉尾到眉頭依原眉厚度調整染色帶。只改顏色，保留皮膚與毛流的位置。
  const center = shade.finish === 'softArch' ? [0.46, 0.31, 0.24, 0.45, 0.57]
    : shade.finish === 'straightBrow' ? [0.46, 0.65, 0.79, 0.62, 0.36]
    : [0.46, 0.49, 0.5, 0.5, 0.44]
  const radius = [0.03, 0.31, 0.43, 0.46, 0.27]
  const edge = (sign: number) => top.map((p, i) => mix(p, bottom[i], center[i] + sign * radius[i]))
  const band = contour([...edge(-1), ...edge(1).reverse()])
  const tint = ctx.createLinearGradient(top[0].x, 0, bottom[4].x, 0)
  tint.addColorStop(0, shade.color + '00')
  tint.addColorStop(0.26, shade.color)
  tint.addColorStop(0.66, shade.color + 'e6')
  tint.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.filter = `blur(${width * 0.036}px)`
  ctx.fillStyle = tint
  // 提亮比染劑深的毛髮，再疊上色相，保留毛髮間的明暗差。
  ctx.globalCompositeOperation = 'lighten'
  ctx.globalAlpha = 0.36 * shade.intensity
  ctx.fill(band)
  ctx.globalCompositeOperation = 'color'
  ctx.globalAlpha = 0.47 * shade.intensity
  ctx.fill(band)
  ctx.restore()
}

function lens(ctx: Context, point: PixelPoint, index: number, eye: Path2D, open: number, shade: Shade) {
  if (!open) return
  const center = point(index)
  const radiusX = distance(point(index + 1), point(index + 3)) * 0.5
  const radiusY = distance(point(index + 2), point(index + 4)) * 0.5
  if (Math.min(radiusX, radiusY) < 0.04 || Math.max(radiusX, radiusY) > 0.36) return
  ctx.save()
  ctx.clip(eye)
  ctx.translate(center.x, center.y)
  ctx.scale(radiusX, radiusY)
  // 色彩混合保留原有明暗。避開瞳孔、虹膜外緣，不額外點亮整圈虹膜。
  const tint = ctx.createRadialGradient(0, 0, 0.39, 0, 0, 0.93)
  tint.addColorStop(0, shade.color + '00')
  tint.addColorStop(0.39, shade.color)
  tint.addColorStop(0.63, shade.color + 'df')
  tint.addColorStop(1, shade.color + '00')
  ctx.fillStyle = tint
  ctx.globalCompositeOperation = 'color'
  ctx.globalAlpha = 0.61 * shade.intensity * open
  ctx.fillRect(-1, -1, 2, 2)
  // 虹膜下半部略微透光，讓上眼瞼原本的陰影仍然可見。
  const light = ctx.createRadialGradient(0, 0, 0.4, 0, 0.15, 0.77)
  light.addColorStop(0, shade.color + '00')
  light.addColorStop(0.57, shade.color)
  light.addColorStop(1, shade.color + '00')
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.075 * shade.intensity * open
  ctx.fillStyle = light
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

function lowerLidShadow(ctx: Context, lower: Point[], width: number, shade: Shade, open: number) {
  // 下眼影靠近眼尾較深，往眼頭暈開，閉眼時縮窄。
  const rim = lower.slice(0, 7)
  const depth = [0.018, 0.09, 0.105, 0.093, 0.068, 0.046, 0]
  const edge = rim.map(({ x, y }, i) => ({ x, y: y + depth[i] * (0.58 + 0.42 * open) }))
  const gradient = ctx.createLinearGradient(rim[0].x, 0, rim[6].x, 0)
  gradient.addColorStop(0, shade.color + '70')
  gradient.addColorStop(0.2, shade.color)
  gradient.addColorStop(0.56, shade.color + 'b0')
  gradient.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.filter = `blur(${width * 0.034}px)`
  ctx.fillStyle = gradient
  pigment(ctx, contour([...rim, ...edge.reverse()]), shade.intensity * 0.43, shade.intensity * 0.45)
  ctx.restore()
}

function underEye(ctx: Context, lower: Point[], width: number, shade: Shade, open: number) {
  // 色澤集中在中央偏眼頭，兩端融入膚色。眼瞼收合時縮小臥蠶的隆起範圍。
  const edge = lower.slice(1, -1)
  const height = 0.066 + open * 0.053
  const ridge = edge.map(({ x, y }, i) => ({ x, y: y + height * Math.sin(i / 6 * Math.PI) }))
  const middle = ridge.slice(1, -1)
  const tint = ctx.createLinearGradient(edge[0].x, 0, edge[6].x, 0)
  tint.addColorStop(0, shade.color + '00')
  tint.addColorStop(0.52, shade.color)
  tint.addColorStop(0.74, shade.color + 'd0')
  tint.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.filter = `blur(${width * 0.034}px)`
  ctx.fillStyle = '#995844'
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = shade.intensity * (0.12 + open * 0.16)
  ctx.fill(contour([...middle, ...middle.map(({ x, y }) => ({ x, y: y + 0.04 })).reverse()]))
  const sheen = contour([...edge.map((p, i) => mix(p, ridge[i], 0.16)), ...ridge.reverse()])
  ctx.fillStyle = tint
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = shade.intensity * 0.47
  ctx.fill(sheen)
  ctx.globalCompositeOperation = 'color'
  ctx.globalAlpha = shade.intensity * 0.25
  ctx.fill(sheen)
  ctx.restore()
}

function shadeOuterCorner(ctx: Context, lower: Point[], width: number, intensity: number) {
  // 從下睫毛根部向外眼角暈染，往瞳孔方向逐漸退色。
  const rim = lower.slice(0, 5)
  const edge = rim.map(({ x, y }, i) => ({ x, y: y + [0.01, 0.048, 0.05, 0.035, 0][i] }))
  const tint = ctx.createLinearGradient(0, 0, rim[4].x, 0)
  tint.addColorStop(0, '#86533e')
  tint.addColorStop(0.45, '#86533ea0')
  tint.addColorStop(1, '#86533e00')
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.36 * intensity
  ctx.filter = `blur(${width * 0.017}px)`
  ctx.fillStyle = tint
  ctx.fill(contour([...rim, ...edge.reverse()]))
  ctx.restore()
}

function eyeliner(ctx: Context, upper: Point[], shade: Shade, blur: number) {
  // 眼線由外向內漸細，收尖處同時淡出，和原本的睫毛根部融合。
  const soft = shade.finish === 'softWing'
  const cat = shade.finish === 'catWing'
  const long = shade.finish === 'longWing'
  const thickness = cat
    ? [0.057, 0.068, 0.071, 0.058, 0.04, 0.024, 0.018, 0.008, 0]
    : soft ? [0.036, 0.04, 0.038, 0.032, 0.026, 0.021, 0.013, 0.006, 0]
    : [0.04, 0.056, 0.059, 0.05, 0.043, 0.033, 0.024, 0.012, 0]
  const edge = upper.map(({ x, y }, i) => ({ x, y: y - thickness[i] }))
  const tip = long ? { x: -0.18 - 0.095 * shade.intensity, y: -0.054 }
    : cat ? { x: -0.12 - 0.081 * shade.intensity, y: -0.112 }
    : { x: -0.08 - 0.086 * shade.intensity, y: soft ? -0.076 : -0.033 }
  const wing = [
    { x: tip.x * 0.47, y: tip.y * 0.34 - (cat ? 0.041 : long ? 0.024 : 0.016) },
    tip, tip, { x: tip.x * 0.4, y: cat ? -0.018 : -0.002 },
  ]
  const tint = ctx.createLinearGradient(0, 0, 1, 0)
  tint.addColorStop(0, shade.color)
  tint.addColorStop(0.36, shade.color + 'e6')
  tint.addColorStop(0.68, shade.color + '99')
  tint.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.filter = `blur(${blur}px)`
  ctx.fillStyle = tint
  pigment(ctx, contour([...upper, ...edge.reverse(), ...wing]), shade.intensity * 0.81, shade.intensity * 0.66)
  ctx.restore()
}

// 和眼瞼遮罩使用相同的二次曲線，避免睫毛根部和眼皮之間出現縫隙。
function lashRoot(upper: Point[], t: number) {
  const i = Math.round(t)
  const start = mix(upper[i - 1], upper[i], 0.5)
  const end = mix(upper[i], upper[i + 1], 0.5)
  const u = t - i + 0.5
  return mix(mix(start, upper[i], u), mix(upper[i], end, u), u)
}

// 由眼尾往眼頭，依序為睫毛根部位置、相對長度與捲翹方向。固定間距變化避免視訊閃爍。
const clusters = [
  [0.73, 0.72, -0.87], [1.19, 0.86, -0.85], [1.83, 0.77, -0.67], [2.27, 1, -0.74],
  [2.77, 0.81, -0.59], [3.11, 0.97, -0.56], [3.53, 0.85, -0.33], [3.78, 0.92, -0.42],
  [4.13, 0.72, -0.27], [4.36, 0.77, -0.14], [4.7, 0.84, -0.18], [5.02, 0.63, 0.06],
  [5.4, 0.7, 0.13], [5.64, 0.54, 0.12], [5.91, 0.59, 0.29], [6.4, 0.4, 0.37],
]

// 分束假睫毛在眼尾較密，眼中拉長，同一束的尖端往中間收。
const fans = [
  [0.92, 0.66, -0.85], [1.88, 0.87, -0.75], [2.78, 0.98, -0.56], [3.53, 1, -0.43],
  [4.26, 0.93, -0.29], [4.96, 0.76, -0.09], [5.69, 0.62, 0.11], [6.4, 0.39, 0.32],
]

function mascara(ctx: Context, upper: Point[], shade: Shade, blur: number, open: number) {
  const strokes = new Path2D()
  const strand = (position: number, length: number, direction: number, weight: number) => {
    const { x, y } = lashRoot(upper, position)
    const dx = direction * length
    const dy = Math.sqrt(1 - direction * direction) * length * (0.8 - 1.8 * open)
    const cx = x + dx * 0.29
    const cy = y + dy * 0.49
    strokes.moveTo(x - weight, y)
    strokes.quadraticCurveTo(cx - weight * 0.7, cy, x + dx, y + dy)
    strokes.quadraticCurveTo(cx + weight * 0.7, cy, x + weight, y)
  }
  const bundled = shade.finish === 'cluster'
  const wispy = shade.finish === 'wispy'
  for (const [t, height, direction] of bundled ? fans : clusters) {
    const extra = shade.finish === 'softWing' && t < 3.5 ? 0.019 : 0
    const length = height * (bundled ? 0.157 : wispy ? 0.171 : 0.119 + extra) * (0.46 + open * 0.54)
    if (bundled) {
      strand(t - 0.15, length * 0.77, direction + 0.074, 0.007)
      strand(t, length, direction, 0.011)
      strand(t + 0.125, length * 0.84, direction - 0.126, 0.007)
      strand(t + 0.38, length * 0.52, direction + 0.062, 0.006)
    } else {
      strand(t, length, direction, wispy ? 0.007 : 0.009)
      strand(t + 0.16, length * 0.65, direction - 0.09, wispy ? 0.005 : 0.006)
    }
  }
  const tint = ctx.createLinearGradient(0, 0, 0.9, 0)
  tint.addColorStop(0, shade.color + 'd6')
  tint.addColorStop(0.26, shade.color)
  tint.addColorStop(0.58, shade.color + 'cc')
  tint.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.filter = `blur(${blur}px)`
  ctx.fillStyle = tint
  pigment(ctx, strokes, shade.intensity * 0.81, shade.intensity * 0.35)
  ctx.restore()
}

export function drawEyeMakeup(ctx: Context, point: PixelPoint, look: Look, softness = 0): void {
  const { brows, browTint, lowerShadow, liner, lashes, aegyo, iris } = look
  if (!brows && !browTint && !lowerShadow && !liner && !lashes && !aegyo && !iris) return
  const left = point(33)
  const right = point(263)
  const span = distance(left, right)
  if (span < 12) return
  const cos = (right.x - left.x) / span
  const sin = (right.y - left.y) / span
  for (const side of sides) {
    const origin = point(side.lid[0])
    const width = distance(origin, point(side.lid[8]))
    if (width < span * 0.12) continue
    // 兩眼各以外眼角為原點，往鼻樑為正向，眼寬為單位，隨頭部傾斜。
    const sign = -side.direction
    const local: PixelPoint = index => {
      const p = point(index)
      const dx = (p.x - origin.x) / width
      const dy = (p.y - origin.y) / width
      return { x: sign * (dx * cos + dy * sin), y: dy * cos - dx * sin }
    }
    const upper = side.lid.map(local)
    const lower = side.lower.map(local)
    const open = Math.min(1, Math.max(0, (lower[4].y - upper[4].y - 0.06) / 0.16))
    const eye = contour([...upper, ...lower.slice(1, -1).reverse()])
    // Canvas 濾鏡以畫素為單位。畫面細節較少時，睫毛和眼線也要跟著變柔和。
    const blur = Math.max(0.45, width * 0.006) + softness * Math.max(0.48, width * 0.01)
    ctx.save()
    ctx.transform(sign * cos * width, sign * sin * width, -sin * width, cos * width, origin.x, origin.y)
    if (iris?.intensity) lens(ctx, local, side.iris, eye, open, iris)
    // 後續所有眼妝皆避開眼白、瞳孔及虹膜，柔化時也不能蓋過眼瞼。
    eye.rect(-1.5, -2, 4, 4)
    ctx.clip(eye, 'evenodd')
    if (brows?.intensity || browTint?.intensity) {
      const top = side.browTop.map(local)
      const bottom = side.brow.map(local)
      if (brows?.intensity) powder(ctx, top, bottom, width, brows)
      if (browTint?.intensity) tintBrows(ctx, top, bottom, width, browTint)
    }
    if (lowerShadow?.intensity) lowerLidShadow(ctx, lower, width, lowerShadow, open)
    if (aegyo?.intensity) underEye(ctx, lower, width, aegyo, open)
    if (liner?.intensity) {
      if (liner.finish === 'softWing') {
        shadeOuterCorner(ctx, lower, width, liner.intensity * (1 - (lowerShadow?.intensity ?? 0) * 0.8))
      }
      eyeliner(ctx, upper, liner, blur)
    }
    if (lashes?.intensity) mascara(ctx, upper, lashes, blur, open)
    ctx.restore()
  }
}
