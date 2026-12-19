import { useEffect, useRef } from 'react'

const STAGES = [
  ['extracting', 'Frames & audio'],
  ['uploading', 'Upload to S3'],
  ['transcribing', 'Amazon Transcribe'],
  ['thinking', 'Agent writing the recipe'],
  ['done', 'Ready'],
]

export default function Progress({ job }) {
  const logRef = useRef(null)
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = 1e6 }, [job.log])
  const current = STAGES.findIndex(([key]) => key === job.status)

  return (
    <section className="card">
      <strong>{job.status === 'error' ? `Something went wrong: ${job.error}` : 'Working on it…'}</strong>
      <div className="stages">
        {STAGES.map(([key, label], i) => (
          <span key={key} className={`stage ${i < current ? 'done' : i === current ? 'active' : ''}`}>{label}</span>
        ))}
      </div>
      <pre className="log" ref={logRef}>{(job.log || []).join('\n')}</pre>
    </section>
  )
}
