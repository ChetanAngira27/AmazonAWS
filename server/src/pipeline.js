// The full journey of one video: ffmpeg -> S3 -> Transcribe -> agent -> recipe.
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, FRAME_INTERVAL_S } from './config.js'
import { extractAudio, extractFrames, nearestFrame } from './media.js'
import { transcribeAudio, uploadToS3 } from './aws.js'
import { toSegments } from './transcript.js'
import { generateRecipe } from './agent.js'
import { getJob, updateJob } from './store.js'

// Log to the terminal AND to the job, so the web page can show progress.
export function makeLogger(jobId) {
  return async (msg) => {
    console.log(`[${jobId}] ${msg}`)
    const job = (await getJob(jobId)) || {}
    await updateJob(jobId, { log: [...(job.log || []), msg].slice(-30) })
  }
}

// Point every step (and every "how much?" question) at the closest saved frame,
// so the page can show what was happening at that moment.
export function attachFrames(jobId, recipe, frames) {
  if (!frames.length) return recipe
  const urlAt = (t) => `/media/${jobId}/frames/${nearestFrame(frames, t ?? 0).file}`
  for (const step of recipe.steps || []) step.frame_url = urlAt(step.frame_time_s ?? step.start_s)
  for (const q of recipe.questions || []) q.frame_url = urlAt(q.time_s)
  return recipe
}

export async function runAgentStep(jobId) {
  const dir = path.join(DATA_DIR, jobId)
  const segments = JSON.parse(fs.readFileSync(path.join(dir, 'segments.json'), 'utf8'))
  const frames = JSON.parse(fs.readFileSync(path.join(dir, 'frames.json'), 'utf8'))
  const log = makeLogger(jobId)
  // The uploaded video (video.mp4 / video.mov ...) lets the agent grab exact-second frames.
  const videoFile = fs.readdirSync(dir).find((f) => f.startsWith('video.'))
  try {
    await updateJob(jobId, { status: 'thinking' })
    const recipe = await generateRecipe(segments, frames, path.join(dir, 'frames'), log,
      videoFile ? path.join(dir, videoFile) : null)
    await updateJob(jobId, { status: 'done', recipe: attachFrames(jobId, recipe, frames) })
    await log('✅ Recipe ready')
  } catch (err) {
    await log(`❌ ${err.message}`)
    await updateJob(jobId, { status: 'error', error: err.message })
  }
}

export async function runPipeline(jobId, videoPath) {
  const dir = path.dirname(videoPath)
  const log = makeLogger(jobId)
  try {
    await updateJob(jobId, { status: 'extracting' })
    await log('🎞️ Extracting audio and frames with ffmpeg')
    const audio = await extractAudio(videoPath, path.join(dir, 'audio.mp3'))
    const frames = await extractFrames(videoPath, path.join(dir, 'frames'), FRAME_INTERVAL_S)
    fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify(frames))

    await updateJob(jobId, { status: 'uploading' })
    await log('☁️ Uploading to Amazon S3')
    await uploadToS3(videoPath, `jobs/${jobId}/${path.basename(videoPath)}`)
    const audioUri = await uploadToS3(audio, `jobs/${jobId}/audio.mp3`)

    await updateJob(jobId, { status: 'transcribing' })
    await log('🎙️ Amazon Transcribe is listening')
    const tjson = await transcribeAudio(audioUri, `andaaz-${jobId}`, log)
    const segments = toSegments(tjson)
    fs.writeFileSync(path.join(dir, 'segments.json'), JSON.stringify(segments, null, 1))
    await log(`📝 Got ${segments.length} transcript lines`)
  } catch (err) {
    await log(`❌ ${err.message}`)
    await updateJob(jobId, { status: 'error', error: err.message })
    return
  }
  await runAgentStep(jobId)
}
