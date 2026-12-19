import { useState } from 'react'
import { answerQuestion, fmtTime } from '../api.js'

function Question({ q, onAnswer, busy }) {
  const [text, setText] = useState('')
  return (
    <div className={`question ${busy ? 'busy' : ''}`}>
      {q.frame_url && (
        <figure>
          <img src={q.frame_url} alt={`Video at ${fmtTime(q.time_s)}`} />
          <figcaption>{fmtTime(q.time_s)}</figcaption>
        </figure>
      )}
      <div>
        <p className="q-text">{q.question}</p>
        <div className="options">
          {(q.options || []).map((o) => (
            <button key={o} className="chip" disabled={busy} onClick={() => onAnswer(q.id, o)}>{o}</button>
          ))}
          <input
            aria-label="Type your own answer"
            placeholder="or type it, then Enter"
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && text.trim() && onAnswer(q.id, text.trim())}
          />
        </div>
        {busy && <p className="muted">Updating the recipe…</p>}
      </div>
    </div>
  )
}

export default function Recipe({ jobId, recipe, onChange }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [have, setHave] = useState({}) // ingredient checklist while cooking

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

  const estimates = recipe.ingredients.filter((i) => i.is_estimate).length

  return (
    <article className="recipe">
      <section className="card recipe-hero">
        <p className="eyebrow">Dadi's recipe</p>
        <h1>{recipe.title}</h1>
        <p className="summary">{recipe.summary}</p>
        <ul className="meta">
          <li>🍽️ Serves {recipe.serves}</li>
          <li>⏱️ {recipe.total_time}</li>
          <li>👣 {recipe.steps.length} steps</li>
          {estimates > 0 && <li>🤏 {estimates} andaaz se amounts</li>}
        </ul>
        <div className="actions no-print">
          <button className="ghost" onClick={() => window.print()}>🖨️ Print</button>
          <button className="ghost" onClick={() => (location.href = '/')}>Try another video</button>
        </div>
      </section>

      {recipe.questions?.length > 0 && (
        <section className="card questions no-print">
          <h2>🤔 How much was “thoda sa”?</h2>
          <p className="muted">Dadi showed these amounts with her hands. Pick the closest one and the recipe updates.</p>
          {recipe.questions.map((q) => (
            <Question key={q.id} q={q} busy={busy === q.id} onAnswer={handleAnswer} />
          ))}
          {error && <p className="error-text" role="alert">{error}</p>}
        </section>
      )}

      <div className="grid">
        <aside>
          <section className="card">
            <h2>Ingredients</h2>
            <ul className="ingredients">
              {recipe.ingredients.map((i) => (
                <li key={i.id} className={have[i.id] ? 'have' : ''}>
                  <label>
                    <input type="checkbox" checked={!!have[i.id]}
                      onChange={() => setHave({ ...have, [i.id]: !have[i.id] })} />
                    <span>
                      <strong>{i.amount}</strong> {i.name}
                      {i.is_estimate && <span className="badge" title="Dadi didn't say an exact amount">estimate</span>}
                      {i.original_words && <span className="quote">“{i.original_words}”</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          {recipe.tips?.length > 0 && (
            <section className="card tips">
              <h2>👵 Dadi's tips</h2>
              <ul>
                {recipe.tips.map((t, n) => (
                  <li key={n}>{t.text}{t.quote && <span className="quote">“{t.quote}”</span>}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        <section className="card">
          <h2>Steps</h2>
          <ol className="steps">
            {recipe.steps.map((s, n) => (
              <li className="step" key={s.id}>
                <span className="num" aria-hidden="true">{n + 1}</span>
                <div className="step-body">
                  <h3>{s.title}</h3>
                  {s.frame_url && (
                    <figure>
                      <img src={s.frame_url} alt={`Step ${n + 1}: ${s.title}`} loading="lazy" />
                      <figcaption>{fmtTime(s.start_s)}–{fmtTime(s.end_s)}</figcaption>
                    </figure>
                  )}
                  <p>{s.instruction}</p>
                  {s.visual_cue && <p className="cue"><strong>👀 Before moving on:</strong> {s.visual_cue}</p>}
                  {s.quote && <p className="quote dadi">Dadi: “{s.quote}”</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  )
}
