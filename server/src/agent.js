// The Strands agent: transcript + video frames -> structured recipe.
import path from 'node:path'
import { Agent, BedrockModel, tool } from '@strands-agents/sdk'
import { z } from 'zod'
import { AWS_REGION, MAX_FRAME_LOOKS, MODEL_ID } from './config.js'
import { describeImage } from './aws.js'
import { nearestFrame } from './media.js'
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
with transcription errors) into a recipe that a first-time cook can follow.

You have a tool look_at_frame that shows you what was in the video at a given second.
Use it to:
- see what the food looks like when she says "ab ye dekho", "aisa hona chahiye",
  "jab rang badal jaye", or anything about colour, texture or doneness;
- check quantities when she says "itna", "thoda sa", "andaaz se" (look at the spoon, bowl, pack);
- pick the best frame to illustrate each step.
Use it at most ${MAX_FRAME_LOOKS} times. Prefer moments where her words point at something visual.

Rules:
- Keep the cues that matter: how it should look, smell or sound before the next step.
- Never invent precise quantities. If she was vague, estimate, set is_estimate to true, keep her
  original words, and if a frame doesn't settle it, add a question for the user with 2-4 options.
- Fix obvious transcription errors silently, but keep her quotes recognisable.
- Use the seconds shown in the transcript for start_s, end_s, frame_time_s and time_s.
- Aim for 6-10 steps. Write instructions in simple English.`

const REVISE_PROMPT = `You update a recipe after the user answers one of its open questions.
Apply the answer to the related ingredient (and any step that mentions it): set the amount,
set is_estimate to false, keep original_words, and remove that question from questions.
Change nothing else.`

const makeModel = () => new BedrockModel({
  region: AWS_REGION, modelId: MODEL_ID, maxTokens: 8000, temperature: 0.3,
})

export async function generateRecipe(segments, frames, framesDir, log = console.log) {
  let looks = 0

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
      const f = nearestFrame(frames, timestamp_s)
      log(`🔧 look_at_frame #${looks} t=${f.t}s: ${question}`)
      const answer = await describeImage(path.join(framesDir, f.file), question)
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
  const videoLength = frames.length ? frames[frames.length - 1].t : 0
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
