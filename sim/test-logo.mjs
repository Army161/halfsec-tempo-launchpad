// Checks for the coin image service (upload + ChatGPT/Grok), with storage and network swapped for stubs.
import assert from 'node:assert/strict';
import { handleLogo, decodeImage, GEN_LIMIT } from '../agent/logo.mjs';

// a real 1x1 PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const stored = [];
const put = async (path, bytes, opts) => { stored.push({ path, bytes, opts }); return { url: `https://store.public.blob.vercel-storage.com/${path}` }; };

assert.equal(decodeImage(`data:image/png;base64,${PNG}`).type, 'image/png');
assert.throws(() => decodeImage('data:image/png;base64,' + Buffer.from('not an image').toString('base64')), /not a supported image/);
assert.throws(() => decodeImage('data:image/svg+xml;base64,PHN2Zz4='), /PNG, JPG/);

let [s, b] = await handleLogo({ action: 'upload', image: `data:image/png;base64,${PNG}` }, 'ip1', { put });
assert.equal(s, 200); assert.match(b.url, /^https:\/\//); assert.equal(stored[0].opts.access, 'public');
console.log('ok - upload: real image stored, fake image and SVG refused');

process.env.OPENAI_API_KEY = 'test-openai'; process.env.XAI_API_KEY = 'test-xai';
const calls = [];
const fetchStub = async (url, init) => { calls.push({ url, body: JSON.parse(init.body), auth: init.headers.authorization }); return { ok: true, json: async () => ({ data: [{ b64_json: PNG }] }) }; };
[s, b] = await handleLogo({ action: 'generate', model: 'chatgpt', prompt: 'a dog in a helmet' }, 'ip2', { put, fetch: fetchStub });
assert.equal(s, 200); assert.equal(calls[0].url, 'https://api.openai.com/v1/images/generations'); assert.equal(calls[0].auth, 'Bearer test-openai');
assert.match(calls[0].body.prompt, /a dog in a helmet$/);
[s, b] = await handleLogo({ action: 'generate', model: 'grok', prompt: 'a cat on the moon' }, 'ip2', { put, fetch: fetchStub });
assert.equal(s, 200); assert.equal(calls[1].url, 'https://api.x.ai/v1/images/generations'); assert.equal(calls[1].body.response_format, 'b64_json');
console.log('ok - generate: ChatGPT and Grok called with the right endpoint, key and prompt, image stored');

[s, b] = await handleLogo({ action: 'generate', model: 'midjourney', prompt: 'x y z' }, 'ip3', { put, fetch: fetchStub });
assert.equal(s, 400);
for (let i = 0; i < GEN_LIMIT; i++) [s] = await handleLogo({ action: 'generate', model: 'grok', prompt: 'limit test' }, 'ip4', { put, fetch: fetchStub });
assert.equal(s, 200);
[s, b] = await handleLogo({ action: 'generate', model: 'grok', prompt: 'limit test' }, 'ip4', { put, fetch: fetchStub });
assert.equal(s, 429);
delete process.env.XAI_API_KEY;
[s, b] = await handleLogo({ action: 'generate', model: 'grok', prompt: 'no key' }, 'ip5', { put, fetch: fetchStub });
assert.equal(s, 400); assert.match(b.error, /XAI_API_KEY/);
console.log(`ok - limits: unknown model refused, ${GEN_LIMIT} AI images per 10 minutes, clear message when a key is missing`);
