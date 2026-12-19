// All settings come from server/.env (copy .env.example to .env and fill it in).
import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'

export const AWS_REGION = process.env.AWS_REGION || 'us-east-1'
export const S3_BUCKET = process.env.S3_BUCKET || ''

// Model / inference-profile ID copied from the Bedrock console. It must accept images.
export const MODEL_ID = process.env.MODEL_ID || ''
export const VISION_MODEL_ID = process.env.VISION_MODEL_ID || MODEL_ID

// "hi-IN" alone, or "hi-IN,en-IN" to let Transcribe detect both languages in one clip.
export const TRANSCRIBE_LANGUAGES = (process.env.TRANSCRIBE_LANGUAGES || 'hi-IN')
  .split(',').map((s) => s.trim()).filter(Boolean)

export const FRAME_INTERVAL_S = Number(process.env.FRAME_INTERVAL_S || 5)
export const MAX_FRAME_LOOKS = Number(process.env.MAX_FRAME_LOOKS || 15)
export const PORT = Number(process.env.PORT || 5000)

export const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data')
fs.mkdirSync(DATA_DIR, { recursive: true })

export const STORE = process.env.STORE || 'local' // "local" or "dynamodb"
export const DDB_TABLE = process.env.DDB_TABLE || 'andaaz-se-jobs'

export function checkConfig() {
  const missing = []
  if (!S3_BUCKET) missing.push('S3_BUCKET')
  if (!MODEL_ID) missing.push('MODEL_ID')
  if (missing.length) {
    console.error(`❌ Set ${missing.join(', ')} in server/.env (see .env.example)`)
    process.exit(1)
  }
}
