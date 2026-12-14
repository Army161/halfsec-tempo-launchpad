// Coin image tools for the Launch page: upload a picture, or make one with ChatGPT or Grok.
// Live site: images go to /api/logo, which stores them and returns an https link for the coin.
// Preview market: nothing leaves the browser. Uploads stay as local images, and the AI button
// draws clearly labelled sample art, because the preview has no server to call ChatGPT or Grok.

const SIZE = 512;
const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export const AI_MODELS = [
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'grok', label: 'Grok' },
];

/** Crop to a square, resize to 512px and re-encode, which also drops photo metadata. */
export async function squareImage(file) {
  if (!file) throw new Error('Pick an image first');
  if (!TYPES.includes(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF image');
  if (file.size > MAX_INPUT_BYTES) throw new Error('That image is over 8 MB. Pick a smaller one');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const side = Math.min(bitmap.width, bitmap.height);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close?.();
  const webp = canvas.toDataURL('image/webp', 0.9);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

async function post(body) {
  const r = await fetch('/api/logo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({}));
  if (!r.ok || !out.url) throw new Error(out.error || `Image service error (${r.status})`);
  return out.url;
}

/** Live site: store an uploaded image and get its https link. */
export const uploadLogo = (image) => post({ action: 'upload', image });

/** Live site: make an image with ChatGPT or Grok and get its https link. */
export const generateLogo = (model, prompt) => post({ action: 'generate', model, prompt });

/** Preview only: sample art drawn from the prompt, so the flow can be tried without a server. */
export function sampleArt(prompt, symbol = '') {
  let h = 2166136261;
  for (const ch of prompt + symbol) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const hue = Math.floor(rnd() * 360);
  const g = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  g.addColorStop(0, `hsl(${hue} 90% 60%)`);
  g.addColorStop(1, `hsl(${(hue + 70) % 360} 85% 35%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = `hsla(${(hue + rnd() * 120) % 360} 95% ${50 + rnd() * 30}% / ${0.25 + rnd() * 0.4})`;
    ctx.beginPath();
    ctx.arc(rnd() * SIZE, rnd() * SIZE, 30 + rnd() * 140, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(7,8,10,.82)';
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 120px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((symbol || prompt || '?').slice(0, 2).toUpperCase(), SIZE / 2, SIZE / 2 + 6);
  return canvas.toDataURL('image/png');
}
