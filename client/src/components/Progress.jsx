import { useEffect, useRef } from 'react'

const STAGES = [
  ['extracting', '🎞️', 'Frames & audio', 'ffmpeg'],
  ['uploading', '☁️', 'Upload', 'Amazon S3'],
  ['transcribing', '🎙️', 'Listening', 'Amazon Transcribe'],
  ['thinking', '🤖', 'Writing the recipe', 'Strands agent on Bedrock'],
  ['done', '✅', 'Ready', ''],
]

export default function Progress({ job }) {
  const logRef = useRef(null)
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = 1e6 }, [job.log])
  const failed = job.status === 'error'
  // 'queued' and 'error' aren't stages; the log below shows where an error happened.
  const current = Math.max(0, STAGES.findIndex(([key]) => key === job.status))
  const looks = (job.log || []).filter((l) => l.includes('look_at_frame')).length

  return (
    <section className="card progress" aria-live="polite">
      <h2>{failed ? 'Something went wrong' : 'Working on it…'}</h2>
      {failed
        ? <p className="error-text">{job.error}</p>
        : <p className="muted">This takes a few minutes for a 10-minute video. You can leave this page open.</p>}

      <ol className="stepper">
        {STAGES.map(([key, icon, label, by], i) => {
          const state = failed ? (i < current ? 'done' : '') : i < current ? 'done' : i === current ? 'active' : ''
          return (
            <li key={key} className={state}>
              <span className="dot" aria-hidden="true">{state === 'done' ? '✓' : icon}</span>
              <span className="label">{label}</span>
              {by && <span className="by">{by}</span>}
            </li>
          )
        })}
      </ol>

      {looks > 0 && <p className="looks">👀 The agent has looked at the video {looks} time{looks > 1 ? 's' : ''} to check amounts and colours.</p>}
      <pre className="log" ref={logRef}>{(job.log || []).join('\n')}</pre>
    </section>
  )
}
