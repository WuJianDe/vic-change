import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { categories, palettes } from '../src/palette.ts'

test('21 種單品各自上妝並卸除，美瞳僅改變雙眼虹膜', { timeout: 45000 }, async t => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4709, strictPort: true } })
  t.after(() => server.close())
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#products-tab')
  await page.waitForFunction(() =>
    document.querySelector('#preview').getContext('2d').getImageData(1, 1, 1, 1).data[0] > 0)

  // 原圖留在瀏覽器內，逐像素比對，不把整張影像傳回 Node。
  const baseline = await page.locator('#preview').evaluateHandle(canvas => {
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const read = () => new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer)
    return { width, read, original: read() }
  })
  assert.equal(categories.length, 21)
  for (const key of categories) {
    const { label } = palettes[key]
    await page.click('#' + key)
    if (key === 'softFocus') await page.locator('#strength').fill('65')
    else await page.locator('#swatches button').nth(2).click()
    const result = await baseline.evaluate(({ original, read, width }, iris) => {
      const current = read()
      let changed = 0, outside = 0, left = 0, right = 0
      for (let i = 0; i < current.length; i++) {
        if (current[i] === original[i]) continue
        changed++
        const x = i % width
        const y = Math.floor(i / width)
        // 示範照的兩個虹膜半徑約 22 像素，中心瞳孔和外側眼白皆應保持原色。
        if (iris) {
          const radius = x < width / 2 ? Math.hypot(x - 516, y - 458) : Math.hypot(x - 732, y - 451)
          if (radius < 5 || radius > 23) outside++
          else if (x < width / 2) left++
          else right++
        } else if (x < 330 || x > 935 || y < 220 || y > 900) outside++
      }
      return { changed, outside, left, right }
    }, key === 'iris')
    assert.ok(result.changed > 0, label + '未顯色')
    assert.equal(result.outside, 0, label + '超出預期範圍')
    if (key === 'iris') assert.ok(result.left && result.right, '兩眼都應套用美瞳')
    await page.click('#remove-one')
    assert.ok(await baseline.evaluate(({ original, read }) =>
      read().every((pixel, i) => pixel === original[i])), label + '卸除後仍殘留')
  }

  await t.test('象牙白 91% 從額頭到下巴連續上色，避開髮絲、瞳孔和嘴唇', async () => {
    await page.waitForSelector('#switch-portrait:enabled')
    await page.click('#switch-portrait')
    await page.click('#foundation')
    const samples = await page.locator('#preview').evaluate(canvas => {
      const ctx = canvas.getContext('2d')
      const read = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const original = read()
      document.querySelector('#swatches button').click()
      const strength = document.querySelector('#strength')
      strength.value = '91'
      strength.dispatchEvent(new Event('input'))
      const painted = read()
      // 在第二張示範照的 720 × 720 參考座標中取樣，計算每區的平均亮度變化。
      const delta = (x, y) => {
        let sum = 0
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const i = 4 * ((Math.round(y * canvas.height / 720) + dy) * canvas.width +
              Math.round(x * canvas.width / 720) + dx)
            sum += (painted[i] - original[i] + 2 * (painted[i + 1] - original[i + 1]) +
              painted[i + 2] - original[i + 2]) / 4
          }
        }
        return sum / 49
      }
      return {
        skin: [[368, 170], [370, 195], [273, 340], [464, 330], [316, 371], [299, 415],
          [306, 431], [370, 466]].map(([x, y]) => delta(x, y)),
        hairline: Array.from({ length: 21 }, (_, i) => delta(369, 110 + i * 5)),
        protected: [delta(369, 100), delta(301, 273), delta(370, 431)],
      }
    })
    const { skin, hairline, protected: untouched } = samples
    assert.ok(Math.min(...skin) > 2)
    assert.ok(Math.max(...skin) - Math.min(...skin) < 4, JSON.stringify(skin))
    assert.ok(hairline.every((v, i) => !i || Math.abs(v - hairline[i - 1]) < 3))
    assert.deepEqual(untouched, [0, 0, 0])
  })
})
