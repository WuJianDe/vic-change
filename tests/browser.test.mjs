import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright-core'

// 真實瀏覽器、定位模型與繪圖流程。只用示範照產生影格，永不請求實體攝影機。
function setupCamera() {
  const sim = window.sim = { calls: [], seen: [], position: 0, frames: 0, face: true, deny: false }
  navigator.mediaDevices.getUserMedia = async constraints => {
    sim.calls.push(constraints)
    if (sim.deny) throw new DOMException('Denied', 'NotAllowedError')
    const source = document.createElement('canvas')
    const scale = sim.scale ?? 1
    source.width = 1280 * scale
    source.height = 720 * scale
    const ctx = source.getContext('2d')
    ctx.scale(scale, scale)
    const image = new Image()
    const laugh = new Image()
    laugh.src = '/test-laugh.png'
    await laugh.decode()
    image.src = '/portrait.png'
    await image.decode()
    sim.stream = source.captureStream(30)
    const track = sim.stream.getVideoTracks()[0]
    const timer = setInterval(() => {
      if (track.readyState === 'ended') return clearInterval(timer)
      ctx.fillStyle = '#e5d0bc'
      ctx.fillRect(0, 0, 1280, 720)
      const offset = sim.position + Math.sin(sim.frames / 14) * 25
      if (sim.face) ctx.drawImage(sim.laugh ? laugh : image, sim.laugh ? 280 : 280 + offset, 0, 720, 720)
      if (scale === 3) {
        // 逐像素的黑白線檢查 4K 原圖有沒有被定位縮圖取代。
        ctx.save()
        ctx.resetTransform()
        for (let i = 0; i < 32; i++) {
          ctx.fillStyle = i % 2 ? 'white' : 'black'
          ctx.fillRect(80 + i, 80, 1, 32)
        }
        ctx.restore()
      }
      sim.frames++
    }, 1000 / 30)
    return sim.stream
  }
  window.Worker = class extends Worker {
    postMessage(msg, ...rest) {
      if (!this.hooked) {
        this.hooked = true
        // 接收者先完成合成，再量取該幀從開始擷取到繪圖指令結束的時間。
        this.addEventListener('message', ({ data }) => {
          if (data.type === 'result') sim.seen.push({
            ms: performance.now() - data.timestamp,
            lip: data.points[0]?.x,
          })
        })
      }
      super.postMessage(msg, ...rest)
    }
  }
}

async function pixel(page, x, y) {
  return page.evaluate(([x, y]) => Array.from(document.querySelector('#preview')
    .getContext('2d').getImageData(x, y, 1, 1).data), [x, y])
}
const channels = process.env.BENCHMARK ? ['chrome'] : ['chrome', 'msedge']
for (const channel of channels) {
  test(`${channel} 試色、比較、卸妝、隱私、動態追蹤與中斷`, { timeout: 125000 }, async t => {
    const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
    t.after(() => server.close())
    const browser = await chromium.launch({ channel })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    const requests = []
    const policies = []
    page.on('console', msg => {
      if (msg.text().includes('Content Security Policy')) console.log(msg.text().slice(0, 250))
    })
    const base = server.resolvedUrls.local[0]
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', req => requests.push(req.url()))
    page.on('response', response => {
      if (response.url() === base || response.url().includes('tracker.worker-')) {
        policies.push(response.headers()['content-security-policy'])
      }
      if (response.status() >= 400) errors.push(response.url() + ' ' + response.status())
    })
    await page.route(base + 'test-laugh.png', route => route.fulfill({ path: 'tests/laugh.png' }))
    await page.addInitScript(setupCamera)
    await page.goto(base)
    await page.waitForFunction(() => document.querySelector('#preview')
      .getContext('2d').getImageData(1, 1, 1, 1).data[0] > 0)
    const shot = async name => {
      await mkdir('test-results', { recursive: true })
      await page.screenshot({ path: `test-results/${channel}-${name}.png`, fullPage: true })
    }
    const original = await pixel(page, 632, 730)
    const eye = await pixel(page, 520, 426)
    const cheek = await pixel(page, 451, 552)
    const white = await pixel(page, 487, 458)
    const swatches = page.locator('#swatches button')
    await shot('demo')
    const presets = page.locator('#presets button')
    assert.equal(await presets.count(), 6)
    for (const card of await presets.all()) {
      await card.click()
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      assert.notDeepEqual(await pixel(page, 632, 730), original)
    }
    await presets.nth(3).click()
    await shot('looks')
    const rose = await pixel(page, 632, 730)
    await page.locator('#overall').fill('0')
    assert.deepEqual(await pixel(page, 632, 730), original)
    assert.deepEqual(await pixel(page, 451, 552), cheek)
    await page.locator('#overall').fill('100')
    assert.deepEqual(await pixel(page, 632, 730), rose)
    await page.click('#next')
    assert.equal(await page.locator('#categories button').count(), 21)
    await page.click('#lips')
    await swatches.nth(1).click()
    assert.notDeepEqual(await pixel(page, 632, 730), rose)
    await page.click('#looks-tab')
    await presets.nth(0).click()
    await page.click('#applied-tab')
    assert.equal(await page.locator('#applied li:visible').count(), 8)
    assert.equal(await page.locator('[aria-label="卸除咬唇"]').isVisible(), false)
    await page.click('#looks-tab')
    await presets.nth(3).click()
    assert.deepEqual(await pixel(page, 632, 730), rose)
    await page.click('#clear')
    await page.click('#products-tab')
    for (const [id, choice] of [['lips', 2], ['blush', 1], ['eyes', 2]]) {
      await page.click('#' + id)
      assert.equal(await swatches.count(), 6)
      for (const swatch of await swatches.all()) {
        await swatch.click()
        assert.equal(await swatch.getAttribute('aria-pressed'), 'true')
      }
      await swatches.nth(choice).click()
    }
    await page.click('#lips')
    await shot('trial')
    assert.notDeepEqual(await pixel(page, 632, 730), original)
    assert.notDeepEqual(await pixel(page, 451, 552), cheek)
    assert.notDeepEqual(await pixel(page, 520, 426), eye)
    assert.deepEqual(await pixel(page, 487, 458), white)
    const applied = await pixel(page, 632, 730)
    await page.hover('#compare')
    await page.mouse.down()
    assert.deepEqual(await pixel(page, 632, 730), original)
    await page.mouse.up()
    assert.deepEqual(await pixel(page, 632, 730), applied)
    await page.focus('#compare')
    await page.keyboard.down('Space')
    assert.deepEqual(await pixel(page, 632, 730), original)
    await page.keyboard.up('Space')
    assert.deepEqual(await pixel(page, 632, 730), applied)
    await page.locator('#strength').fill('0')
    assert.deepEqual(await pixel(page, 632, 730), original)
    await swatches.nth(1).click()
    assert.equal(await page.inputValue('#strength'), '60')
    assert.notDeepEqual(await pixel(page, 632, 730), original)
    await swatches.nth(2).click()
    await page.locator('#strength').fill('75')
    await page.click('#applied-tab')
    await page.click('[aria-label="卸除腮紅"]')
    assert.deepEqual(await pixel(page, 451, 552), cheek)
    assert.notDeepEqual(await pixel(page, 632, 730), original)
    await page.click('#products-tab')
    await page.click('#blush')
    await swatches.nth(1).click()
    await page.click('#lips')
    assert.equal(await page.inputValue('#strength'), '75')
    // 套妝保留手選的底色。把原有的 15 種彩妝全部打開，再測試整條視訊流程。
    await page.click('#foundation')
    await swatches.nth(2).click()
    await page.click('#concealer')
    await swatches.nth(2).click()
    await page.click('#looks-tab')
    await presets.nth(1).click()
    await page.click('#products-tab')
    await page.click('#contour')
    await swatches.nth(1).click()
    assert.equal(await page.textContent('#count'), '15')
    await page.click('#iris')
    await shot('products')
    await page.setViewportSize({ width: 390, height: 844 })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
    await shot('mobile')
    await page.click('#looks-tab')
    await shot('looks-mobile')
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.click('#privacy')
    assert.equal(await page.isVisible('#resolution'), false)
    await page.keyboard.press('Escape')
    await page.click('#camera-toggle')
    assert.equal(await page.inputValue('#resolution'), '2160')
    await page.selectOption('#resolution', '1080')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => sim.calls.length), 0)
    assert.ok(!requests.some(url => /wasm|landmarker|worker/.test(url)))
    const open = async () => {
      await page.click('#camera-toggle')
      await page.click('#accept')
    }
    await page.evaluate(() => { sim.deny = true })
    await open()
    await page.getByText(/未取得鏡頭權限/).waitFor()
    assert.equal(await page.evaluate(() => sim.calls[0].video.height.ideal), 1080)
    await page.click('#camera-toggle')
    await page.selectOption('#resolution', '2160')
    await page.keyboard.press('Escape')
    await page.evaluate(() => { sim.deny = false })
    await open()
    const waitForFace = async () => {
      try {
        await page.waitForFunction(() => sim.seen.at(-1)?.lip > 0, null, { timeout: 12000 })
      } catch (e) {
        console.error(await page.textContent('#notice'), errors, requests)
        throw e
      }
    }
    await waitForFace()
    assert.equal(await page.evaluate(() => sim.calls[1].audio), false)
    await shot('live')
    // 同一影格切換眼鏡模式，驗證鏡片下緣的妝色有減弱，唇色與單品設定則不變。
    assert.equal(await page.isVisible('#eyewear'), true)
    const protectedEyes = await page.evaluate(() => {
      const ctx = document.querySelector('#preview').getContext('2d')
      const toggle = document.querySelector('#eyewear')
      const settings = document.querySelector('#applied').textContent
      const compare = document.querySelector('#compare')
      const read = () => ({
        lens: ctx.getImageData(534, 283, 210, 22).data,
        lips: ctx.getImageData(591, 396, 98, 43).data,
      })
      const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0)
      const normal = read()
      toggle.click()
      const guarded = read()
      compare.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
      const original = read()
      window.dispatchEvent(new PointerEvent('pointerup'))
      const pressed = toggle.getAttribute('aria-pressed')
      toggle.click()
      return {
        pressed, normal: difference(normal.lens, original.lens),
        guarded: difference(guarded.lens, original.lens),
        lips: difference(guarded.lips, normal.lips),
        unchanged: settings === document.querySelector('#applied').textContent,
      }
    })
    assert.equal(protectedEyes.pressed, 'true')
    assert.ok(protectedEyes.guarded < protectedEyes.normal, JSON.stringify(protectedEyes))
    assert.equal(protectedEyes.lips, 0)
    assert.equal(protectedEyes.unchanged, true)
    await page.click('#fit')
    assert.equal(await page.locator('#preview').evaluate(c => getComputedStyle(c).objectFit), 'contain')
    await page.click('#fit')
    assert.equal(await page.locator('#preview').evaluate(c => getComputedStyle(c).objectFit), 'cover')
    // 同幀切換髮型，依左右髮束的實際像素量測位移，避免只驗到模型座標。
    await page.locator('#hair-air').evaluate(image => image.decode())
    const hairCenter = () => page.evaluate(() => {
      const ctx = document.querySelector('#preview').getContext('2d')
      const line = () => ctx.getImageData(0, 410, 1280, 1).data
      const base = line()
      document.querySelector('[data-hair=air]').click()
      const hair = line()
      document.querySelector('#remove-hair').click()
      const xs = []
      for (let x = 0; x < 1280; x++) {
        if (Math.abs(base[4 * x] - hair[4 * x]) > 24) xs.push(x)
      }
      return xs.length > 60 ? (xs.at(0) + xs.at(-1)) / 2 : null
    })
    await page.evaluate(() => { sim.position = -130 })
    await page.waitForFunction(() => sim.seen.at(-1)?.lip < .43)
    const leftHair = await hairCenter()
    assert.ok(leftHair > 410 && leftHair < 590, String(leftHair))
    await page.evaluate(() => { sim.position = 130 })
    await page.waitForFunction(() => sim.seen.at(-1)?.lip > .57)
    const rightHair = await hairCenter()
    assert.ok(rightHair > 690 && rightHair < 870, String(rightHair))
    assert.ok(rightHair - leftHair > 170, JSON.stringify({ leftHair, rightHair }))
    await page.evaluate(() => { sim.face = false })
    await page.locator('#notice').filter({ hasText: '正面' }).waitFor()
    assert.equal(await hairCenter(), null)
    const layers = await page.locator('#applied').textContent()
    await page.click('#recommend')
    assert.match(await page.textContent('#suggestion'), /保留目前妝容/)
    assert.equal(await page.locator('#applied').textContent(), layers)
    await page.evaluate(() => { sim.face = true; sim.position = 0 })
    await waitForFace()
    if (process.env.BENCHMARK) {
      const stats = await page.evaluate(async () => {
        await new Promise(resolve => setTimeout(resolve, 2000))
        const start = performance.now()
        const first = sim.frames
        sim.seen.length = 0
        await new Promise(resolve => setTimeout(resolve, 60000))
        const seconds = (performance.now() - start) / 1000
        const times = sim.seen.map(frame => frame.ms).sort((a,b) => a - b)
        return { seconds, generated: (sim.frames - first) / seconds, fps: times.length / seconds,
          p95: times[Math.ceil(times.length * .95) - 1], missed: sim.seen.filter(f => !f.lip).length }
      })
      console.log('模擬 720p 視訊統計', stats)
    }
    await page.waitForFunction(() => document.querySelector('#quality').textContent.includes('FPS'))
    assert.match(await page.textContent('#quality'), /^1280 × 720 · [\d.]+ FPS$/)
    assert.equal(await page.isVisible('#switch-portrait'), false)
    await page.click('#camera-toggle')
    assert.equal(await page.evaluate(() => sim.stream.getVideoTracks()[0].readyState), 'ended')
    assert.equal(await page.textContent('#recommend span'), '幫我配妝')
    assert.equal(await page.locator('#preview').getAttribute('width'), '1254')
    assert.equal(await page.isVisible('#eyewear'), false)
    await page.evaluate(() => { sim.seen.length = 0 })
    await open()
    await waitForFace()
    await page.evaluate(() => { sim.laugh = true; sim.seen.length = 0 })
    await page.waitForFunction(() => sim.seen.length >= 15 && sim.seen.at(-1).lip > 0)
    await shot('laugh')
    const checkLipCoverage = async () => {
      const teeth = await pixel(page, 620, 397)
      const lowerLip = await pixel(page, 620, 441)
      await page.hover('#compare')
      await page.mouse.down()
      assert.deepEqual(await pixel(page, 620, 397), teeth)
      assert.notDeepEqual(await pixel(page, 620, 441), lowerLip)
      await page.mouse.up()
    }
    await checkLipCoverage()
    await page.click('#recommend')
    assert.match(await page.textContent('#suggestion'), /畫面|光線/)
    assert.equal(await page.textContent('#recommend span'), '換一套')
    await page.click('#featured')
    assert.equal(await page.getAttribute('#featured', 'aria-pressed'), 'true')
    await checkLipCoverage()
    await page.click('#recommend')
    assert.equal(await page.textContent('#recommend span'), '換一套')
    await page.evaluate(() => sim.stream.getVideoTracks()[0].dispatchEvent(new Event('ended')))
    await page.getByText(/攝影機已中斷/).waitFor()
    assert.equal(await page.textContent('#recommend span'), '幫我配妝')
    await page.click('#clear')
    assert.equal(await page.textContent('#count'), '0')
    assert.deepEqual(await pixel(page, 632, 730), original)
    assert.deepEqual(await pixel(page, 451, 552), cheek)
    assert.deepEqual(await pixel(page, 520, 426), eye)
    assert.equal(await page.locator('#compare').isDisabled(), true)
    assert.equal(await page.isVisible('#quality'), false)
    await page.evaluate(() => { sim.scale = 3; sim.seen.length = 0 })
    await page.click('#looks-tab')
    await page.click('#dress-up')
    assert.equal(await page.textContent('#count'), '22')
    await open()
    await waitForFace()
    await page.waitForFunction(() => document.querySelector('#quality').textContent.includes('FPS'))
    assert.match(await page.textContent('#quality'), /^3840 × 2160 · [\d.]+ FPS$/)
    assert.deepEqual(await page.locator('#preview').evaluate(c => [c.width, c.height]), [3840, 2160])
    const detail = await page.evaluate(() => {
      const ctx = document.querySelector('#preview').getContext('2d')
      const stripe = ctx.getImageData(80, 90, 32, 1).data
      const lip = () => ctx.getImageData(620 * 3, 441 * 3, 1, 1).data
      const painted = lip()
      document.querySelector('#compare').dispatchEvent(new PointerEvent('pointerdown', { button: 0 }))
      const changed = lip().some((value, i) => painted[i] !== value)
      window.dispatchEvent(new PointerEvent('pointerup'))
      return { contrast: stripe[4] - stripe[0], changed }
    })
    assert.ok(detail.contrast > 160, JSON.stringify(detail))
    assert.equal(detail.changed, true)
    await page.click('#camera-toggle')
    assert.equal(await page.isVisible('#quality'), false)
    assert.equal(await page.evaluate(() => sim.stream.getVideoTracks()[0].readyState), 'ended')
    assert.ok(policies.length >= 2)
    for (const policy of policies) assert.match(policy, /connect-src 'self';/)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests.filter(url => !url.startsWith(base)), [])
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0)
  })
}
