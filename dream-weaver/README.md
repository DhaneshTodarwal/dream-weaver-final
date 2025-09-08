# Dream Weaver (MVP)

Turns a spoken or typed dream into a structured blueprint (title + narration + 3–4 scenes) then generates visuals and narrated audio.

## Stack
- Frontend: Vanilla HTML/CSS/JS + Web Speech API
- Backend: Node serverless-style handler (`/api/weave.js`) using Gemini Pro (text) + optional Gemini Image model + ElevenLabs TTS
- Deployment Target: Vercel (also runnable via local Express server)

## Environment Variables
Place real values in `.env.local` (never commit):
```
GOOGLE_API_KEY=
ELEVENLABS_API_KEY=
VOICE_ID=Rachel
USE_PLACEHOLDER_IMAGES=true   # set false to attempt real image generation
MOCK_MODE=false               # true = bypass APIs and return fixed mock blueprint
IMAGE_MODEL=gemini-2.5-flash
```

## Local Dev (No Vercel Login)
```bash
npm install            # first time
npm run dev            # starts local-dev-server (Express)
# or explicit alias
npm run dev:local

# Mock (offline) mode
MOCK_MODE=true npm run dev
```

## Via Vercel Emulator
```bash
npm run vercel         # requires `vercel login`
```

## Testing the API Quickly
```bash
node dev-transcript.mjs "I wandered a glass forest under a violet sky while a clockwork whale floated by"
```

## Roadmap / TODO
- Swap placeholders with real Gemini Image outputs (now behind flag)
- Timed image transitions synced to audio duration
- Download ZIP (blueprint + images + narration text)
- Shareable short links / stored blueprints
- Optional voice selection UI

## Notes
Audio is returned as base64 data URI for MVP; production should upload to object storage and return a URL.
