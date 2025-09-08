// Fast test: request only blueprint (skip audio/images heavy generation)
const transcript = process.argv.slice(2).join(' ') || 'I was floating over a canyon of mirrors while paper cranes formed constellations.';

const body = { transcript, skipAudio: true, skipImages: true };

const res = await fetch('http://localhost:5173/api/weave', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});
if (!res.ok) {
  console.error('Status', res.status);
  console.error(await res.text());
  process.exit(1);
}
const json = await res.json();
console.log('Title:', json.blueprint?.title);
console.log('Scenes:', json.blueprint?.scenes?.length);
console.log('Timings:', json.timings);
console.log('Image URLs (placeholders expected):', json.imageUrls);
console.log('Audio URL length (should be tiny placeholder):', json.audioUrl?.length);