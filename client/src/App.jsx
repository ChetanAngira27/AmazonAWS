import { useEffect, useState } from 'react'
import { getJob, uploadVideo } from './api.js'
import Upload from './components/Upload.jsx'
import Progress from './components/Progress.jsx'
import Recipe from './components/Recipe.jsx'

const SERVICES = ['Amazon S3', 'Amazon Transcribe', 'Amazon Bedrock', 'Strands Agents']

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
      <header className="site">
        <a className="brand" href="/">
          <span className="logo" aria-hidden="true">🥕</span>
          <span>Andaaz <em>Se</em></span>
        </a>
        <ul className="services" aria-label="Built with">
          {SERVICES.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </header>
      <main>
        {error && <div className="card error" role="alert">{error}</div>}
        {!job && <Upload onFile={handleFile} />}
        {job && job.status !== 'done' && <Progress job={job} />}
        {job?.status === 'done' && (
          <Recipe jobId={jobId} recipe={job.recipe} onChange={(recipe) => setJob({ ...job, recipe })} />
        )}
      </main>
      <footer className="muted">Made for every dadi who cooks andaaz se.</footer>
    </>
  )
}
