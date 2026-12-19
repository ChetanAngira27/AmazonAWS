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

// Words where dadi is vague or pointing at something ("itna", "aise", "dekho"): the meaning is
// in her hands or the pan, not in the audio. Transcribe may write Hindi in Devanagari or in
// Latin letters, so we match both.
const VAGUE_WORDS = [
  'itna', 'itni', 'itne', 'thoda', 'thodi', 'thode', 'aise', 'aisa', 'aisi', 'dekho', 'dekhna',
  'andaaz', 'andaz', 'bas', 'jab tak', 'zara', 'ek mutthi', 'chutki',
  'इतना', 'इतनी', 'इतने', 'थोड़ा', 'थोडा', 'थोड़ी', 'थोड़े', 'ऐसे', 'ऐसा', 'ऐसी', 'देखो', 'देखना',
  'अंदाज़', 'अंदाज', 'बस', 'जब तक', 'ज़रा', 'जरा', 'मुट्ठी', 'चुटकी',
]
// NFC makes "ड़" written as one character or as "ड" + dot compare equal.
const VAGUE_RE = new RegExp(
  `(^|[\\s,.।!?])(${VAGUE_WORDS.map((w) => w.normalize('NFC')).join('|')})(?=$|[\\s,.।!?])`, 'i')

export const isVague = (text) => VAGUE_RE.test(text.normalize('NFC'))

// "[01:35-01:40 | 95s] ab thoda sa ghee daalo   <-- VAGUE/VISUAL: check the frame"
export const segmentsToText = (segs) =>
  segs.map((s) => `[${fmtTime(s.start)}-${fmtTime(s.end)} | ${Math.round(s.start)}s] ${s.text}` +
    (isVague(s.text) ? '   <-- VAGUE/VISUAL: check the frame' : '')).join('\n')
