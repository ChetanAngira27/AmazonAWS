// Every call to AWS lives in this file.
// AWS SDK v3 pattern: create a client once, then `await client.send(new SomeCommand({...}))`.
import fs from 'node:fs'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import {
  TranscribeClient, StartTranscriptionJobCommand, GetTranscriptionJobCommand,
} from '@aws-sdk/client-transcribe'
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { AWS_REGION, S3_BUCKET, TRANSCRIBE_LANGUAGES, VISION_MODEL_ID } from './config.js'

// Credentials are picked up automatically from `aws configure` (~/.aws/credentials).
const s3 = new S3Client({ region: AWS_REGION })
const transcribe = new TranscribeClient({ region: AWS_REGION })
const bedrock = new BedrockRuntimeClient({ region: AWS_REGION })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- S3: store files ----------
export async function uploadToS3(localPath, key) {
  await new Upload({
    client: s3,
    params: { Bucket: S3_BUCKET, Key: key, Body: fs.createReadStream(localPath) },
  }).done()
  return `s3://${S3_BUCKET}/${key}`
}

// ---------- Transcribe: speech -> timestamped text ----------
export async function transcribeAudio(s3Uri, jobName, log = console.log) {
  const params = {
    TranscriptionJobName: jobName,
    Media: { MediaFileUri: s3Uri },
    MediaFormat: 'mp3',
    OutputBucketName: S3_BUCKET,
    OutputKey: `transcripts/${jobName}.json`,
  }
  if (TRANSCRIBE_LANGUAGES.length > 1) {
    params.IdentifyMultipleLanguages = true
    params.LanguageOptions = TRANSCRIBE_LANGUAGES
  } else {
    params.LanguageCode = TRANSCRIBE_LANGUAGES[0]
  }

  await transcribe.send(new StartTranscriptionJobCommand(params))
  log(`Transcribe job started: ${jobName}`)

  // Transcribe works in the background, so we check every 5 seconds until it's done.
  while (true) {
    const { TranscriptionJob: job } = await transcribe.send(
      new GetTranscriptionJobCommand({ TranscriptionJobName: jobName }))
    if (job.TranscriptionJobStatus === 'COMPLETED') break
    if (job.TranscriptionJobStatus === 'FAILED') throw new Error(`Transcribe failed: ${job.FailureReason}`)
    await sleep(5000)
  }

  const res = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: `transcripts/${jobName}.json` }))
  return JSON.parse(await res.Body.transformToString())
}

// ---------- Bedrock: ask a multimodal model about one image ----------
export async function describeImage(imagePath, question) {
  const res = await bedrock.send(new ConverseCommand({
    modelId: VISION_MODEL_ID,
    messages: [{
      role: 'user',
      content: [
        { image: { format: 'jpeg', source: { bytes: fs.readFileSync(imagePath) } } },
        { text: question },
      ],
    }],
    inferenceConfig: { maxTokens: 400, temperature: 0.2 },
  }))
  return res.output.message.content.map((c) => c.text || '').join('')
}
