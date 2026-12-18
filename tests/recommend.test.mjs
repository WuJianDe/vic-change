import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

test('示範照換人、推薦、場合及三組妝容不需啟用鏡頭', { timeout: 45000 }, async t => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4719, strictPort: false } })
  t.after(() => server.close())
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const unexpected = []
  page.on('pageerror', error => unexpected.push(error.message))
  page.on('request', request => {
    if (/landmarker|tracker\.worker|\.wasm/.test(request.url())) unexpected.push(request.url())
  })
  await page.addInitScript(() => {
    window.cameraRequests = 0
    navigator.mediaDevices.getUserMedia = async () => {
      window.cameraRequests++
      throw new DOMException('測試不使用攝影機', 'NotAllowedError')
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  // 左上角辨識人像切換，嘴唇取樣確認按下按鈕後確實改變預覽。
  const sample = (x, y) => page.locator('#preview').evaluate((canvas, [x, y]) =>
    canvas.getContext('2d').getImageData(x, y, 2, 2).data.join(), [x, y])
  const lips = () => sample(632, 730)
  const recipe = () => page.locator('#applied li:not([hidden])').allTextContents()
  await page.waitForFunction(() => document.querySelector('#preview')
    .getContext('2d').getImageData(1, 1, 1, 1).data[0] > 0)
  const original = await lips()
  const corner = await sample(1, 1)
  await page.click('#recommend')
  const first = await recipe()
  assert.ok(first.length > 0)
  assert.notEqual(await lips(), original)
  await page.click('#recommend')
  assert.notDeepEqual(await recipe(), first)
  const picks = new Set([first.join(), (await recipe()).join()])
  for (let i = 0; i < 4; i++) {
    await page.click('#recommend')
    picks.add((await recipe()).join())
  }
  assert.equal(picks.size, 6, '換一套應能依序試完六款')
  await page.locator('#overall').fill('64')
  await page.click('#featured')
  assert.equal(await page.inputValue('#overall'), '64', '手動調淡後，柔霧甜妹應沿用目前濃淡')
  await page.locator('#overall').fill('0')
  await page.click('#featured')
  assert.equal(await page.getAttribute('#featured', 'aria-pressed'), 'true')
  assert.match(await page.textContent('#featured'), /柔霧甜妹/)
  assert.equal(await page.inputValue('#overall'), '100')
  assert.notEqual(await lips(), original)
  const selected = await recipe()
  assert.ok(selected.length > 0)
  for (const returning of [false, true]) {
    await page.click('#switch-portrait')
    await page.waitForFunction(([corner, returning]) => {
      const pixels = document.querySelector('#preview').getContext('2d').getImageData(1, 1, 2, 2).data
      return pixels[0] > 0 && (pixels.join() === corner) === returning
    }, [corner, returning])
    assert.deepEqual(await recipe(), selected)
  }

  const names = new Set()
  const cards = page.locator('#presets button')
  for (const group of ['日常精選', '男生女裝', '更多風格']) {
    await page.locator('#collections button', { hasText: group }).click()
    assert.equal(await cards.count(), 6)
    for (const card of await cards.all()) {
      const name = (await card.textContent()).trim()
      assert.ok(name && !names.has(name), '妝名空白或重複 ' + name)
      names.add(name)
      await card.click()
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      assert.ok(Number(await page.textContent('#count')) > 0)
      assert.notEqual(await lips(), original, name + '未上色')
    }
  }
  assert.equal(names.size, 18)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const occasion of ['日常', '上班', '約會', '聚餐', '拍照', '派對']) {
    await page.click('#clear')
    assert.equal(await lips(), original)
    await page.locator('#occasions button', { hasText: occasion }).click()
    assert.ok((await page.innerText('#suggestion')).includes(occasion))
    assert.notEqual(await lips(), original)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await page.click('#clear')
  assert.equal(await page.textContent('#count'), '0')
  assert.equal(await lips(), original)
  assert.equal(await page.evaluate(() => window.cameraRequests), 0)
  assert.deepEqual(unexpected, [])
})
