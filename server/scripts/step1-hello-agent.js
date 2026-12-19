// STEP 1: your first AI agent. One tool, running on Amazon Bedrock.
// Run from server/:  npm run step1
import { Agent, BedrockModel, tool } from '@strands-agents/sdk'
import { z } from 'zod'
import { AWS_REGION, MODEL_ID } from '../src/config.js'

// A tool = a normal JS function + a description the AI reads to decide when to call it.
const cupsToMl = tool({
  name: 'cups_to_ml',
  description: 'Convert cups to millilitres.',
  inputSchema: z.object({ cups: z.number().describe('Number of cups') }),
  callback: ({ cups }) => {
    console.log(`   🔧 tool called: cups_to_ml(${cups})`)
    return cups * 240
  },
})

const agent = new Agent({
  model: new BedrockModel({ region: AWS_REGION, modelId: MODEL_ID }),
  tools: [cupsToMl],
})

// The agent decides by itself that it needs the tool, calls it, then answers.
await agent.invoke('Dadi used one and a half cups of milk. How many ml is that? Answer in one line.')
console.log('\n✅ If you saw "tool called" above, Bedrock + Strands are working.')
