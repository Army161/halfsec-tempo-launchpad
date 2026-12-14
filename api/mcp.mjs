// Vercel function: remote MCP endpoint (POST JSON-RPC). Set HALFSEC_RPC and HALFSEC_LAUNCHPAD in the project env.
import { route, rateLimited, originAllowed } from '../agent/http-server.mjs';

const clientIp = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();

export default async function handler(req, res) {
  // Audit M-5: per-client rate limit (add a Vercel WAF rule on /api/* for a hard, shared limit).
  if (rateLimited(clientIp(req))) return res.status(429).json({ error: 'Too many requests: at most 60 a minute' });
  if (!originAllowed(req.headers.origin, req.headers.host)) return res.status(403).json({ error: 'Origin not allowed' });
  try {
    const [status, body] = await route(req.method, '/mcp', async () => req.body ?? {});
    res.status(status);
    return body === undefined ? res.end() : res.json(body);
  } catch (e) { return res.status(400).json({ error: e.message }); }
}
