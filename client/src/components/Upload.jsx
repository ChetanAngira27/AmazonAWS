import { useState } from 'react'

const HOW = [
  ['🎥', 'Record', 'Film dadi cooking and talking, the way she would teach you.'],
  ['👂', 'Listen & look', 'Amazon Transcribe hears her Hinglish. The agent looks at the video whenever she says "itna" or "aise".'],
  ['📖', 'Cook it', 'Get steps with her cues kept in, and pin down every "thoda sa" with one tap.'],
]

export default function Upload({ onFile }) {
  const [over, setOver] = useState(false)
  return (
    <>
      <section className="hero">
        <h1>Dadi doesn't measure.<br /><span>She cooks andaaz se.</span></h1>
        <p>Record her making gajar ka halwa and turn her running commentary into a recipe a
          first-timer can follow, without losing the cues that matter, like how the carrots
          should look before the milk goes in.</p>
      </section>

      <label
        className={`drop ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0])
        }}
      >
        <input type="file" accept="video/*" hidden onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
        <div className="big" aria-hidden="true">🎥</div>
        <strong>Drop a cooking video here</strong>
        <span className="btn">or choose a file</span>
        <div className="muted">5–15 min phone video · Hindi / Hinglish commentary</div>
      </label>

      <ol className="how">
        {HOW.map(([icon, title, text], n) => (
          <li key={title}>
            <span className="how-icon" aria-hidden="true">{icon}</span>
            <strong>{n + 1}. {title}</strong>
            <p className="muted">{text}</p>
          </li>
        ))}
      </ol>
    </>
  )
}
