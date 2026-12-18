import type { Look } from './palette'
import { contour, distance, mix, sides } from './geometry'
import type { Point, PixelPoint, Side, Shade } from './geometry'
import { drawComplexion } from './complexion'
import { drawEyeMakeup } from './eyeMakeup'
import { drawLipFinish } from './lipFinish'

function drawEyeshadow(ctx: CanvasRenderingContext2D, point: PixelPoint, shade: Shade, side: Side) {
  const lid = side.lid.map(point)
  const brow = side.brow.map(point)
  const outer = lid[0]
  const inner = lid[8]
  const width = distance(outer, inner)
  if (width < 3) return

  // 隨著眼瞼收合擴大可見上色面積。顏色沿眼窩暈開，深色靠近上睫毛外側。
  const open = Math.min(1, distance(lid[4], point(side.lower[4])) / (width * 0.24))
  const crease = brow.map((p, i) => {
    const base = lid[i * 2]
    const height = [0.44, 0.66, 0.6, 0.46, 0.12][i] + (1 - open) * 0.08
    return mix(base, p, Math.min(height, width * 0.44 / Math.max(1, distance(base, p))))
  })
  const lashLine = crease.map((p, i) => mix(lid[i * 2], p, [0.4, 0.78, 0.67, 0.41, 0.1][i]))
  const tint = ctx.createLinearGradient(outer.x, outer.y, inner.x, inner.y)
  tint.addColorStop(0, shade.color + '55')
  tint.addColorStop(0.24, shade.color)
  tint.addColorStop(0.67, shade.color + 'c7')
  tint.addColorStop(1, shade.color + '00')
  ctx.save()
  ctx.clip(contour([...lid, ...brow.reverse()]))
  ctx.filter = `blur(${width * 0.074}px)`
  ctx.fillStyle = tint
  ctx.globalCompositeOperation = 'color'
  ctx.globalAlpha = 0.53 * shade.intensity
  ctx.fill(contour([...lid, ...crease.reverse()]))
  ctx.filter = `blur(${width * 0.043}px)`
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.63 * shade.intensity
  ctx.fill(contour([...lid, ...lashLine.reverse()]))
  ctx.restore()
}

// 光線穿過鏡片時眼妝的對比會降低，尤其是眼下亮色。保留使用者原始單品設定。
function behindGlasses(look: Look): Look {
  const reduce = (shade: Shade | null, amount: number) =>
    shade && { ...shade, intensity: shade.intensity * amount }
  return {
    ...look, brows: reduce(look.brows, 0.77), eyes: reduce(look.eyes, 0.64),
    browTint: reduce(look.browTint, 0.78), lowerShadow: reduce(look.lowerShadow, 0.58),
    liner: reduce(look.liner, 0.78), lashes: reduce(look.lashes, 0.68),
    iris: reduce(look.iris, 0.46), aegyo: reduce(look.aegyo, 0.28),
  }
}

export function drawMakeup(ctx: CanvasRenderingContext2D, landmarks: readonly Point[], look: Look,
                           source: CanvasImageSource = ctx.canvas, glasses = false): void {
  if (landmarks.length < 478 || !Object.values(look).some(item => item?.intensity)) return
  const { width, height } = ctx.canvas
  const point: PixelPoint = index => {
    const { x, y } = landmarks[index]
    return { x: x * width, y: y * height }
  }
  drawComplexion(ctx, point, look, source, glasses)
  const eyeLook = glasses ? behindGlasses(look) : look
  if (eyeLook.eyes?.intensity) {
    for (const side of sides) drawEyeshadow(ctx, point, eyeLook.eyes, side)
  }
  // 臉在視訊中所佔的像素越少，越要避免過細的眼線和睫毛。
  const softness = source instanceof ImageBitmap
    ? Math.min(1, Math.max(0.22, (520 - distance(point(234), point(454))) / 330)) : 0
  drawEyeMakeup(ctx, point, eyeLook, softness)
  drawLipFinish(ctx, point, look)
}
