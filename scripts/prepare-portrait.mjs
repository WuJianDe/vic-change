import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

// 只在更換示範人像時執行一次。使用者單純試色時不需要載入追蹤模型。
const portrait = process.argv.includes('--alt') ? 'portrait-alt' : 'portrait'
const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  page.on('console', msg => console.log(msg.text()))
  page.on('pageerror', error => console.error(error))
  await page.goto(server.resolvedUrls.local[0] + portrait + '.png')
  const coords = await page.evaluate(async () => {
    const image = document.querySelector('img')
    await image.decode()
    const bitmap = await createImageBitmap(image)
    const worker = new Worker('/src/tracker.worker.ts', { type: 'module' })
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('模型啟動逾時')), 25000)
      worker.onerror = e => reject(new Error(e.message))
      worker.onmessage = ({ data }) => {
        if (data.type === 'ready') {
          worker.postMessage({ type: 'frame', bitmap, timestamp: performance.now() }, [bitmap])
        } else if (data.type === 'result') {
          clearTimeout(timeout)
          data.bitmap.close()
          worker.terminate()
          resolve(data.points.map(p => [Math.round(p.x * 1e6), Math.round(p.y * 1e6)]))
        } else reject(new Error(data.message))
      }
    })
  })
  if (coords.length !== 478) throw new Error('未找到完整的臉部定位點')
  await writeFile(`src/${portrait}.json`, JSON.stringify(coords) + '\n')
  console.log(`已建立 ${coords.length} 個示範人像定位點。`)
} finally {
  await browser?.close()
  await server.close()
}
