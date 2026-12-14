#!/usr/bin/env node
// HALFSEC MCP server over stdio. See tools.mjs for the toolset.
//
//   HALFSEC_RPC=https://rpc.moderato.tempo.xyz HALFSEC_LAUNCHPAD=0x... node agent/mcp-server.mjs
//
// Claude Desktop / Claude Code config:
//   { "mcpServers": { "halfsec": { "command": "node", "args": ["agent/mcp-server.mjs"],
//       "env": { "HALFSEC_RPC": "https://rpc.moderato.tempo.xyz", "HALFSEC_LAUNCHPAD": "0x..." } } } }
import readline from 'node:readline';
import { createTools, handleMcp, DEFAULTS } from './tools.mjs';

const tools = createTools(DEFAULTS);
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); return; }
  const res = await handleMcp(tools, req);
  if (res) process.stdout.write(JSON.stringify(res) + '\n');
});
