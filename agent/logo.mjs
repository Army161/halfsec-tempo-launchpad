// Coin images for the Launch page: store an upload, or make one with ChatGPT (OpenAI) or Grok (xAI).
// Every image ends up in Vercel Blob as a public https link, which is what the coin stores on-chain.
//
// Environment (set in the Vercel project; never in the repo):
//   BLOB_READ_WRITE_TOKEN   added automatically when a Vercel Blob store is connected to the project
//   OPENAI_API_KEY          for ChatGPT images      OPENAI_IMAGE_MODEL  default gpt-image-2
//   XAI_API_KEY             for Grok images         XAI_IMAGE_MODEL     default grok-imagine-image-2.0
//
// Each AI image costs money on the key owner's account, so generation has its own, tighter rate limit.

const MAX_UPLOAD = 1024 * 1024; // the app sends 512px squares, far below this
const MAX_AI = 8 * 1024 * 1024; // AI images arrive at full size
const PROMPT_MAX = 300;
const STYLE = 'Square memecoin logo, one bold subject centered, simple background, no text or letters. Subject: ';
export const GEN_LIMIT = 5; // AI images per client per 10 minutes, per server instance
const GEN_WINDOW_MS = 10 * 60 * 1000;
const gens = new Map();

/** Fixed window per client for AI images. Best effort per instance; pair with a Vercel WAF rule. */
export function genLimited(clientId, now = Date.now()) {
  const key = clientId || 'unknown';
  const w = gens.get(key);
  if (!w || now - w.start >= GEN_WINDOW_MS) { gens.set(key, { start: now, n: 1 }); if (gens.size > 10_000) gens.clear(); return false; }
  w.n += 1;
  return w.n > GEN_LIMIT;
}

/** Decode a data URL and check the bytes really are an image. Returns { bytes, type, ext }. */
export function decodeImage(dataUrl, maxBytes = MAX_UPLOAD) {
  const m = /^data:(image\/(png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Send a PNG, JPG, WebP or GIF image');
  const bytes = Buffer.from(m[3], 'base64');
  if (bytes.length === 0 || bytes.length > maxBytes) throw new Error(`Image must be under ${Math.round(maxBytes / 1048576)} MB`);
  const kind = sniff(bytes);
  if (!kind) throw new Error('That file is not a supported image');
  return kind;
}

function sniff(b) {
  const at = (i, s) => b.subarray(i, i + s.length).equals(Buffer.from(s, 'latin1'));
  if (b[0] === 0x89 && at(1, 'PNG')) return { bytes: b, type: 'image/png', ext: 'png' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { bytes: b, type: 'image/jpeg', ext: 'jpg' };
  if (at(0, 'RIFF') && at(8, 'WEBP')) return { bytes: b, type: 'image/webp', ext: 'webp' };
  if (at(0, 'GIF8')) return { bytes: b, type: 'image/gif', ext: 'gif' };
  return null;
}

async function store({ bytes, type, ext }, deps) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !deps.put) throw new Error('Image storage is not set up yet: connect a Vercel Blob store to the project');
  const put = deps.put || (await import('@vercel/blob')).put;
  const blob = await put(`coins/logo.${ext}`, bytes, { access: 'public', addRandomSuffix: true, contentType: type });
  return blob.url;
}

async function callJson(fetchFn, url, key, body) {
  const r = await fetchFn(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Image maker refused: ${out?.error?.message || r.status}`);
  const b64 = out?.data?.[0]?.b64_json;
  if (!b64) throw new Error('Image maker returned no image');
  return decodeImage(`data:${sniffType(b64)};base64,${b64}`, MAX_AI);
}

const sniffType = (b64) => sniff(Buffer.from(b64.slice(0, 64), 'base64'))?.type || 'image/png';

const MAKERS = {
  chatgpt: (prompt, fetchFn) => {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error('ChatGPT images are not set up yet: add OPENAI_API_KEY to the project');
    return callJson(fetchFn, 'https://api.openai.com/v1/images/generations', key, {
      model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2', prompt, n: 1, size: '1024x1024', quality: 'low', output_format: 'webp',
    });
  },
  grok: (prompt, fetchFn) => {
    const key = process.env.XAI_API_KEY;
    if (!key) throw new Error('Grok images are not set up yet: add XAI_API_KEY to the project');
    return callJson(fetchFn, 'https://api.x.ai/v1/images/generations', key, {
      model: process.env.XAI_IMAGE_MODEL || 'grok-imagine-image-2.0', prompt, n: 1, aspect_ratio: '1:1', response_format: 'b64_json',
    });
  },
};

/** Handle POST /api/logo. Returns [status, body]. deps lets tests swap storage and network. */
export async function handleLogo(body, clientId, deps = {}) {
  const fetchFn = deps.fetch || fetch;
  try {
    if (body?.action === 'upload') return [200, { url: await store(decodeImage(body.image), deps) }];
    if (body?.action === 'generate') {
      const maker = MAKERS[body.model];
      if (!maker) return [400, { error: 'Pick ChatGPT or Grok' }];
      const prompt = String(body.prompt || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, PROMPT_MAX);
      if (prompt.length < 3) return [400, { error: 'Describe the image first' }];
      if (genLimited(clientId)) return [429, { error: `At most ${GEN_LIMIT} AI images every 10 minutes. Try again shortly` }];
      return [200, { url: await store(await maker(STYLE + prompt, fetchFn), deps) }];
    }
    return [400, { error: 'action must be upload or generate' }];
  } catch (e) {
    return [400, { error: e.message }];
  }
}
