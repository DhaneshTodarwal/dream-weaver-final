// Quick CLI tester for /api/weave (requires vercel dev running)
// Usage: node dev-transcript.mjs "your dream text here"
import fetch from 'node-fetch';

const transcript = process.argv.slice(2).join(' ') || 'I drift through a cathedral of bioluminescent coral while mechanical fireflies repair stained glass constellations.';

console.log('[*] Sending transcript:', transcript);
const res = await fetch('http://localhost:3000/api/weave', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ transcript })
});
if (!res.ok) {
  console.error('Error status', res.status);
  console.error(await res.text());
  process.exit(1);
}
const json = await res.json();
console.log('\n[Blueprint Title]', json.blueprint?.title);
console.log('[Scenes]', json.blueprint?.scenes?.length);
console.log('[First Scene Prompt]', json.blueprint?.scenes?.[0]?.image_prompt?.slice(0,140)+'...');
console.log('[Image URLs]', json.imageUrls);
console.log('[Audio URL length]', json.audioUrl?.length);