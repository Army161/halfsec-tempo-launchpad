// End-to-end check of the HTTP agent API (REST + remote MCP) on a local chain.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { ethers } = require('../app/vendor/ethers-6.13.4.umd.min.js');
const BASE = process.env.HALFSEC_API || 'http://127.0.0.1:8787';
const post = async (p, body) => { const r = await fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return [r.status, r.status === 202 ? null : await r.json()]; };
const provider = new ethers.JsonRpcProvider(process.env.HALFSEC_RPC);
const me = await provider.getSigner(1); // a second account: proves an agent with its own wallet pays in pathUSD
const from = await me.getAddress();
const sendAll = async (txs) => { for (const t of txs) await (await me.sendTransaction({ to: t.to, data: t.data })).wait(); };

const idx = await (await fetch(BASE + '/api/v1')).json();
assert.equal(idx.endpoints.length, 8);
console.log('ok - REST index lists', idx.endpoints.length, 'endpoints;', idx.payment);

// fund the agent wallet with stand-in pathUSD from account 0
const usd = new ethers.Contract(process.env.HALFSEC_PATH_USD, ['function transfer(address,uint256) returns (bool)'], await provider.getSigner(0));
await (await usd.transfer(from, 500_000_000n)).wait();

const [s1, launch] = await post('/api/v1/build_launch', { name: 'Rest Agent', symbol: 'RAGT', devBuyUsd: 10, from });
assert.equal(s1, 200); assert.equal(launch.feeToken, 'pathUSD');
await sendAll(launch.transactions);
const coins = await (await fetch(BASE + '/api/v1/coins?limit=10')).json();
const coin = coins.coins.find((c) => c.untrusted.symbol === 'RAGT');
assert.ok(coin && coin.progressPct > 0);
console.log('ok - REST: agent launched $RAGT and paid the fee + first buy in pathUSD');

const [, init] = await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
assert.equal(init.result.serverInfo.name, 'halfsec');
const [s202] = await post('/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' });
assert.equal(s202, 202);
const [, call] = await post('/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'halfsec_build_trade', arguments: { address: coin.address, side: 'buy', amount: 25, from } } });
const trade = JSON.parse(call.result.content[0].text);
await sendAll(trade.transactions);
const [, bal] = await post('/api/v1/balances', { owner: from, coin: coin.address });
assert.ok(bal.coin > 0 && bal.pathUsd < 500);
console.log(`ok - remote MCP: agent bought; wallet now ${bal.pathUsd.toFixed(2)} pathUSD and ${bal.coin.toFixed(0)} coins`);

const [s404] = await post('/api/v1/nope', {});
assert.equal(s404, 404);
const [s400, e] = await post('/api/v1/build_launch', { name: 'x', symbol: '!!' });
assert.equal(s400, 400); assert.match(e.error, /Ticker/);
console.log('ok - errors: 404 unknown endpoint, 400 bad input');

const [s413] = await post('/mcp', Array.from({ length: 11 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'ping' })));
assert.equal(s413, 413);
const [sBatch, batch] = await post('/mcp', Array.from({ length: 10 }, (_, i) => ({ jsonrpc: '2.0', id: i, method: 'ping' })));
assert.equal(sBatch, 200); assert.equal(batch.length, 10);
const bad = await fetch(BASE + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) });
assert.equal(bad.status, 403);
console.log('ok - limits: batch of 11 refused, batch of 10 served, foreign browser origin refused');
