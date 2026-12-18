import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleFace } from '../src/skinSample.ts'

const source = { width: 640, height: 480 }
const points = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.3 }))
points[50] = { x: 0.35, y: 0.48 }
points[280] = { x: 0.65, y: 0.48 }

function sample(t, left, right = left, forehead = left) {
  const colors = [left, right, forehead]
  const original = globalThis.OffscreenCanvas
  globalThis.OffscreenCanvas = class {
    getContext() {
      return {
        drawImage() {},
        clearRect() {},
        getImageData(x, y, width, height) {
          const rgb = colors.shift()
          const data = new Uint8ClampedArray(width * height * 4)
          for (let i = 0; i < data.length; i += 4) data.set([...rgb, 255], i)
          data.set([255, 255, 255, 255], 0) // 少量反光
          return { data }
        },
      }
    }
  }
  t.after(() => {
    if (original === undefined) delete globalThis.OffscreenCanvas
    else globalThis.OffscreenCanvas = original
  })
  return sampleFace(source, points)
}

test('缺少原始影像、臉部定位或有效取樣區時不推薦', () => {
  assert.equal(sampleFace(source, []), null)
  assert.equal(sampleFace({ width: 0, height: 0 }, points), null)
  assert.equal(sampleFace({ ...source, naturalWidth: 0, naturalHeight: 0 }, points), null)
  assert.equal(sampleFace(source, points.map(() => ({ x: 0, y: 0 }))), null)
})

for (const [color, tone, light] of [
  [[230, 195, 155], 'warm', 'bright'],
  [[196, 129, 134], 'rose', 'mid'],
  [[102, 72, 57], 'balanced', 'low'],
]) {
  test(`局部反光不影響配色 ${tone} / ${light}`, t => {
    assert.deepEqual(sample(t, color), { tone, light, reliable: true })
  })
}

test('畫面過暗不依色調推薦', t => assert.equal(sample(t, [20, 18, 18]).reliable, false))
test('畫面過亮不依色調推薦', t => assert.equal(sample(t, [255, 250, 248]).reliable, false))
test('左右臉明暗差距過大時不依色調推薦', t => {
  assert.equal(sample(t, [236, 184, 172], [121, 82, 77]).reliable, false)
})
