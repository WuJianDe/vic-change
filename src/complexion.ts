import { contour, distance, faceOval, mix, outerLip, sides, type PixelPoint, type Point, type Shade } from './geometry'
import { applySkinPatch, finishBase, foreheadCoverage, isolatePigment, measureLight, resolution } from './skinLayer'
import type { Look } from './palette'

type Layer = OffscreenCanvasRenderingContext2D
let baseLayer: Layer | undefined
const nostrils = [[59, 79, 239, 238, 99, 60], [289, 309, 459, 458, 328, 290]]

function drawCheeks(layer: Layer, point: PixelPoint, shade: Shade, glasses: boolean, light: number) {
  const left = point(234)
  const right = point(454)
  const faceWidth = distance(left, right)
  const roll = Math.atan2(right.y - left.y, right.x - left.x)
  const petal = shade.finish === 'petal'
  for (const side of sides) {
    const nose = point(side.nose)
    const edge = point(side.edge)
    // 以鼻翼和臉緣之間的寬度投影決定暈染範圍，側臉時遠側自然縮窄。
    const span = side.direction * ((edge.x - nose.x) * Math.cos(roll) + (edge.y - nose.y) * Math.sin(roll))
    if (span < faceWidth * 0.06) continue
    const apple = point(side.direction === -1 ? 205 : 425)
    const center = mix(point(side.cheek[0]), apple, glasses ? 0.60 : petal ? 0.42 : 0.50)
    layer.save()
    layer.translate(center.x, center.y)
    layer.rotate(roll - side.direction * (petal ? 0.21 : 0.35))
    layer.scale(Math.min(span * 0.79, faceWidth * 0.275), faceWidth * (petal ? 0.17 : 0.14))
    // 顏色從笑肌往顴骨外側暈開，靠近鼻側收得較快。
    const tint = layer.createRadialGradient(-side.direction * 0.10, 0.14, 0, side.direction * 0.12, -0.06, 0.98)
    tint.addColorStop(0, shade.color)
    tint.addColorStop(0.28, shade.color + 'd9')
    tint.addColorStop(0.64, shade.color + '54')
    tint.addColorStop(0.89, shade.color + '0c')
    tint.addColorStop(1, shade.color + '00')
    layer.fillStyle = tint
    layer.globalCompositeOperation = 'color'
    layer.globalAlpha = 0.54 * light * shade.intensity
    layer.fillRect(-1.12, -1.08, 2.24, 2.16)
    layer.globalCompositeOperation = 'soft-light'
    layer.globalAlpha = 0.27 * shade.intensity
    layer.fillRect(-1.12, -1.08, 2.24, 2.16)
    layer.restore()
  }
}

function finishRegions(image: ImageData, point: PixelPoint, look: Look, light: ReturnType<typeof measureLight>) {
  const left = point(234), right = point(454)
  const width = distance(left, right)
  const roll = Math.atan2(right.y - left.y, right.x - left.x)
  const { beard, lipCorrect, zoneBase, zoneCover } = look
  const patch = (shade: Shade, kind: 'correct' | 'base' | 'cover', center: Point, rx: number, ry: number) =>
    applySkinPatch(image, light, shade, kind, center, roll, rx, ry)

  if (beard?.intensity) {
    // 人中、嘴角兩側和下巴分開取點，說話和微笑時各自跟著移動。
    patch(beard, 'correct', mix(point(2), point(0), 0.63), distance(point(61), point(291)) * 0.63,
      distance(point(2), point(0)) * 0.68)
    for (const [corner, jaw] of [[57, 204], [287, 424]]) {
      patch(beard, 'correct', mix(point(corner), point(jaw), 0.40), width * 0.16, width * 0.18)
    }
    patch(beard, 'correct', mix(point(17), point(152), 0.40), width * 0.29, distance(point(17), point(152)) * 0.76)
  }
  if (lipCorrect?.intensity) {
    patch(lipCorrect, 'correct', mix(point(0), point(17), 0.5), distance(point(61), point(291)) * 0.86,
      distance(point(0), point(17)) * 0.5 + width * 0.10)
  }

  function zone(shade: Shade, kind: 'base' | 'cover') {
    if (!shade.intensity) return
    switch (shade.finish) {
      case 'forehead':
        patch(shade, kind, mix(point(10), point(151), 0.5), width * 0.46, distance(point(10), point(9)) * 1.04)
        break
      case 'nose':
        for (const index of [49, 279]) patch(shade, kind, point(index), width * 0.112, width * 0.119)
        break
      case 'chin':
        patch(shade, kind, point(200), width * 0.29, distance(point(17), point(152)) * 0.71)
        break
      default:
        for (const side of sides) {
          const cheek = point(side.direction === -1 ? 205 : 425)
          const span = distance(point(side.nose), point(side.edge))
          patch(shade, kind, mix(point(side.cheek[1]), cheek, 0.60), span * 0.54, width * 0.227)
        }
    }
  }
  if (zoneBase) zone(zoneBase, 'base')
  for (const shade of zoneBase?.extras ?? []) zone(shade, 'base')
  if (zoneCover) zone(zoneCover, 'cover')
  for (const shade of zoneCover?.extras ?? []) zone(shade, 'cover')
}

function drawPowders(layer: Layer, point: PixelPoint, look: Look, glasses: boolean, brightness: number) {
  const { concealer, contour: bronzer, highlight, blush } = look
  const width = distance(point(234), point(454))
  const light = Math.min(1, Math.max(0.38, brightness / 170))
  function brush(shade: Shade, from: number, to: number, radius: number, thickness: number,
                 opacity: number, mode: GlobalCompositeOperation) {
    const a = point(from)
    const b = point(to)
    const center = mix(a, b, 0.5)
    const length = distance(a, b)
    if (length < 1) return
    layer.save()
    layer.translate(center.x, center.y)
    layer.rotate(Math.atan2(b.y - a.y, b.x - a.x))
    layer.scale(length * radius, width * thickness)
    const gradient = layer.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, shade.color)
    gradient.addColorStop(0.46, shade.color + '89')
    gradient.addColorStop(0.84, shade.color + '10')
    gradient.addColorStop(1, shade.color + '00')
    layer.fillStyle = gradient
    layer.globalAlpha = opacity * shade.intensity
    layer.globalCompositeOperation = mode
    layer.fillRect(-1, -1, 2, 2)
    layer.restore()
  }

  if (concealer?.intensity) {
    // 內眼角校色較深，往外側沿淚溝暈開，保留眼眶的自然起伏。
    for (const [outer, middle, inner] of [[229, 230, 232], [449, 450, 452]]) {
      brush(concealer, outer, inner, 1.10, 0.084, 0.55, 'color')
      brush(concealer, outer, inner, 1.16, 0.081, 0.24 * light, 'source-over')
      brush(concealer, middle, inner, 0.94, 0.056, 0.17 * light, 'soft-light')
    }
  }
  if (bronzer?.intensity) {
    // 顴骨下方較集中，外側延伸到鬢角，內側只留淡影。
    for (const [temple, cheek, apple] of [[116, 123, 205], [345, 352, 425]]) {
      brush(bronzer, temple, cheek, 1.22, 0.092, 0.19, 'multiply')
      brush(bronzer, cheek, apple, 1.08, 0.092, 0.23, 'multiply')
    }
    brush(bronzer, 132, 136, 0.81, 0.095, 0.21, 'multiply')
    brush(bronzer, 361, 365, 0.81, 0.095, 0.21, 'multiply')
    brush(bronzer, 122, 134, 0.86, 0.048, 0.14, 'multiply')
    brush(bronzer, 351, 363, 0.86, 0.048, 0.14, 'multiply')
  }
  if (blush?.intensity) drawCheeks(layer, point, blush, glasses, light)
  if (highlight?.intensity) {
    // 從原本的亮面增加反差，不在鼻尖畫固定白點。
    for (const [outer, inner] of [[111, 119], [340, 348]]) {
      brush(highlight, outer, inner, 1.12, 0.080, 0.34 * light, 'soft-light')
      brush(highlight, outer, inner, 0.74, 0.037, 0.14 * light, 'overlay')
    }
    brush(highlight, 6, 5, 0.97, 0.054, 0.24 * light, 'soft-light')
    brush(highlight, 4, 1, 1.19, 0.053, 0.16 * light, 'soft-light')
  }
}

// 臉部網格上緣往往落在前額中段。沿眉心到額頂方向延伸，再按原圖色差
// 削弱頭髮上的妝色。側邊與下顎保留原本的輪廓，不移動任何五官。
const forehead = new Map([[10, 1], [109, 0.9], [338, 0.9], [67, 0.61], [297, 0.61], [54, 0.16], [284, 0.16]])

function outline(point: PixelPoint, image?: ImageData, brightness = 0) {
  const brow = point(9)
  const top = point(10)
  const extent = Math.min(0.95, distance(point(234), point(454)) * 0.20 / Math.max(1, distance(top, brow)))
  return faceOval.map(index => {
    const weight = (forehead.get(index) ?? 0) * extent
    const p = point(index)
    const end = { x: p.x + weight * (top.x - brow.x), y: p.y + weight * (top.y - brow.y) }
    return image && weight ? mix(p, end, foreheadCoverage(image, p, end, brightness)) : end
  })
}

// 臉緣用寬的漸層過渡，五官則另用小範圍遮罩，避免鼻翼或嘴角旁留白。
function softenEdges(layer: Layer, local: PixelPoint, glasses: boolean, original: ImageData, brightness: number) {
  const width = distance(local(234), local(454))
  const center = local(195)
  const mask = contour(outline(local, original, brightness).map((p, i) =>
    mix(p, center, forehead.has(faceOval[i]) ? 0.11 : 0.068)))
  layer.save()
  layer.globalCompositeOperation = 'destination-in'
  layer.filter = `blur(${width * 0.032}px)`
  layer.fill(mask)
  layer.globalCompositeOperation = 'destination-out'
  const features = contour(outerLip.map(local))
  for (const side of sides) {
    features.addPath(contour([...side.lid.map(local), ...side.lower.map(local).reverse()]))
    features.addPath(contour([...side.browTop.map(local), ...side.brow.map(local).reverse()]))
  }
  for (const indices of nostrils) {
    features.addPath(contour(indices.map(local)))
  }
  layer.filter = `blur(${width * 0.014}px)`
  layer.fill(features, 'evenodd')
  if (glasses) {
    // 鏡片透得出肌膚。額外減淡周圍妝色，深鏡框與反光另由像素遮罩保護。
    const left = local(33), right = local(263)
    const origin = mix(left, right, 0.5)
    const span = distance(left, right)
    layer.translate(origin.x, origin.y)
    layer.rotate(Math.atan2(right.y - left.y, right.x - left.x))
    layer.filter = `blur(${span * 0.068}px)`
    layer.globalAlpha = 0.24
    for (const sign of [-1, 1]) {
      layer.beginPath()
      layer.ellipse(sign * span * 0.36, span * 0.02, span * 0.36, span * 0.28, 0, 0, Math.PI * 2)
      layer.fill()
    }
  }
  layer.restore()
}

export function drawComplexion(ctx: CanvasRenderingContext2D, point: PixelPoint, look: Look,
                               source: CanvasImageSource, glasses: boolean) {
  const { foundation, concealer, contour: bronzer, highlight, softFocus, blush } = look
  const regional = look.beard?.intensity || look.lipCorrect?.intensity || look.zoneBase?.intensity || look.zoneCover?.intensity
  const fullBase = foundation?.intensity || softFocus?.intensity
  if (!regional && !fullBase && ![concealer, bronzer, highlight, blush].some(shade => shade?.intensity)) return

  const oval = outline(point)
  const xs = oval.map(p => p.x)
  const ys = oval.map(p => p.y)
  const x = Math.min(...xs), y = Math.min(...ys)
  const w = Math.max(...xs) - x, h = Math.max(...ys) - y
  const size = Math.max(w, h) * 1.1
  if (size < 16) return
  const left = x - (size - w) / 2, top = y - (size - h) / 2
  const local: PixelPoint = index => {
    const p = point(index)
    return { x: (p.x - left) * resolution / size, y: (p.y - top) * resolution / size }
  }
  const layer = baseLayer ??= new OffscreenCanvas(resolution, resolution)
    .getContext('2d', { willReadFrequently: true })!
  layer.drawImage(source, left, top, size, size, 0, 0, resolution, resolution)
  const original = layer.getImageData(0, 0, resolution, resolution)
  const light = measureLight(original, local)
  if (fullBase) {
    layer.save()
    layer.filter = 'blur(2.15px)'
    layer.drawImage(layer.canvas, 0, 0)
    layer.restore()
  }
  if (fullBase || regional) {
    const base = layer.getImageData(0, 0, resolution, resolution)
    if (fullBase) finishBase(original, base, look, light.brightness)
    if (regional) finishRegions(base, local, look, light)
    layer.putImageData(base, 0, 0)
  }
  drawPowders(layer, local, look, glasses, light.brightness)
  const painted = layer.getImageData(0, 0, resolution, resolution)
  isolatePigment(original, painted, light)
  layer.putImageData(painted, 0, 0)

  softenEdges(layer, local, glasses, original, light.brightness)
  ctx.save()
  ctx.clip(contour(oval))
  const skin = new Path2D()
  skin.rect(0, 0, ctx.canvas.width, ctx.canvas.height)
  skin.addPath(contour(outerLip.map(point)))
  for (const side of sides) {
    skin.addPath(contour([...side.lid.map(point), ...side.lower.map(point).reverse()]))
  }
  // 局部提亮會加強暗處的覆蓋，鼻孔內緣另在原始解析度精確扣除。
  if (regional) {
    for (const indices of nostrils) skin.addPath(contour(indices.map(point)))
  }
  ctx.clip(skin, 'evenodd')
  ctx.drawImage(layer.canvas, left, top, size, size)
  ctx.restore()
  layer.clearRect(0, 0, resolution, resolution)
}

