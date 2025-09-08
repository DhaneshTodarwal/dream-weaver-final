import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';

// Load env
// Load .env.local first (developer overrides), then fall back to .env if present.
if (fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local' });
} else if (fs.existsSync('.env')) {
  dotenv.config({ path: '.env' });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.use(express.json({ limit: '1mb' }));

// Static
app.use(express.static(__dirname));

// Import the serverless handler
import weaveHandler from './api/weave.js';

app.post('/api/weave', (req, res) => {
  // mimic Vercel req/res shape
  weaveHandler(req, res);
});

// Helpful GET endpoint so opening /api/weave in the browser explains usage instead of 404
app.get('/api/weave', (req, res) => {
  res.status(405).json({
    error: 'Method Not Allowed',
    message: 'Use POST /api/weave with JSON { "transcript": "..." }',
    example: { transcript: 'I was walking through a forest of glowing clocks while stars rained down' }
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const port = process.env.PORT || 5173;
app.listen(port, () => {
  console.log(`Local dev server running at http://localhost:${port}`);
  console.log('Env summary:', {
    USE_PLACEHOLDER_IMAGES: process.env.USE_PLACEHOLDER_IMAGES,
    MOCK_MODE: process.env.MOCK_MODE,
    IMAGE_MODEL: process.env.IMAGE_MODEL,
  TEXT_MODEL: process.env.TEXT_MODEL,
  VOICE_ID: process.env.VOICE_ID
  });
});
