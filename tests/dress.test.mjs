import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import coords from '../src/portrait.json' with { type: 'json' }

test('分區疊擦、眉眼款式、一鍵女裝及髮型試戴', { timeout: 60000 }, async t => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4862, strictPort: false } })
  t.after(() => server.close())
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw Error('試戴不應取得攝影機') }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#switch-portrait:enabled')
  await page.evaluate(() => Promise.all([...document.querySelectorAll('#hair img')].map(image => image.decode())))
  const canvas = page.locator('#preview')
  const snapshot = () => canvas.evaluateHandle(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data)
  const changed = original => original.evaluate(pixels => {
    const c = document.querySelector('#preview')
    const next = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let count = 0
    for (let i = 0; i < pixels.length; i++) if (Math.abs(next[i] - pixels[i]) >= 2) count++
    return count
  })
  const bare = await snapshot()
  await page.click('#products-tab')
  const area = page.locator('#variants button')
  const colors = page.locator('#swatches button')
  const strength = page.locator('#strength')

  await t.test('兩款局部底妝各自保留四區設定，歸零與卸除此區不影響其他區域', async () => {
    const sample = id => canvas.evaluate((c, [x, y]) => c.getContext('2d')
      .getImageData(x * c.width / 1e6 - 10, y * c.height / 1e6 - 10, 20, 20).data.join(), coords[id])
    const anchors = [50, 151, 49, 200]
    const read = () => Promise.all(anchors.map(sample))
    for (const key of ['zoneBase', 'zoneCover']) {
      await page.click('#' + key)
      const before = await read()
      assert.equal(await area.count(), 4)
      for (let i = 0; i < 4; i++) {
        await area.nth(i).click()
        await colors.nth(i + 1).click()
        await strength.fill(String(50 + i))
      }
      const after = await read()
      for (let i = 0; i < 4; i++) {
        assert.notEqual(after[i], before[i], key + ' 未上色 ' + anchors[i])
        await area.nth(i).click()
        assert.equal(await strength.inputValue(), String(50 + i))
        assert.equal(await colors.nth(i + 1).getAttribute('aria-pressed'), 'true')
      }
      await strength.fill('0')
      assert.deepEqual(await read(), [...after.slice(0, 3), before[3]])
      await strength.fill('53')
      assert.deepEqual(await read(), after)
      await page.click('#remove-one')
      assert.deepEqual(await read(), [...after.slice(0, 3), before[3]])
      await page.click('#clear')
      assert.equal(await changed(bare), 0)
    }
  })

  await t.test('眉型、眼線和睫毛款式確實改變畫面，切換色票仍保留款式', async () => {
    for (const [key, count] of [['browTint', 3], ['liner', 4], ['lashes', 4]]) {
      await page.click('#' + key)
      await colors.nth(2).click()
      await strength.fill('95')
      assert.equal(await area.count(), count)
      const variants = []
      for (let i = 0; i < count; i++) {
        await area.nth(i).click()
        for (const prev of variants) assert.ok(await changed(prev) > 20, key + ' 款式沒有差異')
        variants.push(await snapshot())
      }
      await colors.nth(4).click()
      assert.equal(await area.last().getAttribute('aria-pressed'), 'true')
      for (const v of variants) await v.dispose()
      await page.click('#clear')
    }
  })

  await t.test('一鍵女裝搭配髮型、保留手選底色並支援按住比較', async () => {
    await page.click('#foundation')
    await colors.nth(3).click()
    await strength.fill('57')
    await page.click('#zoneBase')
    await area.nth(1).click()
    await page.click('#looks-tab')
    await page.click('#dress-up')
    assert.equal(await page.textContent('#count'), '22')
    assert.equal(await page.inputValue('#overall'), '100')
    assert.match(await page.textContent('#applied'), /粉底蜂蜜57%/)
    await page.click('#products-tab')
    assert.equal(await area.last().getAttribute('aria-pressed'), 'true')
    assert.equal(await strength.inputValue(), '13')
    const styled = await snapshot()
    await page.hover('#compare')
    await page.mouse.down()
    assert.equal(await changed(bare), 0)
    await page.mouse.up()
    assert.equal(await changed(styled), 0)
    await page.click('#looks-tab')
    await page.click('#featured')
    assert.equal(await page.locator('#applied li:not([hidden]) [aria-label="卸除髮型"]').count(), 0)
    assert.equal(await page.locator('#hair-options [aria-pressed=true]').count(), 0)
    await page.click('#clear')
    assert.equal(await changed(bare), 0)
  })

  await t.test('單獨試戴、手動調整、換人像和從清單卸除', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('#hair-tab')
    for (const id of ['fringe', 'air', 'long']) {
      await page.click('[data-hair="' + id + '"]')
      assert.ok(await changed(bare) > 10000)
      assert.equal(await page.isDisabled('#hair-length'), id === 'fringe')
      const defaultFit = await snapshot()
      for (const control of ['#hair-y', '#hair-width', '#hair-length']) {
        if (await page.isDisabled(control)) continue
        await page.locator(control).fill(control === '#hair-y' ? '8' : '84')
        assert.ok(await changed(defaultFit) > 1000)
        await page.click('#reset-hair')
        assert.equal(await changed(defaultFit), 0)
      }
      await defaultFit.dispose()
    }
    await page.click('#switch-portrait')
    await page.click('#looks-tab')
    await page.click('#dress-up')
    assert.equal(await page.locator('[data-hair=long]').getAttribute('aria-pressed'), 'true')
    await page.click('#applied-tab')
    await page.click('[aria-label="卸除髮型"]')
    assert.equal(await page.textContent('#count'), '21')
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
    await page.click('#clear')
    await page.click('#switch-portrait')
    assert.equal(await changed(bare), 0)
  })
  assert.deepEqual(errors, [])
})
