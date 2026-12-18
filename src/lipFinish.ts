import { contour, distance, innerLip, mix, outerLip, type PixelPoint, type Shade } from './geometry'
import type { Look } from './palette'

function lightness(color: string) {
  const rgb = Number.parseInt(color.slice(1), 16)
  return (rgb >> 16) * 0.3 + ((rgb >> 8) & 255) * 0.59 + (rgb & 255) * 0.11
}

export function drawLipFinish(ctx: CanvasRenderingContext2D, point: PixelPoint, look: Look): void {
  const { lips, tint, gloss } = look
  if (!lips?.intensity && !tint?.intensity && !gloss?.intensity) return
  const left = point(61)
  const right = point(291)
  const width = distance(left, right)
  if (width < 4) return

  const outer = outerLip.map(point)
  const inner = innerLip.map(point)
  const at = (i: number, depth: number) => mix(inner[i], outer[i], depth)
  const upper = distance(point(13), point(0))
  const lower = distance(point(14), point(17))
  const feather = Math.max(0.6, Math.min(width * 0.026, (upper + lower) * 0.078))
  const open = Math.min(1, distance(point(13), point(14)) / (width * 0.15))

  // 張嘴時在內緣多留一點空間。上唇常比下唇薄，內側的暈染深度分開計算。
  const opening = contour(inner.map((_, i) => at(i, 0.062 * open)))
  const lipBand = (top: number, bottom: number) => {
    const band = contour(inner.map((_, i) => at(i, i <= 10 ? top : bottom)))
    band.addPath(opening)
    return band
  }
  const base = lipBand(0.8, 0.77)
  ctx.save()
  ctx.clip(contour(outer))
  const protectedMouth = new Path2D(opening)
  protectedMouth.rect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.clip(protectedMouth, 'evenodd')

  function pigment(shade: Shade, mask: Path2D, blur: number, stain: boolean) {
    const { color, intensity } = shade
    const dye = ctx.createLinearGradient(left.x, left.y, right.x, right.y)
    dye.addColorStop(0, color + '00')
    // 張嘴時嘴角拉長變薄，讓色彩先從唇中央往外淡出。
    const corner = 0.045 + 0.038 * open
    dye.addColorStop(corner, color + '12')
    dye.addColorStop(stain ? 0.38 : 0.2, color)
    dye.addColorStop(stain ? 0.62 : 0.8, color)
    dye.addColorStop(1 - corner, color + '12')
    dye.addColorStop(1, color + '00')
    ctx.save()
    ctx.fillStyle = dye
    ctx.filter = `blur(${blur}px)`
    // 先換色，再用色票明度調整唇紋亮暗。淺色提亮，疊擦時保留底層色澤。
    const depth = (139 - lightness(color)) / 179
    const amount = stain ? intensity * (1 - (lips?.intensity ?? 0) * 0.32) : intensity
    ctx.globalCompositeOperation = 'color'
    ctx.globalAlpha = amount * (stain ? 0.53 : 0.59)
    ctx.fill(mask, 'evenodd')
    ctx.globalCompositeOperation = depth < 0 ? 'screen' : 'multiply'
    ctx.globalAlpha = amount * Math.max(0.09, Math.abs(depth)) * (stain ? 0.69 : 1)
    ctx.fill(mask, 'evenodd')
    ctx.restore()
  }

  if (lips?.intensity) pigment(lips, base, feather, false)
  if (tint?.intensity) pigment(tint, lipBand(0.53, 0.43), feather * 1.36, true)

  if (gloss?.intensity) {
    const { color, intensity } = gloss
    // 半透明色膜和鏡面光澤分開上色，使有色唇蜜能透出底下的口紅。
    ctx.fillStyle = color
    ctx.globalCompositeOperation = 'soft-light'
    ctx.globalAlpha = 0.18 * intensity
    ctx.filter = `blur(${feather}px)`
    ctx.fill(base, 'evenodd')
    ctx.globalCompositeOperation = 'color'
    ctx.globalAlpha = 0.26 * intensity * Math.min(1, (255 - lightness(color)) / 102)
    ctx.fill(base, 'evenodd')
    ctx.filter = 'none'

    // 反光沿唇弧排列，隨嘴型縮放，嘴角保持原色。
    const shine = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shine.addColorStop(0, '#fff9f4')
    shine.addColorStop(0.5, '#ffe8e062')
    shine.addColorStop(1, '#ffe8e000')
    ctx.fillStyle = shine
    ctx.globalCompositeOperation = 'screen'
    const gleam = (index: number, depth: number, length: number, radius: number, strength: number) => {
      const center = at(index, depth)
      const a = at(index - 1, depth)
      const b = at(index + 1, depth)
      const height = distance(inner[index], outer[index]) * radius
      if (height < 0.3) return
      ctx.save()
      ctx.translate(center.x, center.y)
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
      ctx.scale(distance(a, b) * length, height)
      ctx.globalAlpha = intensity * strength
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }
    gleam(15, 0.5, 0.98, 0.4, 0.16)
    gleam(16, 0.53, 0.32, 0.16, 0.31)
    gleam(15, 0.41, 0.16, 0.1, 0.32)
    gleam(14, 0.44, 0.22, 0.11, 0.23)
    gleam(4, 0.64, 0.34, 0.2, 0.13)
  }
  ctx.restore()
}
