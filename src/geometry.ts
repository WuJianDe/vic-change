import type { Look } from './palette'

export type Point = { x: number; y: number }
export type Shade = NonNullable<Look['lips']>
export type PixelPoint = (index: number) => Point

// MediaPipe Face Mesh 的輪廓索引，眼皮和眉下都由外眼角往內眼角排列。
export const outerLip = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
export const innerLip = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
export const faceOval = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
  152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
]
export const sides = [
  {
    lid: [33, 246, 161, 160, 159, 158, 157, 173, 133], brow: [46, 53, 52, 65, 55],
    lower: [33, 7, 163, 144, 145, 153, 154, 155, 133], browTop: [70, 63, 105, 66, 107], iris: 468,
    cheek: [118, 50], nose: 98, edge: 234, direction: -1,
  },
  {
    lid: [263, 466, 388, 387, 386, 385, 384, 398, 362], brow: [276, 283, 282, 295, 285],
    lower: [263, 249, 390, 373, 374, 380, 381, 382, 362], browTop: [300, 293, 334, 296, 336], iris: 473,
    cheek: [347, 280], nose: 327, edge: 454, direction: 1,
  },
] as const
export type Side = (typeof sides)[number]

export function mix(a: Point, b: Point, amount: number): Point {
  return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount }
}

export function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

// 相鄰線段的中點作為曲線接點，避免唇緣和眼皮出現多邊形折角。
export function contour(points: Point[]) {
  const path = new Path2D()
  const start = mix(points[points.length - 1], points[0], 0.5)
  path.moveTo(start.x, start.y)
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length]
    path.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
  })
  path.closePath()
  return path
}
