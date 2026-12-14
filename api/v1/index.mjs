// Vercel function: REST agent API, /api/v1/<endpoint>. Set HALFSEC_RPC and HALFSEC_LAUNCHPAD in the project env.
import { route } from '../../agent/http-server.mjs';

export default async function handler(req, res) {
  try {
    const [status, body] = await route(req.method, req.url, async () => req.body ?? {});
    res.status(status).setHeader('access-control-allow-origin', '*');
    return body === undefined ? res.end() : res.json(body);
  } catch (e) { return res.status(400).json({ error: e.message }); }
}
