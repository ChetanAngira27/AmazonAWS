# Andaaz Se 🍲

Record your dadi cooking and get a recipe a first-timer can follow, with her cues kept in.

Built for **WeMakeDevs Winter Hacks × AWS Builder Center** (Dec 17–20, 2026).

**Stack:** Node.js + Express · React (Vite) · Amazon S3 · Amazon Transcribe · Amazon Bedrock · Strands Agents (TypeScript SDK) · optional DynamoDB

---

# Part 1: What you need to know first (about 1 hour, tonight)

You already know the MERN stack. This project uses **E + R + N** exactly as you know them.
The only new pieces are AWS and "AI agents". Here's how they map to things you know:

| New thing | Think of it as… | What it does here |
|---|---|---|
| **AWS account + region** | Your cloud provider account, and which data centre you use | Use **us-east-1** for everything |
| **IAM user + access keys** | A username/password that your *code* uses to call AWS | `aws configure` saves it on your laptop; the SDK finds it automatically |
| **Amazon S3** | Google Drive for your code. "Buckets" are folders, "objects" are files | Stores the video, audio and transcript |
| **Amazon Transcribe** | A speech-to-text API | Turns dadi's Hindi/Hinglish into text, with the second each word was said |
| **Amazon Bedrock** | An API to call AI models (Claude, Nova…), like calling OpenAI | The brain: reads the transcript and looks at video frames |
| **Strands Agents** | A library that lets the AI *call your JS functions* in a loop | The agent calls `look_at_frame()` whenever dadi says "ab ye dekho" |
| **Zod** | Like a Mongoose schema, for any JS object | Forces the AI to return the recipe in an exact shape |
| **DynamoDB** (optional) | AWS's MongoDB-like database | Optional extra place to store jobs |
| **ffmpeg** | A command-line video tool | Pulls out the audio and one picture every 5 seconds |

### The one AWS SDK pattern you need
Every AWS call in this project looks like this:
```js
const s3 = new S3Client({ region: 'us-east-1' })           // 1. make a client once
await s3.send(new PutObjectCommand({ Bucket, Key, Body }))  // 2. send a "command"
```
Open `server/src/aws.js` and you'll see this pattern three times (S3, Transcribe, Bedrock).

### What an "agent" is, in one example
```js
const lookAtFrame = tool({ name: 'look_at_frame', description: '...', inputSchema: z.object({...}),
                    callback: async (input) => { /* your normal JS */ } })
const agent = new Agent({ model, tools: [lookAtFrame] })
await agent.invoke('Here is the transcript…')
```
The AI reads the transcript, decides by itself "I need to see the pan at 2:15", calls your
function with `{ timestamp_s: 135 }`, reads the answer, and keeps going until it writes the recipe.
That loop is what makes it an *agent* rather than a single API call.

### What NOT to learn this weekend
Python, FastAPI, Lambda, Docker, CDK, Terraform, Kubernetes. You don't need any of them to win this.

### If you want 20 minutes of reading
- AWS Builder Center → search "S3 getting started" and "Amazon Bedrock getting started"
- Strands TypeScript quickstart: https://strandsagents.com (Docs → TypeScript)
- Zod basics: https://zod.dev (just the "Basic usage" page)

---

# Part 2: Setup (Friday night)

### 1. Install tools (15 min)
- **Node.js 22+** (check: `node -v`). The Strands SDK needs 22 or newer.
- **git**
- **ffmpeg**: Windows `winget install ffmpeg` · Mac `brew install ffmpeg` · Linux `sudo apt install ffmpeg`
- **AWS CLI v2**: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html

Check all four: `node -v && git --version && ffmpeg -version && aws --version`
(Close and reopen the terminal after installing if a command isn't found.)

### 2. AWS account and keys (20 min)
1. Sign in at https://console.aws.amazon.com (new accounts get up to $200 credits).
2. **Budget alert first:** search "Budgets" → Create budget → Monthly cost budget → $20 → your email.
3. Search **IAM** → Users → **Create user** → name `andaaz-dev` → "Attach policies directly" → tick:
   `AmazonS3FullAccess`, `AmazonTranscribeFullAccess`, `AmazonBedrockFullAccess`, `AmazonDynamoDBFullAccess` → Create.
4. Click the user → **Security credentials** → **Create access key** → "Command Line Interface (CLI)" → copy both keys.
5. In your terminal:
   ```bash
   aws configure
   # Access Key ID:     paste
   # Secret Access Key: paste
   # Default region:    us-east-1
   # Output format:     json
   aws sts get-caller-identity     # should print your account number
   ```
> Never put these keys in code, in `.env`, in chat or in git. `aws configure` stores them safely in your home folder.

### 3. Turn on an AI model in Bedrock (do this early)
1. In the console, make sure the region (top right) says **N. Virginia (us-east-1)**.
2. Search **Bedrock** → **Model catalog**.
3. Choose a model that **accepts images**, such as a recent Claude Sonnet/Haiku or Amazon Nova Lite/Pro.
4. Click **Open in playground**, attach any food photo and ask "what's in this pan?".
   If it asks you to request access or fill an Anthropic use-case form, do it. It's usually quick.
5. Copy the model's **ID / inference profile ID** exactly (often starts with `us.` or `global.`). You need it in step 6.

### 4. Create your S3 bucket (2 min)
Bucket names must be unique worldwide, so add your name:
```bash
aws s3 mb s3://andaaz-se-yourname-2026 --region us-east-1
```

### 5. Put the project on GitHub (10 min)
```bash
cd andaaz-se
git init && git add . && git commit -m "Project skeleton"
# Create an empty PUBLIC repo called andaaz-se on github.com, then:
git remote add origin https://github.com/<you>/andaaz-se.git
git branch -M main && git push -u origin main
```
Commit small and often all weekend. The rules check that your git history matches the event dates.

### 6. Install and configure
```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Open `server/.env` and fill in `S3_BUCKET` (step 4) and `MODEL_ID` (step 3).

```bash
cd ../client
npm install
```

### 7. Record the footage (tonight or first thing Saturday)
- Phone **propped up**, landscape, pan clearly visible, good light.
- Ask dadi to **talk as she cooks**, the way she'd teach you: "ab ghee daalo… itna… jab tak rang na badle".
- Ask her to **show** things: "Dadi, dikhao kaisa hona chahiye". These are your best demo moments.
- 5–10 minutes is enough. For a long recipe, record the key stages.
- No dadi nearby? Anyone cooking anything (chai, poha, dal) works for building and testing.
- Ask her permission to use the clip in a public YouTube demo.

---

# Part 3: Build it in small steps

Each step proves one piece works before you join them together. Run everything from the `server/` folder.

### Step 1: your first agent (Bedrock + Strands)
File: `server/scripts/step1-hello-agent.js`
```bash
npm run step1
```
✅ You should see `🔧 tool called: cups_to_ml(1.5)` and an answer around 360 ml.
❌ `AccessDeniedException` → model access isn't on yet, or `MODEL_ID` has a typo, or wrong region.

### Step 2: speech to text (S3 + Transcribe)
File: `server/scripts/step2-transcribe.js`
```bash
npm run step2 -- C:/path/to/clip.mp4
```
It extracts the audio, uploads it to S3, runs Transcribe and prints lines like
`[01:35-01:40 | 95s] ab thoda sa ghee daalo`.
Some words will be wrong; that's fine, the agent fixes them. If it's very bad, try
`TRANSCRIBE_LANGUAGES=hi-IN` instead of `hi-IN,en-IN` in `.env` and compare.

### Step 3: can the AI see the pan? (Bedrock vision)
File: `server/scripts/step3-vision.js`
```bash
npm run step3 -- C:/path/to/clip.mp4 90
```
✅ It describes what's in the pan at 1:30.

**If steps 1–3 work, the hard part is done.** Commit and push.

### Step 4: the full app
Terminal 1 (backend):
```bash
cd server
npm run dev            # http://localhost:5000
```
Terminal 2 (frontend):
```bash
cd client
npm run dev            # open http://localhost:5173
```
Drop your clip on the page. You'll watch it go through:
**Frames & audio → Upload to S3 → Amazon Transcribe → Agent writing the recipe → Ready.**
The backend terminal shows each `🔧 look_at_frame` call. Film this for your demo video.

---

# Part 4: How the code fits together

```
client/ (React, port 5173)                  server/ (Express, port 5000)
 App.jsx ── upload ──────────────►  POST /api/jobs        index.js
          ◄─ poll every 2.5s ─────  GET  /api/jobs/:id         │
 Recipe.jsx ── answer ───────────►  POST /api/jobs/:id/answer  │
                                                         pipeline.js
                                       media.js  ── ffmpeg: audio + frame every 5s
                                       aws.js    ── S3 upload → Transcribe job
                                       transcript.js ── words → timestamped lines
                                       agent.js  ── Strands agent + look_at_frame tool
                                       store.js  ── data/<id>/job.json (+ DynamoDB)
```

| File | What it does |
|---|---|
| `server/src/index.js` | Express routes, plus multer for the upload, the same as in MERN |
| `server/src/pipeline.js` | Runs the steps in order and saves progress so the page can show it |
| `server/src/aws.js` | All AWS calls: S3, Transcribe, Bedrock vision |
| `server/src/agent.js` | **The core.** Recipe schema (Zod), system prompt, the `look_at_frame` tool |
| `server/src/media.js` | Runs ffmpeg |
| `server/src/store.js` | Saves each job as JSON (and to DynamoDB if enabled) |
| `client/src/App.jsx` | Upload → progress → recipe, polling the server |
| `client/src/components/Recipe.jsx` | Recipe page: ingredients, steps with frames, tips, the "how much?" questions |

Each run is saved in `server/data/<job_id>/` (video, frames, transcript, `job.json`).

---

# Part 5: Saturday, making it good

### Improve the recipe (afternoon)
Edit `SYSTEM_PROMPT` in `server/src/agent.js`, then re-run **only the agent**. It reuses the saved transcript, so no new upload and no new Transcribe cost:
```bash
curl -X POST http://localhost:5000/api/jobs/<job_id>/regenerate
```
Then open `http://localhost:5173/?job=<job_id>`.
- Too many/few steps → change "Aim for 6-10 steps".
- Vague cues → add "Always call look_at_frame before writing a visual_cue".
- Missing "itna" moments → search `data/<job_id>/segments.json` for `itna`, `thoda`, `aise`, `dekho` and mention them in the prompt.
- Frames don't match steps → set `FRAME_INTERVAL_S=3` in `.env`.

### Polish the UI (evening)
The key demo moment is the **"how much was itna?"** question: click an answer and the recipe updates. Make sure your run has at least one good question, then polish `client/src/styles.css`. Judges score design and usability.

### Freeze a demo result (late)
- `http://localhost:5173/?job=<job_id>` reloads a finished recipe any time, without processing again.
- Before recording, back up the job so you can reset after answering questions:
  `cp data/<job_id>/job.json ../demo-job-backup.json`

### Optional: DynamoDB (one more AWS service to show)
```bash
aws dynamodb create-table --table-name andaaz-se-jobs \
  --attribute-definitions AttributeName=job_id,AttributeType=S \
  --key-schema AttributeName=job_id,KeyType=HASH --billing-mode PAY_PER_REQUEST
```
Set `STORE=dynamodb` in `server/.env` and restart the server.

---

## Troubleshooting
| Error | Fix |
|---|---|
| `Could not load credentials` | Run `aws configure` again; check `aws sts get-caller-identity` |
| `AccessDeniedException` (Bedrock) | Model access not granted, wrong region, or `MODEL_ID` typo. Test in the Playground first. |
| `on-demand throughput isn't supported` | Use the **inference profile** ID (the one starting `us.`/`global.`) |
| Transcribe error about the bucket | Bucket and `AWS_REGION` must be the same region |
| `ffmpeg: not found` / `ENOENT` | Install ffmpeg and reopen the terminal |
| `StructuredOutputError` | The model couldn't fill the schema. Try again, or use a stronger model |
| React page shows nothing | Is the server running on port 5000? Check its terminal for errors |
| `SyntaxError: Cannot use import` | You need Node 22+ (`node -v`) |

## AI tools used
- **Claude (Anthropic), via Claude Code**: starter code, AWS setup guidance, debugging and planning.
