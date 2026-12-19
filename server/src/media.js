// ffmpeg helpers. ffmpeg is a command-line program; we just run it from Node.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'

const run = promisify(execFile)

async function ffmpeg(args) {
  try {
    await run('ffmpeg', ['-y', '-loglevel', 'error', ...args])
  } catch (err) {
    throw new Error(`ffmpeg failed: ${err.stderr || err.message}`)
  }
}

// Pull the sound out of the video as a small mono mp3.
// (Transcribe can't read iPhone .mov files, but it can read this.)
export async function extractAudio(videoPath, outPath) {
  await ffmpeg(['-i', videoPath, '-vn', '-ac', '1', '-ar', '16000', outPath])
  return outPath
}

// Save one small JPEG every `interval` seconds. Returns [{ t: seconds, file: "f_0001.jpg" }, ...]
export async function extractFrames(videoPath, outDir, interval) {
  fs.mkdirSync(outDir, { recursive: true })
  await ffmpeg(['-i', videoPath, '-vf', `fps=1/${interval},scale=640:-2`, '-q:v', '4',
    path.join(outDir, 'f_%04d.jpg')])
  const files = fs.readdirSync(outDir).filter((f) => f.startsWith('f_')).sort()
  return files.map((file, i) => ({ t: i * interval, file }))
}

// One frame at an exact second (used by the step 3 test script).
export async function grabFrame(videoPath, seconds, outPath) {
  await ffmpeg(['-ss', String(seconds), '-i', videoPath, '-frames:v', '1', '-vf', 'scale=640:-2', outPath])
  return outPath
}

export function nearestFrame(frames, t) {
  return frames.reduce((best, f) => (Math.abs(f.t - t) < Math.abs(best.t - t) ? f : best), frames[0])
}
