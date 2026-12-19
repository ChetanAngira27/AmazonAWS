// Turn Transcribe's word-by-word output into short timestamped lines the agent can read.

export function toSegments(transcribeJson, maxGap = 1.0, maxLen = 12.0) {
  const segs = []
  let cur = null
  for (const item of transcribeJson.results.items) {
    const word = item.alternatives[0].content
    if (item.type === 'punctuation') {
      if (cur) {
        cur.text += word
        if ('.?!।'.includes(word)) { segs.push(cur); cur = null }
      }
      continue
    }
    const start = Number(item.start_time)
    const end = Number(item.end_time)
    if (cur && (start - cur.end > maxGap || end - cur.start > maxLen)) { segs.push(cur); cur = null }
    if (!cur) cur = { start, end, text: word }
    else { cur.text += ' ' + word; cur.end = end }
  }
  if (cur) segs.push(cur)
  return segs
}

export const fmtTime = (s) => {
  s = Math.floor(s)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// "[01:35-01:40 | 95s] ab thoda sa ghee daalo"
export const segmentsToText = (segs) =>
  segs.map((s) => `[${fmtTime(s.start)}-${fmtTime(s.end)} | ${Math.round(s.start)}s] ${s.text}`).join('\n')
