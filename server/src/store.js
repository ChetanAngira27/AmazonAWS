// Job storage: a JSON file per job in data/<id>/job.json.
// Set STORE=dynamodb in .env to also save every job to DynamoDB (AWS's MongoDB-like database).
import fs from 'node:fs'
import path from 'node:path'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, PutCommand, GetCommand } from '@aws-sdk/lib-dynamodb'
import { AWS_REGION, DATA_DIR, DDB_TABLE, STORE } from './config.js'

const ddb = STORE === 'dynamodb'
  ? DynamoDBDocumentClient.from(new DynamoDBClient({ region: AWS_REGION }))
  : null

const jobFile = (id) => path.join(DATA_DIR, id, 'job.json')

export async function getJob(id) {
  if (fs.existsSync(jobFile(id))) return JSON.parse(fs.readFileSync(jobFile(id), 'utf8'))
  if (ddb) {
    const { Item } = await ddb.send(new GetCommand({ TableName: DDB_TABLE, Key: { job_id: id } }))
    if (Item) return JSON.parse(Item.data)
  }
  return null
}

export async function saveJob(job) {
  fs.mkdirSync(path.dirname(jobFile(job.id)), { recursive: true })
  fs.writeFileSync(jobFile(job.id), JSON.stringify(job, null, 2))
  if (ddb) {
    await ddb.send(new PutCommand({
      TableName: DDB_TABLE,
      Item: { job_id: job.id, status: job.status || '', data: JSON.stringify(job) },
    }))
  }
}

export async function updateJob(id, fields) {
  const job = (await getJob(id)) || { id }
  Object.assign(job, fields)
  await saveJob(job)
  return job
}
