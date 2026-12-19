import { useState } from 'react'

export default function Upload({ onFile }) {
  const [over, setOver] = useState(false)
  return (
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
      <div className="big">🎥</div>
      <strong>Drop a cooking video here</strong> or click to choose
      <div className="muted">5–15 min, phone video is fine, Hindi / Hinglish commentary</div>
    </label>
  )
}
