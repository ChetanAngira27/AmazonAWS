import { useState } from 'react'
import { answerQuestion, fmtTime } from '../api.js'

function Question({ q, onAnswer, busy }) {
  const [text, setText] = useState('')
  return (
    <div className="question" style={{ opacity: busy ? 0.5 : 1 }}>
      <div>🤔 <strong>{q.question}</strong> <span className="muted">at {fmtTime(q.time_s)}</span></div>
      <div className="options">
        {(q.options || []).map((o) => (
          <button key={o} className="ghost" disabled={busy} onClick={() => onAnswer(q.id, o)}>{o}</button>
        ))}
        <input
          placeholder="or type it"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && onAnswer(q.id, text.trim())}
        />
      </div>
    </div>
  )
}

export default function Recipe({ jobId, recipe, onChange }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function handleAnswer(questionId, answer) {
    setBusy(questionId)
    setError('')
    try {
      onChange(await answerQuestion(jobId, questionId, answer))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <section className="card">
        <h2>{recipe.title}</h2>
        <p className="muted">{recipe.summary}</p>
        <p className="muted">🍽️ Serves {recipe.serves} · ⏱️ {recipe.total_time}</p>
      </section>

      {recipe.questions?.length > 0 && (
        <section className="card">
          <h3>Dadi used “andaaz se” here. Help us pin it down</h3>
          {recipe.questions.map((q) => (
            <Question key={q.id} q={q} busy={busy === q.id} onAnswer={handleAnswer} />
          ))}
          {error && <p className="error-text">{error}</p>}
        </section>
      )}

      <div className="grid">
        <div>
          <section className="card">
            <h3>Ingredients</h3>
            <ul className="ingredients">
              {recipe.ingredients.map((i) => (
                <li key={i.id}>
                  <strong>{i.amount}</strong> {i.name}
                  {i.is_estimate && <span className="badge">estimate</span>}
                  {i.original_words && <div className="quote">“{i.original_words}”</div>}
                </li>
              ))}
            </ul>
          </section>
          {recipe.tips?.length > 0 && (
            <section className="card">
              <h3>👵 Dadi's tips</h3>
              <ul className="tips">
                {recipe.tips.map((t, n) => (
                  <li key={n}>{t.text}{t.quote && <div className="quote">“{t.quote}”</div>}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="card">
          <h3>Steps</h3>
          {recipe.steps.map((s, n) => (
            <div className="step" key={s.id}>
              <div>
                {s.frame_url && <img src={s.frame_url} alt={s.title} />}
                <div className="muted">{fmtTime(s.start_s)}–{fmtTime(s.end_s)}</div>
              </div>
              <div>
                <div className="step-title">Step {n + 1} · {s.title}</div>
                <div>{s.instruction}</div>
                {s.visual_cue && <div className="cue">👀 <strong>Look for:</strong> {s.visual_cue}</div>}
                {s.quote && <div className="quote">“{s.quote}”</div>}
              </div>
            </div>
          ))}
        </section>
      </div>

      <p className="center"><button className="ghost" onClick={() => (location.href = '/')}>Try another video</button></p>
    </>
  )
}
