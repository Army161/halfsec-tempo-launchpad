// Vercel function: REST agent API, /api/v1/<endpoint>. Set HALFSEC_RPC and HALFSEC_LAUNCHPAD in the project env.
import { route, rateLimited, originAllowed } from '../../agent/http-server.mjs';

const clientIp = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();

export default async function handler(req, res) {
  // Audit M-5: per-client rate limit (add a Vercel WAF rule on /api/* for a hard, shared limit).
  if (rateLimited(clientIp(req))) return res.status(429).json({ error: 'Too many requests: at most 60 a minute' });
  try {
    const [status, body] = await route(req.method, req.url, async () => req.body ?? {});
    res.status(status).setHeader('access-control-allow-origin', '*');
    return body === undefined ? res.end() : res.json(body);
  } catch (e) { return res.status(400).json({ error: e.message }); }
}
