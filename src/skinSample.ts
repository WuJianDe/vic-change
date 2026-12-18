import type { Point } from './geometry'

export type Sample = {
  tone: 'warm' | 'rose' | 'balanced'
  light: 'bright' | 'mid' | 'low'
  reliable: boolean
}

function median(values: number[]) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
}

// 只在要求配妝時抽樣原始影像。色調與亮度是當下畫面的配色參考，會受到白平衡影響。
export function sampleFace(source: HTMLImageElement | ImageBitmap, points: readonly Point[]): Sample | null {
  const width = 'naturalWidth' in source ? source.naturalWidth : source.width
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height
  if (!width || !height || points.length < 478) return null

  // 左右面頰和額頭。取樣區隨雙頰距離縮放，避免取到背景、眉毛或嘴唇。
  const regions = [points[50], points[280], points[151]]
  if (regions.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null
  const [left, right] = regions
  const span = Math.hypot((left.x - right.x) * width, (left.y - right.y) * height)
  if (span < 16) return null
  const radius = Math.max(2, Math.round(span * 0.06))
  const ctx = new OffscreenCanvas(7, 7).getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  const lights: number[] = []
  const tones: number[] = []
  for (const p of regions) {
    const x = Math.round(p.x * width)
    const y = Math.round(p.y * height)
    if (x < radius || x + radius > width || y < radius || y + radius > height) return null
    ctx.drawImage(source, x - radius, y - radius, radius * 2, radius * 2, 0, 0, 7, 7)
    const { data } = ctx.getImageData(0, 0, 7, 7)
    ctx.clearRect(0, 0, 7, 7)
    // 取中位數降低局部反光或陰影的影響。偏黃與偏粉的分界僅用來選妝。
    const [r, g, b] = [0, 1, 2].map(c => median(Array.from({ length: 49 }, (_, i) => data[i * 4 + c])))
    lights.push(0.213 * r + 0.715 * g + 0.072 * b)
    tones.push((g - b) - 0.5 * (r - g))
  }

  const brightness = median(lights)
  const tint = median(tones)
  const min = Math.min(...lights)
  const max = Math.max(...lights)
  const reliable = min >= 32 && max <= 242 && max - min <= 65 && Math.abs(tint) < 65
  return {
    tone: !reliable ? 'balanced' : tint > 6 ? 'warm' : tint < -6 ? 'rose' : 'balanced',
    light: brightness > 175 ? 'bright' : brightness < 105 ? 'low' : 'mid',
    reliable,
  }
}
