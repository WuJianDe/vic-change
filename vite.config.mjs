import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const model = readFileSync('D:/Local-LLM/MediaPipe/face_landmarker.task')
if (createHash('sha256').update(model).digest('hex') !==
    '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff') {
  throw new Error('臉部定位模型與指定的版本不符，請依 README 檢查檔案。')
}

// 規則同時送給頁面和追蹤 Worker，限制 SDK 自動發出的對外請求。
const headers = {
  'Content-Security-Policy': "connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Permissions-Policy': 'camera=(self), microphone=()',
}

// 開發時只公開模型檔本身，不開放讀取外部模型資料夾。
export default defineConfig({
  server: { headers },
  preview: { headers },
  worker: { format: 'es' },
  plugins: [{
    name: 'local-face-model',
    configureServer(server) {
      server.middlewares.use('/face_landmarker.task', (_, response) => {
        response.setHeader('Content-Type', 'application/octet-stream')
        response.end(model)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'face_landmarker.task', source: model })
    },
  }],
})
