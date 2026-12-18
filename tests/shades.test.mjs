import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { categories, palettes } from '../src/palette.ts'
import first from '../src/portrait.json' with { type: 'json' }
import second from '../src/portrait-alt.json' with { type: 'json' }

// 以示範照的定位點為中心，只比對每個單品覆蓋的局部區域。
const anchors = {
  foundation: 151, concealer: 229, softFocus: 50,
  zoneBase: 50, zoneCover: 50, beard: 167, lipCorrect: 57, browTint: 52, lowerShadow: 144,
  brows: 52, eyes: 159, liner: 160, lashes: 160, aegyo: 145, iris: 468,
  blush: 50, contour: 123, highlight: 119,
  lips: 14, tint: 14, gloss: 14,
}

test('兩張示範照逐色試妝，色號能區分且歸零、卸妝都不殘留', { timeout: 45000 }, async t => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4759, strictPort: false } })
  t.after(() => server.close())
  const browser = await chromium.launch({ channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => { throw new Error('示範照不應要求攝影機') }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#products-tab')
  await page.waitForFunction(() => !document.querySelector('#switch-portrait').disabled &&
    document.querySelector('#preview').getContext('2d').getImageData(1, 1, 1, 1).data[0] > 0)

  assert.equal(categories.reduce((sum, key) => sum + (key === 'softFocus' ? 0 : palettes[key].shades.length), 0), 120)
  for (const [index, points] of [first, second].entries()) {
    if (index) await page.click('#switch-portrait')
    const products = categories.map(key => ({ key, ...palettes[key], point: points[anchors[key]] }))
    // 在同一個分頁進行比對，只傳回失敗訊息。
    const failures = await page.evaluate(items => {
      const canvas = document.querySelector('#preview')
      const ctx = canvas.getContext('2d')
      const slider = document.querySelector('#strength')
      const adjust = value => {
        slider.value = value
        slider.dispatchEvent(new Event('input', { bubbles: true }))
      }
      // 至少 16 個畫素的任一色彩通道相差兩階以上，排除個別畫素的捨入誤差。
      const distinct = (a, b) => {
        let changed = 0
        for (let i = 0; i < a.length; i += 4) {
          if (Math.abs(a[i] - b[i]) >= 2 || Math.abs(a[i + 1] - b[i + 1]) >= 2 ||
              Math.abs(a[i + 2] - b[i + 2]) >= 2) changed++
          if (changed >= 16) return true
        }
        return false
      }
      const issues = []
      for (const { key, label, shades, point } of items) {
        const x = Math.round(point[0] * canvas.width / 1e6)
        const y = Math.round(point[1] * canvas.height / 1e6)
        const read = () => ctx.getImageData(x - 32, y - 32, 64, 64).data
        const bare = read()
        const clean = () => read().every((channel, i) => channel === bare[i])
        document.getElementById(key).click()
        const buttons = document.querySelectorAll('#swatches button')
        const soft = key === 'softFocus'
        if (!soft && buttons.length !== shades.length) {
          issues.push(label + '色票數量不符')
          continue
        }
        const applied = new Map([['原畫面', bare]])
        for (const [i, [name]] of shades.entries()) {
          if (!soft) {
            const button = buttons[i]
            button.click()
            if (button.textContent !== name || button.getAttribute('aria-pressed') !== 'true') {
              issues.push(label + '未選中' + name)
            }
          }
          if (i === 0) adjust(91)
          if (slider.valueAsNumber !== 91) issues.push(label + '的' + name + '未保留濃淡')
          const current = read()
          for (const [other, pixels] of applied) {
            if (!distinct(current, pixels)) {
              issues.push(label + '的' + name + '無法與' + other + '區分')
            }
          }
          applied.set(name, current)
          adjust(0)
          if (!clean()) issues.push(label + '的' + name + '濃淡歸零後殘留')
          adjust(91)
          if (distinct(current, read())) issues.push(label + '的' + name + '調回原濃淡後顏色不一致')
        }
        document.querySelector('#remove-one').click()
        if (!clean() || document.querySelector('#count').textContent !== '0') issues.push(label + '卸除後殘留')
      }
      return issues
    }, products)
    assert.deepEqual(failures, [], '第 ' + (index + 1) + ' 張示範照 ' + failures.join('、'))
  }
  assert.deepEqual(errors, [])
})
