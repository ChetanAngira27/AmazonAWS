// Express server. Run with: npm run dev   (http://localhost:5000)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'
import multer from 'multer'
import { DATA_DIR, PORT, checkConfig } from './config.js'
import { getJob, updateJob } from './store.js'
import { runPipeline, runAgentStep, attachFrames } from './pipeline.js'
import { reviseRecipe } from './agent.js'

checkConfig()
const app = express()
app.use(express.json())
app.use('/media', express.static(DATA_DIR)) // frame images for the recipe page

// Each upload gets its own folder: data/<jobId>/video.mp4
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      req.jobId ??= crypto.randomBytes(5).toString('hex')
      const dir = path.join(DATA_DIR, req.jobId)
      fs.mkdirSync(dir, { recursive: true })
      cb(null, dir)
    },
    filename: (req, file, cb) => cb(null, 'video' + (path.extname(file.originalname) || '.mp4')),
  }),
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
})

// Upload a video and start processing in the background.
app.post('/api/jobs', upload.single('video'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No video uploaded' })
  await updateJob(req.jobId, { status: 'queued', filename: req.file.originalname, log: [] })
  runPipeline(req.jobId, req.file.path) // not awaited: the page polls for progress
  res.json({ id: req.jobId })
})

// Status + recipe (the page asks every few seconds).
app.get('/api/jobs/:id', async (req, res) => {
  const job = await getJob(req.params.id)
  if (!job) return res.status(404).json({ error: 'No such job' })
  res.json(job)
})

// Re-run only the agent on the saved transcript. Use this while improving the prompt.
app.post('/api/jobs/:id/regenerate', async (req, res) => {
  if (!fs.existsSync(path.join(DATA_DIR, req.params.id, 'segments.json'))) {
    return res.status(400).json({ error: 'This job has no transcript yet' })
  }
  await updateJob(req.params.id, { status: 'thinking', log: [] })
  runAgentStep(req.params.id)
  res.json({ ok: true })
})

// The user answers "how much was itna?" and the agent updates the recipe.
app.post('/api/jobs/:id/answer', async (req, res) => {
  try {
    const job = await getJob(req.params.id)
    if (!job?.recipe) return res.status(400).json({ error: 'Recipe not ready' })
    const frames = JSON.parse(fs.readFileSync(path.join(DATA_DIR, job.id, 'frames.json'), 'utf8'))
    const updated = await reviseRecipe(job.recipe, req.body.question_id, req.body.answer)
    const recipe = attachFrames(job.id, updated, frames)
    await updateJob(job.id, { recipe })
    res.json(recipe)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// After `npm run build` in client/, the server also serves the React app.
const clientDist = path.resolve('../client/dist')
if (fs.existsSync(clientDist)) app.use(express.static(clientDist))

app.listen(PORT, () => console.log(`🍲 Andaaz Se server on http://localhost:${PORT}`))
