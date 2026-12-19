// STEP 3: can the AI see what's in the pan?
// Run from server/:  npm run step3 -- path/to/clip.mp4 90     (90 = seconds into the video)
import path from 'node:path'
import { DATA_DIR } from '../src/config.js'
import { grabFrame } from '../src/media.js'
import { describeImage } from '../src/aws.js'

const [video, seconds = '60'] = process.argv.slice(2)
if (!video) { console.error('Usage: npm run step3 -- path/to/clip.mp4 90'); process.exit(1) }

const frame = await grabFrame(video, seconds, path.join(DATA_DIR, 'step3-frame.jpg'))
console.log(`Frame at ${seconds}s saved to ${frame}\n`)
console.log(await describeImage(frame,
  'This is a frame from a home cooking video. What is in the pan, what colour and texture ' +
  'is the food, and roughly how much of it is there?'))
