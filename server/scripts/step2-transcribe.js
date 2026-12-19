// STEP 2: see how well Amazon Transcribe understands your Hinglish clip.
// Run from server/:  npm run step2 -- path/to/clip.mp4
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, checkConfig } from '../src/config.js'
import { extractAudio } from '../src/media.js'
import { transcribeAudio, uploadToS3 } from '../src/aws.js'
import { toSegments, segmentsToText } from '../src/transcript.js'

checkConfig()
const video = process.argv[2]
if (!video) { console.error('Usage: npm run step2 -- path/to/clip.mp4'); process.exit(1) }

const out = path.join(DATA_DIR, 'step2-test')
fs.mkdirSync(out, { recursive: true })
const stamp = Date.now()

console.log('1/3 Extracting audio with ffmpeg…')
const audio = await extractAudio(video, path.join(out, 'audio.mp3'))
console.log('2/3 Uploading to S3…')
const uri = await uploadToS3(audio, `tests/${stamp}-audio.mp3`)
console.log('3/3 Transcribing (a 5-minute clip takes about 1-3 minutes)…')
const tjson = await transcribeAudio(uri, `andaaz-test-${stamp}`)

const segments = toSegments(tjson)
fs.writeFileSync(path.join(out, 'segments.json'), JSON.stringify(segments, null, 1))
console.log('\n' + segmentsToText(segments))
console.log(`\n✅ ${segments.length} lines saved to ${path.join(out, 'segments.json')}`)
