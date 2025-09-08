import ElevenLabs from 'elevenlabs-node';
import fs from 'fs';
import dotenv from 'dotenv';
if (fs.existsSync('.env.local')) dotenv.config({ path: '.env.local' });
else if (fs.existsSync('.env')) dotenv.config({ path: '.env' });

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.error('Missing ELEVENLABS_API_KEY');
  process.exit(1);
}

const eleven = new ElevenLabs({ apiKey });
const voices = await eleven.getVoices();
if (!voices || !voices.voices) {
  console.error('No voices returned');
  process.exit(1);
}
console.log('Voices (id | name):');
voices.voices.forEach(v => {
  console.log(`${v.voice_id} | ${v.name}`);
});
