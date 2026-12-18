import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'

const MODEL_SHA256 = '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'

// FACE_MODEL_PATH 可寫在系統環境變數或 .env.local，相對路徑以專案根目錄為準。
function loadFaceModel(mode) {
  const root = process.cwd()
  const configured = loadEnv(mode, root, 'FACE_').FACE_MODEL_PATH?.trim()
  const path = resolve(root, configured || 'models/face_landmarker.task')
  if (!existsSync(path)) {
    throw new Error(`找不到臉部定位模型：${path}\n請依 README 下載模型，或用 FACE_MODEL_PATH 指定檔案位置。`)
  }
  const model = readFileSync(path)
  if (createHash('sha256').update(model).digest('hex') !== MODEL_SHA256) {
    throw new Error(`臉部定位模型與指定的版本不符：${path}\n請依 README 檢查檔案。`)
  }
  return model
}

// 規則同時送給頁面和追蹤 Worker，限制 SDK 自動發出的對外請求。
const headers = {
  'Content-Security-Policy': "connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Permissions-Policy': 'camera=(self), microphone=()',
}

// 開發時只公開模型檔本身，不開放讀取外部模型資料夾。
export default defineConfig(({ mode }) => {
  const model = loadFaceModel(mode)
  return {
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
  }
})
