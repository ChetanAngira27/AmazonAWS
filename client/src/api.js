// All calls to the Express server.

export async function uploadVideo(file) {
  const form = new FormData()
  form.append('video', file)
  const res = await fetch('/api/jobs', { method: 'POST', body: form })
  if (!res.ok) throw new Error((await res.json()).error || 'Upload failed')
  return (await res.json()).id
}

export async function getJob(id) {
  const res = await fetch(`/api/jobs/${id}`)
  if (!res.ok) throw new Error('Job not found')
  return res.json()
}

export async function answerQuestion(id, questionId, answer) {
  const res = await fetch(`/api/jobs/${id}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question_id: questionId, answer }),
  })
  if (!res.ok) throw new Error((await res.json()).error || 'Could not update recipe')
  return res.json()
}

export const fmtTime = (s = 0) => {
  s = Math.round(s)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
