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
    return handleRest(tools, 'list_coins', { limit: Number(q.limit || 20), offset: Number(q.offset || 0), sort: q.sort || 'new' });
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
    try { const [status, body] = await route(req.method, req.url, () => readBody(req)); send(res, status, body); }
    catch (e) { send(res, 400, { error: e.message }); }
  }).listen(PORT, () => console.log(`HALFSEC agent API on http://localhost:${PORT}`));
}
