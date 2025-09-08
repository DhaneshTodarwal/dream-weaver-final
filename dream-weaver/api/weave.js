// Serverless function skeleton for Dream Weaver
// NOTE: Provide your API keys via environment variables in deployment (e.g., VERCEL / .env)
// GOOGLE_API_KEY

import { GoogleGenerativeAI } from "@google/generative-ai";

// Optional feature flags via env
const USE_PLACEHOLDER_IMAGES = process.env.USE_PLACEHOLDER_IMAGES === 'true';
const IMAGE_MODEL = process.env.IMAGE_MODEL || 'gemini-2.5-flash';
const TEXT_MODEL = process.env.TEXT_MODEL || 'gemini-1.5-flash';
const MAX_RETRIES = 2; // retry JSON parse / regeneration
const MOCK_MODE = process.env.MOCK_MODE === 'true';

// Simple in-memory cache (ephemeral) { key: { ts, data } }
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const cache = new Map();

function cacheKey(transcript) {
  // lightweight hash (not cryptographic) for speed
  let h = 0, i = 0, len = transcript.length;
  while (i < len) { h = (h << 5) - h + transcript.charCodeAt(i++) | 0; }
  return h.toString();
}

const SYSTEM_PROMPT = `You are a "Dream Architect" AI. Your purpose is to deconstruct a user's dream transcript into a structured, multi-sensory experience blueprint. You must analyze the text and respond ONLY with a valid JSON object, without any additional text or explanations before or after the JSON.\n\nThe user's dream transcript will be chaotic. Your job is to find the narrative, identify the key visual moments, and extract a clean narration script.\n\nThe JSON output MUST follow this exact structure:\n{\n  "title": "A short, evocative title for the dream",\n  "narrationScript": "A clean, first-person narration script of the entire dream, suitable for a text-to-speech engine. Maximum 100 words.",\n  "mood": "Analyze the overall feeling of the dream. Choose ONE of the following: 'wondrous', 'calm', 'eerie', 'adventurous', 'mysterious'.",\n  "character_focus": "Identify the main recurring character or object if one exists (e.g., 'a golden retriever named Rusty', 'a mysterious woman in a red dress'). If none, use null.",\n  "scenes": [\n    {\n      "scene_number": 1,\n      "description": "A brief, one-sentence description of this scene.",\n      "image_prompt": "A highly detailed, artistic, and vivid image generation prompt for this scene. The prompt should be cinematic, surreal, and emotionally resonant. Include details on lighting, color, and style. Example Style: 'ethereal fantasy, cinematic lighting, ultra-detailed, octane render'."\n    },\n    {\n      "scene_number": 2,\n      "description": "...",\n      "image_prompt": "..."\n    }\n  ]\n}\n\nConstraints:\n- The scenes array must contain a minimum of 3 and a maximum of 4 scenes.\n- If character_focus is identified, incorporate its description consistently into the image_prompt for each scene where it appears.\n- The image_prompt must be descriptive enough to generate a unique, stunning image.\nReturn ONLY the JSON.`;

async function callLLM(model, transcript) {
  const prompt = SYSTEM_PROMPT + '\n\nTRANSCRIPT:\n' + transcript + '\n\nJSON:';
  const response = await model.generateContent([{ text: prompt }]);
  return response?.response?.text?.() || '';
}

function extractJson(rawText) {
  // Remove code fences/backticks if present
  const cleaned = rawText.replace(/```json|```/gi, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first === -1 || last === -1) throw new Error('No JSON braces found');
  const slice = cleaned.substring(first, last + 1);
  return JSON.parse(slice);
}

function validateBlueprint(blueprint) {
  if (!blueprint || typeof blueprint !== 'object') throw new Error('Blueprint not object');
  if (!Array.isArray(blueprint.scenes)) throw new Error('Scenes missing');
  if (blueprint.scenes.length < 3 || blueprint.scenes.length > 4) throw new Error('Scenes length out of bounds');
  blueprint.scenes.forEach((s, i) => {
    if (typeof s.image_prompt !== 'string' || !s.image_prompt.trim()) {
      throw new Error('Scene missing image_prompt at index ' + i);
    }
  });
  return blueprint;
}

async function generateImages(genAI, scenes) {
  console.log('[IMAGE] Generating images, USE_PLACEHOLDER_IMAGES:', USE_PLACEHOLDER_IMAGES);
  if (USE_PLACEHOLDER_IMAGES) {
    console.log('[IMAGE] Using simple placeholders');
    return scenes.map((s, i) => `https://placehold.co/800x450/4338ca/ffffff?text=Scene+${i + 1}`);
  }

  // In a real implementation, you would use an AI image generation model.
  // For this demo, we are using a dynamic placeholder service.
  console.log('[IMAGE] Using dynamic placeholder service (picsum.photos)');
  const imageUrls = scenes.map((scene, index) => {
    const sceneNum = scene.scene_number || (index + 1);
    // Use a service that provides random, visually interesting images.
    // The random query param ensures a different image for each scene.
    return `https://picsum.photos/800/450?random=${sceneNum}`;
  });

  console.log('[IMAGE] Generated', imageUrls.length, 'image URLs');
  return imageUrls;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { transcript, skipImages = false } = req.body || {};
  try {
    console.log('[API] /api/weave received', {
      hasTranscript: typeof transcript === 'string',
      skipImages,
      transcriptLength: transcript?.length
    });
  } catch (_) { /* ignore logging errors */ }
  if (!transcript || typeof transcript !== 'string') {
    return res.status(400).json({ error: 'Missing transcript' });
  }
  if (transcript.length > 1200) {
    return res.status(400).json({ error: 'Transcript too long (max 1200 chars)' });
  }
  if (transcript.replace(/[^a-z]/gi,'').length < 8) {
    return res.status(400).json({ error: 'Transcript too short / unintelligible' });
  }

  const key = cacheKey(transcript);
  const cached = cache.get(key);
  if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
    return res.status(200).json(cached.data);
  }

  const googleApiKey = process.env.GOOGLE_API_KEY;
  if (!MOCK_MODE) {
    if (!googleApiKey) return res.status(500).json({ error: 'Missing Google API key' });
  }

  try {
    const t0 = Date.now();
    if (MOCK_MODE) {
      const mockBlueprint = {
        title: 'Mock Dream: Crystal Atrium',
        narrationScript: 'I walk through a crystalline atrium while soft auroras ripple above. Time feels elastic as a luminous compass guides me forward.',
        character_focus: null,
        scenes: [
          { scene_number: 1, description: 'A vast crystal hall shimmering with refracted aurora light.', image_prompt: 'Prismatic crystal atrium, vaulted translucent arches, aurora hues refracting, ethereal, cinematic, volumetric light, ultra-detailed.' },
          { scene_number: 2, description: 'A floating antique compass radiates gentle light.', image_prompt: 'Antique brass compass levitating, emitting soft golden rays among drifting motes, mystical focus, shallow depth of field, dreamy rendering.' },
          { scene_number: 3, description: 'Corridor stretching into surreal vanishing geometry.', image_prompt: 'Infinite crystalline corridor, recursive geometry, spectral light gradients, surreal perspective, octane render, atmospheric haze.' }
        ]
      };
      const payload = {
        blueprint: mockBlueprint,
        imageUrls: mockBlueprint.scenes.map(s => `https://placehold.co/800x450?text=Mock+Scene+${s.scene_number}`),
        timings: { totalMs: Date.now() - t0, promptMs: 0, imageMs: 0, retries: 0, mode: 'MOCK' }
      };
      cache.set(key, { ts: Date.now(), data: payload });
      return res.status(200).json(payload);
    }

    // Live path
    const genAI = new GoogleGenerativeAI(googleApiKey);
    const textModel = genAI.getGenerativeModel({ model: TEXT_MODEL });
    let blueprint, raw, retries = 0;
    const tPromptStart = Date.now();
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      raw = await callLLM(textModel, transcript);
      try {
        blueprint = extractJson(raw);
        blueprint = validateBlueprint(blueprint);
        break;
      } catch (e) {
        if (attempt === MAX_RETRIES) throw e;
        retries++;
      }
    }
    const promptMs = Date.now() - tPromptStart;

    let imageMs = 0; let imageUrls = [];
    // Images
    if (skipImages) {
      imageUrls = blueprint.scenes.map(s => `https://placehold.co/800x450?text=Scene+${s.scene_number}`);
    } else {
      const tImagesStart = Date.now();
      imageUrls = await generateImages(genAI, blueprint.scenes);
      imageMs = Date.now() - tImagesStart;
    }
    
    const payload = { blueprint, imageUrls, timings: { totalMs: Date.now() - t0, promptMs, imageMs, retries, mode: 'LIVE' } };
    cache.set(key, { ts: Date.now(), data: payload });
    return res.status(200).json(payload);
  } catch (err) {
    console.error('Error in weave function', err);
    return res.status(500).json({ error: err.message || 'Internal error' });
  }
}
