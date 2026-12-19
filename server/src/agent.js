// The Strands agent: transcript + video frames -> structured recipe.
import fs from 'node:fs'
import path from 'node:path'
import { Agent, BedrockModel, tool } from '@strands-agents/sdk'
import { z } from 'zod'
import { AWS_REGION, MAX_FRAME_LOOKS, MODEL_ID } from './config.js'
import { describeImage } from './aws.js'
import { grabFrame, nearestFrame } from './media.js'
import { segmentsToText } from './transcript.js'

// The shape of the recipe, written with Zod (think of it like a Mongoose schema).
// Strands makes the model return data in exactly this shape and retries if it doesn't.
export const RecipeSchema = z.object({
  title: z.string().describe('e.g. "Gajar ka Halwa (Dadi\'s way)"'),
  summary: z.string().describe('One sentence a first-timer can read'),
  serves: z.string(),
  total_time: z.string(),
  ingredients: z.array(z.object({
    id: z.string().describe('i1, i2, ...'),
    name: z.string(),
    amount: z.string().describe('e.g. "~2 tbsp"'),
    is_estimate: z.boolean().describe('true when she was vague and you estimated'),
    original_words: z.string().optional().describe('Her exact words, e.g. "thoda sa ghee"'),
    question_id: z.string().optional().describe('id of the open question about this amount, if any'),
  })),
  steps: z.array(z.object({
    id: z.string(),
    title: z.string(),
    instruction: z.string().describe('Clear instruction in simple English'),
    visual_cue: z.string().describe('What it should LOOK/SMELL/SOUND like before moving on'),
    start_s: z.number(),
    end_s: z.number(),
    frame_time_s: z.number().describe('Second of the video that best shows this step'),
    quote: z.string().optional().describe("Dadi's words for this step (Hindi/Hinglish)"),
  })),
  tips: z.array(z.object({
    text: z.string(),
    quote: z.string().optional(),
    time_s: z.number().optional(),
  })),
  questions: z.array(z.object({
    id: z.string().describe('q1, q2, ...'),
    time_s: z.number(),
    related_ingredient_id: z.string().optional(),
    question: z.string().describe('e.g. "Dadi said \'itna\' while adding ghee. Roughly how much?"'),
    options: z.array(z.string()).describe('2-4 sensible answers'),
  })),
})

const SYSTEM_PROMPT = `You turn a home cook's spoken, timestamped commentary (often Hindi/Hinglish,
sometimes in Devanagari, with transcription errors) into a recipe a first-time cook can follow.
The cook is usually a grandmother (dadi) teaching from memory, so amounts are "andaaz se".

THE HARD PART: her words and her hands go together. When she says "itna", "thoda sa", "aise" or
"ye dekho", the amount or the look is shown, not spoken. Transcript lines marked
"<-- VAGUE/VISUAL" are those moments.

You have a tool look_at_frame(timestamp_s, question) that shows you the video at that exact second.
- Call it for EVERY marked line that is about an amount or a doneness cue (up to your budget).
  Ask a precise question: "How much ghee is in the spoon or her hand? Compare it to the spoon size."
- If her words come slightly before or after the action, look 1-3 seconds later as well.
- Before writing a visual_cue for a step, look at that moment so the cue describes what you saw.
- Use at most ${MAX_FRAME_LOOKS} looks. Spend them on amounts and doneness, not on obvious steps.

Cues that matter (example: gajar ka halwa, adapt to whatever dish this is):
- carrots after roasting in ghee, BEFORE the milk goes in: colour (orange to deeper orange),
  softer, raw smell gone, volume reduced;
- milk reducing: how thick, how much liquid is left, whether it coats the spatula;
- after sugar: it turns wet again, then dries; ghee starting to separate at the edges means done.

Rules:
- Never invent precise quantities. When she is vague, estimate from the frame (spoons, katori,
  pack size, pan size), set is_estimate to true and keep her original_words.
- If the frame doesn't settle an amount, add a question with 2-4 realistic options
  (e.g. "1 tbsp", "2 tbsp", "1/4 cup") and set question_id on that ingredient.
- Fix obvious transcription errors silently, but keep her quotes recognisable (Hinglish in Latin letters).
- Use the seconds shown in the transcript for start_s, end_s, frame_time_s and time_s.
- 6-10 steps. Simple English. Every step needs a visual_cue: what it should look, smell or sound
  like before moving on.
- Put her small wisdom ("dhyaan rakhna, neeche lag jaata hai") in tips with her quote.`

const REVISE_PROMPT = `You update a recipe after the user answers one of its open questions.
Apply the answer to the related ingredient (and any step that mentions it): set the amount,
set is_estimate to false, keep original_words, and remove that question from questions.
Change nothing else.`

const makeModel = () => new BedrockModel({
  region: AWS_REGION, modelId: MODEL_ID, maxTokens: 8000, temperature: 0.3,
})

export async function generateRecipe(segments, frames, framesDir, log = console.log, videoPath = null) {
  let looks = 0
  const videoLength = frames.length ? frames[frames.length - 1].t : 0

  // Grab the exact second from the video (gestures last a moment), or fall back to the
  // nearest saved snapshot if the video isn't available.
  async function frameAt(t) {
    t = Math.max(0, Math.round(t * 10) / 10)
    if (videoPath) {
      try {
        const file = path.join(framesDir, `look_${t}.jpg`)
        await grabFrame(videoPath, t, file)
        // Past the end of the video ffmpeg writes nothing, so check before using it.
        if (fs.existsSync(file)) return { t, path: file }
      } catch { /* fall through to the nearest snapshot */ }
    }
    const f = nearestFrame(frames, t)
    return { t: f.t, path: path.join(framesDir, f.file) }
  }

  // A tool is just a function the AI is allowed to call, with a description and input schema.
  const lookAtFrame = tool({
    name: 'look_at_frame',
    description: 'Look at the video frame closest to a moment in the cooking video.',
    inputSchema: z.object({
      timestamp_s: z.number().describe('Seconds from the start of the video'),
      question: z.string().describe('What you want to know, e.g. "What colour and texture are the carrots?"'),
    }),
    callback: async ({ timestamp_s, question }) => {
      if (looks >= MAX_FRAME_LOOKS) return 'Frame budget used up. Finish the recipe with what you have.'
      looks += 1
      const f = await frameAt(timestamp_s)
      log(`🔧 look_at_frame #${looks} t=${f.t}s: ${question}`)
      const answer = await describeImage(f.path,
        'This is one frame from a home cooking video. Look closely at the pan, the hands, spoons ' +
        `and bowls. ${question} If an amount is shown, estimate it in spoons, katori or cups.`)
      return `[frame at ${f.t}s] ${answer}`
    },
  })

  const agent = new Agent({
    model: makeModel(),
    tools: [lookAtFrame],
    systemPrompt: SYSTEM_PROMPT,
    structuredOutputSchema: RecipeSchema,
    printer: false,
  })

  log('🤖 Agent is reading the transcript…')
  const result = await agent.invoke(
    `Timestamped transcript of the cooking video (about ${videoLength}s long):\n\n${segmentsToText(segments)}`)
  return result.structuredOutput
}

export async function reviseRecipe(recipe, questionId, answer) {
  const agent = new Agent({
    model: makeModel(),
    systemPrompt: REVISE_PROMPT,
    structuredOutputSchema: RecipeSchema,
    printer: false,
  })
  const result = await agent.invoke(
    `Recipe:\n${JSON.stringify(recipe)}\n\nQuestion id: ${questionId}\nUser's answer: ${answer}`)
  return result.structuredOutput
}
