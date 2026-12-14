// Vercel function: coin images for the Launch page (upload, or make one with ChatGPT or Grok).
// Needs a Vercel Blob store connected to the project, plus OPENAI_API_KEY and/or XAI_API_KEY for AI images.
import { rateLimited, originAllowed } from '../agent/http-server.mjs';
import { handleLogo } from '../agent/logo.mjs';

const clientIp = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST a JSON body' });
  if (rateLimited(clientIp(req))) return res.status(429).json({ error: 'Too many requests: at most 60 a minute' });
  // Only the HALFSEC site itself may use this from a browser; each AI image costs money.
  if (!originAllowed(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Origin not allowed' });
  const [status, body] = await handleLogo(req.body ?? {}, clientIp(req));
  return res.status(status).json(body);
}
