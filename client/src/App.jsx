import { useEffect, useState } from 'react'
import { getJob, uploadVideo } from './api.js'
import Upload from './components/Upload.jsx'
import Progress from './components/Progress.jsx'
import Recipe from './components/Recipe.jsx'

export default function App() {
  // ?job=<id> in the URL reloads a finished recipe (handy for the demo video).
  const [jobId, setJobId] = useState(() => new URLSearchParams(location.search).get('job'))
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')

  // Poll the server every 2.5s until the recipe is done or something fails.
  useEffect(() => {
    if (!jobId) return
    let timer
    const tick = async () => {
      try {
        const j = await getJob(jobId)
        setJob(j)
        if (j.status !== 'done' && j.status !== 'error') timer = setTimeout(tick, 2500)
      } catch (e) {
        setError(e.message)
      }
    }
    tick()
    return () => clearTimeout(timer)
  }, [jobId])

  async function handleFile(file) {
    setError('')
    setJob({ status: 'queued', log: [`Uploading ${file.name}…`] })
    try {
      const id = await uploadVideo(file)
      history.replaceState(null, '', `?job=${id}`)
      setJobId(id)
    } catch (e) {
      setError(e.message)
      setJob(null)
    }
  }

  return (
    <>
      <header>
        <h1>Andaaz <span>Se</span></h1>
        <p className="muted">Record your dadi cooking. Get a recipe a first-timer can follow, with her cues kept in.</p>
      </header>
      <main>
        {error && <div className="card error">{error}</div>}
        {!job && <Upload onFile={handleFile} />}
        {job && job.status !== 'done' && <Progress job={job} />}
        {job?.status === 'done' && (
          <Recipe jobId={jobId} recipe={job.recipe} onChange={(recipe) => setJob({ ...job, recipe })} />
        )}
      </main>
    </>
  )
}
