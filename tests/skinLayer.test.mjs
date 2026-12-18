import test from 'node:test'
import assert from 'node:assert/strict'
import { finishBase, foreheadCoverage, isolatePigment, measureLight, resolution } from '../src/skinLayer.ts'

function pixels(...rgb) {
  return { data: new Uint8ClampedArray(rgb.flatMap(color => [...color, 255])) }
}

function reference(rgb) {
  const image = pixels(...Array(resolution ** 2).fill(rgb))
  return measureLight(image, () => ({ x: 92, y: 70 }))
}

test('柔化底妝時留住原始紋理，上色後仍能重現目標色差', () => {
  for (const skin of [[194, 143, 119], [92, 68, 52], [233, 205, 189]]) {
    const original = pixels(skin)
    const target = [skin[0] + 4, skin[1] - 7, skin[2] - 3]
    const paint = pixels(target)
    isolatePigment(original, paint, reference(skin))
    const opacity = paint.data[3] / 255
    assert.ok(opacity > 0 && opacity < 0.2)
    for (let i = 0; i < 3; i++) {
      const result = paint.data[i] * opacity + skin[i] * (1 - opacity)
      assert.ok(Math.abs(result - target[i]) < 1)
    }
  }
})

test('跳過深色鏡框、反光、原色未變的範圍和畫面外取樣點', () => {
  const skin = [184, 134, 108]
  const source = pixels([33, 35, 38], [250, 252, 255], skin, [128, 149, 170], skin)
  source.data[19] = 0
  const painted = pixels(skin, skin, skin, skin, [180, 122, 90])
  isolatePigment(source, painted, reference(skin))
  for (let i = 3; i < painted.data.length; i += 4) assert.equal(painted.data[i], 0)
})

test('局部過曝不改變其餘肌膚的參考色', () => {
  const skin = [146, 110, 84]
  const image = pixels(...Array(resolution ** 2).fill(skin))
  image.data.fill(255, 0, 10 * resolution * 4)
  const result = measureLight(image, i => ({ x: 92, y: i === 151 ? 3 : 90 }))
  assert.deepEqual(result, reference(skin))
})

test('象牙白 91% 在不同底色、陰影、泛紅和鬍根處不會突然失去覆蓋', () => {
  for (const skin of [[92, 68, 52], [178, 137, 113], [220, 185, 171]]) {
    const light = reference(skin)
    const samples = [0.68, 0.75, 0.84, 0.95, 1].map(ratio => skin.map(c => Math.round(c * ratio)))
    samples.push([skin[0] + 12, skin[1] - 8, skin[2]], skin.map(v => Math.round(v * 0.48 + light.brightness * 0.32)))
    const original = pixels(...samples)
    const painted = pixels(...samples)
    finishBase(original, painted, { foundation: { color: '#fae6d9', intensity: 0.91 } }, light.brightness)
    isolatePigment(original, painted, light)
    let previous
    for (let i = 0; i < painted.data.length; i += 4) {
      const opacity = painted.data[i + 3] / 255
      const diff = [0, 1, 2].map(c => (painted.data[i + c] - original.data[i + c]) * opacity)
      const change = (diff[0] + 2 * diff[1] + diff[2]) / 4
      assert.ok(opacity > 0 && change > 1 && change <= 20)
      if (previous && i < 20) assert.ok(Math.abs(previous - change) < 3, '提亮幅度須連續')
      previous = change
    }
  }
})

test('柔焦保留眼鏡、鼻翼等高對比交界，細小紋理可輕度柔化', () => {
  const original = pixels([150, 130, 110], [40, 30, 20])
  const blurred = pixels([158, 138, 118], [110, 97, 89])
  finishBase(original, blurred, { softFocus: { intensity: 1 } }, 130)
  assert.ok(blurred.data[0] > 150 && blurred.data[0] < 155)
  assert.ok(blurred.data[4] - 40 < 2)
})

test('前額暈染依可見皮膚延伸，遇到髮絲停止，後方亮點不會重啟覆蓋', () => {
  const image = { data: new Uint8ClampedArray(resolution * resolution * 4).fill(156) }
  const from = { x: 140, y: 96 }
  const to = { x: 140, y: 32 }
  assert.equal(foreheadCoverage(image, from, to, 156), 1)
  image.data.fill(31, 54 * resolution * 4, 64 * resolution * 4)
  assert.equal(foreheadCoverage(image, from, to, 156), 0.5)
  assert.equal(foreheadCoverage(image, { x: 140, y: 60 }, to, 156), 0)
})
