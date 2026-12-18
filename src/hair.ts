import { distance, mix, type Point } from './geometry'

export const styles = { fringe: '只加瀏海', air: '空氣直髮', long: '八字長捲' }
export type HairStyle = keyof typeof styles
export type Hair = {
  style: HairStyle
  image: HTMLImageElement
  offset: number
  width: number
  length: number
}

// 原圖只含髮絲。瀏海款用一次性的柔邊遮罩，保留額前碎髮與鬢角。
let fringe: OffscreenCanvas | undefined
function bangs(image: HTMLImageElement) {
  if (fringe) return fringe
  const layer = new OffscreenCanvas(1024, 512)
  const ctx = layer.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.translate(512, 250)
  ctx.scale(317, 222)
  const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  mask.addColorStop(0, '#000')
  mask.addColorStop(0.65, '#000')
  mask.addColorStop(1, '#0000')
  ctx.fillStyle = mask
  ctx.fillRect(-2, -2, 4, 4)
  fringe = layer
  return layer
}

export function drawHair(ctx: CanvasRenderingContext2D, points: readonly Point[], hair: Hair) {
  if (points.length < 478 || !hair.image.complete || !hair.image.naturalWidth) return
  const { width, height } = ctx.canvas
  const point = (i: number) => ({ x: points[i].x * width, y: points[i].y * height })
  const left = point(33), right = point(263)
  const span = distance(point(234), point(454))
  const eyes = distance(left, right)
  if (span < 20 || eyes < span * 0.32) return
  const angle = Math.atan2(right.y - left.y, right.x - left.x)
  const center = mix(point(127), point(356), 0.5)
  const brow = point(9)
  // 眉心決定髮際高度，兩鬢中心決定橫向位置，降低轉頭時的偏移。
  const shift = ((brow.x - center.x) * Math.cos(angle) + (brow.y - center.y) * Math.sin(angle)) * 0.62
  const wave = hair.style === 'long'
  const image = hair.style === 'fringe' ? bangs(hair.image) : hair.image
  const split = wave ? 500 : 386
  const short = hair.style === 'fringe'
  const sx = span / (wave ? 370 : short ? 407 : 384) * hair.width / 100
  const top = span * (short ? 0.80 : 0.94)
  const bottom = span * (wave ? 2.10 : short ? 2.65 : 2.18) * hair.length / 100
  const x = -(wave ? 515 : 512) * sx
  const w = 1024 * sx
  ctx.save()
  ctx.translate(brow.x, brow.y)
  ctx.rotate(angle)
  ctx.translate(-shift, span * hair.offset / 100)
  // 以眉線分段，改變髮長不會連帶移動瀏海。
  if (wave) {
    // 八字瀏海在中間露出額頭。髮際要貼近原髮，頭頂仍要保留蓬度。
    const edge = Math.max(0.35 * span, Math.min(0.45 * span, distance(point(10), brow) * 1.6))
    ctx.drawImage(image, 0, 0, 1024, 201, x, -top, w, top - edge + 0.6)
    ctx.drawImage(image, 0, 201, 1024, split - 201, x, -edge, w, edge + 0.6)
  } else {
    ctx.drawImage(image, 0, 0, 1024, split, x, -top, w, top + 0.6)
  }
  const remaining = hair.style === 'fringe' ? 512 - split : 1536 - split
  ctx.drawImage(image, 0, split, 1024, remaining, x, 0, w, bottom * remaining / (1536 - split))
  ctx.restore()
}
