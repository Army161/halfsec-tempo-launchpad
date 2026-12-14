#!/usr/bin/env node
// HALFSEC agent API over HTTP (self-host or local). Same toolset as the stdio MCP server.
//   POST /mcp                 remote MCP (JSON-RPC 2.0, stateless, JSON responses)
//   GET  /api/v1              list endpoints
//   POST /api/v1/<endpoint>   REST: list_coins, coin, quote, build_trade, build_launch, balances
//   GET  /api/v1/coins        shortcut for list_coins (?limit=&offset=&sort=)
//   PORT=8787 HALFSEC_RPC=... HALFSEC_LAUNCHPAD=0x... node agent/http-server.mjs
import http from 'node:http';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTools, handleMcp, handleRest, DEFAULTS } from './tools.mjs';

const tools = createTools(DEFAULTS);
const PORT = Number(process.env.PORT || 8787);
const MAX_BODY = 64 * 1024;
// Audit M-5: limits that hold on any host, including a Vercel function.
export const MAX_BATCH = 10; // JSON-RPC messages per request
export const RATE_LIMIT = 60; // requests per minute per client, per server instance
const hits = new Map();

/** Fixed one-minute window per client. Best effort per instance; add a Vercel WAF rule for a hard limit. */
export function rateLimited(clientId, now = Date.now()) {
  const key = clientId || 'unknown';
  const w = hits.get(key);
  if (!w || now - w.start >= 60_000) { hits.set(key, { start: now, n: 1 }); if (hits.size > 10_000) hits.clear(); return false; }
  w.n += 1;
  return w.n > RATE_LIMIT;
}

/** Audit M-5: browsers send Origin; only our own site may call the MCP endpoint from a page. Agents send none. */
export function originAllowed(origin, host) {
  if (!origin) return true;
  try {
    const o = new URL(origin);
    if (o.host === host) return true;
    if (o.hostname === 'localhost' || o.hostname === '127.0.0.1') return true;
    return (process.env.HALFSEC_ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean).includes(o.origin);
  } catch { return false; }
}

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, mcp-protocol-version', 'access-control-allow-methods': 'GET, POST, OPTIONS' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve, reject) => {
  let size = 0; const chunks = [];
  req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}); } catch { reject(new Error('Invalid JSON')); } });
  req.on('error', reject);
});

export async function route(method, url, bodyPromise) {
  const u = new URL(url, 'http://local');
  if (method === 'OPTIONS') return [204, undefined];
  if (u.pathname === '/mcp' || u.pathname === '/api/mcp') {
    if (method !== 'POST') return [405, { error: 'POST JSON-RPC to this endpoint' }];
    const body = await bodyPromise();
    if (Array.isArray(body)) {
      if (body.length > MAX_BATCH) return [413, { error: `At most ${MAX_BATCH} messages per batch` }];
      const out = (await Promise.all(body.map((m) => handleMcp(tools, m)))).filter(Boolean);
      return out.length ? [200, out] : [202, undefined];
    }
    const out = await handleMcp(tools, body);
    return out ? [200, out] : [202, undefined];
  }
  if (u.pathname === '/api/v1' || u.pathname === '/api/v1/') {
    return [200, { name: 'HALFSEC agent API', payment: 'All fees and buys are paid in Tempo stablecoins (pathUSD).', endpoints: tools.map((t) => ({ path: '/api/v1/' + t.name.replace('halfsec_', ''), method: 'POST', description: t.description, body: t.inputSchema })) }];
  }
  if (u.pathname === '/api/v1/coins' && method === 'GET') {
    const q = Object.fromEntries(u.searchParams);
    return handleRest(tools, 'list_coins', { limit: Math.min(25, Number(q.limit || 20)), offset: Number(q.offset || 0), sort: q.sort || 'new' });
  }
  const m = u.pathname.match(/^\/api\/v1\/([a-z_]+)$/);
  if (m) {
    if (method !== 'POST') return [405, { error: 'POST a JSON body' }];
    return handleRest(tools, m[1], await bodyPromise());
  }
  return [404, { error: 'Not found' }];
}

const isMain = process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
if (isMain) {
  http.createServer(async (req, res) => {
    if (rateLimited(req.socket.remoteAddress)) return send(res, 429, { error: 'Too many requests: at most 60 a minute' });
    if (req.url.startsWith('/mcp') && !originAllowed(req.headers.origin, req.headers.host)) return send(res, 403, { error: 'Origin not allowed' });
    try { const [status, body] = await route(req.method, req.url, () => readBody(req)); send(res, status, body); }
    catch (e) { send(res, 400, { error: e.message }); }
  }).listen(PORT, () => console.log(`HALFSEC agent API on http://localhost:${PORT}`));
}
