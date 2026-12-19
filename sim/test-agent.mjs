// End-to-end check of the agent (MCP) server on a local anvil chain with Tempo stand-ins.
// Usage: HALFSEC_RPC=http://127.0.0.1:8545 HALFSEC_LAUNCHPAD=0x.. HALFSEC_PATH_USD=0x.. node sim/test-agent.mjs
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { ethers } = require('../app/vendor/ethers-6.13.4.umd.min.js');

const srv = spawn('node', ['agent/mcp-server.mjs'], { env: process.env, stdio: ['pipe', 'pipe', 'inherit'] });
let buf = ''; const waiting = new Map(); let nextId = 1;
srv.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); waiting.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((res) => { const id = nextId++; waiting.set(id, res); srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
const call = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); if (r.result.isError) throw new Error(r.result.content[0].text); return JSON.parse(r.result.content[0].text); };

const provider = new ethers.JsonRpcProvider(process.env.HALFSEC_RPC);
const me = await provider.getSigner(0);
const from = await me.getAddress();
const sendAll = async (txs) => { for (const t of txs) await (await me.sendTransaction({ to: t.to, data: t.data })).wait(); };

const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
assert.equal(init.result.serverInfo.name, 'halfsec');
const tools = (await rpc('tools/list', {})).result.tools.map((t) => t.name);
assert.deepEqual(tools.sort(), ['halfsec_balances', 'halfsec_build_launch', 'halfsec_build_rewards', 'halfsec_build_trade', 'halfsec_coin', 'halfsec_fees', 'halfsec_list_coins', 'halfsec_quote']);
const agentAddr = await (await provider.getSigner(1)).getAddress();
const kolAddr = await (await provider.getSigner(2)).getAddress();
console.log('ok - initialize and', tools.length, 'tools');

const launch = await call('halfsec_build_launch', { name: 'Agent Dog', symbol: 'adog', description: 'launched by an agent', devBuyUsd: 25, from });
assert.equal(launch.transactions.length, 2); // approve + launch
await sendAll(launch.transactions);
const list = await call('halfsec_list_coins', { limit: 5 });
assert.equal(list.total, 1);
const coin = list.coins[0];
assert.equal(coin.untrusted.symbol, 'ADOG');
assert.equal(coin.symbol, undefined, 'launcher-typed text only appears under untrusted');
assert.equal(launch.checks.launchpad.toLowerCase(), process.env.HALFSEC_LAUNCHPAD.toLowerCase());
assert.ok(coin.progressPct > 0, 'dev buy moved the curve');
console.log('ok - agent launched $ADOG, market cap $' + coin.marketCapUsd.toFixed(0));

const q = await call('halfsec_quote', { address: coin.address, side: 'buy', amount: 100 });
assert.ok(q.coinsOut > 0 && Math.abs(q.feeUsd - 2) < 0.01);
const buy = await call('halfsec_build_trade', { address: coin.address, side: 'buy', amount: 100, from, agent: agentAddr, referrer: kolAddr });
assert.ok(buy.transactions.length >= 1);
for (const tx of buy.transactions) assert.ok([buy.checks.launchpad, buy.checks.pathUsd, coin.address].map((x) => x.toLowerCase()).includes(tx.to.toLowerCase()), 'every tx goes to the launchpad or the coin');
await sendAll(buy.transactions);
const bal = await call('halfsec_balances', { owner: from, coin: coin.address });
assert.ok(bal.coin > q.coinsOut * 0.99, 'received the quoted coins');
console.log('ok - agent bought', bal.coin.toFixed(0), 'coins');

const sell = await call('halfsec_build_trade', { address: coin.address, side: 'sell', amount: Math.floor(bal.coin / 2), from });
assert.equal(sell.transactions.length, 2); // approve coin + sell
await sendAll(sell.transactions);
const bal2 = await call('halfsec_balances', { owner: from, coin: coin.address });
assert.ok(bal2.coin < bal.coin && bal2.pathUsd > bal.pathUsd);
console.log('ok - agent sold half; pathUSD now', bal2.pathUsd.toFixed(2));

// fee shares: the agent got 5% and the KOL 10% of the 2 USD fee on the 100 USD buy
const fees = await call('halfsec_fees', { owner: agentAddr });
assert.deepEqual(fees.sharesPctOfFee, { platform: 17.5, creator: 31, traderCashback: 12.5, holders: 19, kol: 12.5, agent: 7.5 });
assert.ok(Math.abs(fees.claimableUsd - 0.15) < 0.001, 'agent earned 7.5% of the fee');
assert.ok(Math.abs((await call('halfsec_fees', { owner: kolAddr })).claimableUsd - 0.25) < 0.001, 'KOL earned 12.5% of the fee');
console.log('ok - fee split: agent', fees.claimableUsd, 'USD, KOL 0.25 USD');

// holders: stake, someone trades, rewards accrue, harvest and claim
const stakeAmt = Math.floor(bal2.coin);
await sendAll((await call('halfsec_build_rewards', { action: 'stake', coin: coin.address, amount: stakeAmt, from })).transactions);
await sendAll((await call('halfsec_build_trade', { address: coin.address, side: 'buy', amount: 200, from })).transactions);
const mine = await call('halfsec_fees', { owner: from, coin: coin.address });
assert.equal(mine.staked, stakeAmt);
assert.ok(Math.abs(mine.pendingHolderRewardsUsd - 0.76) < 0.001, 'sole staker earned the 19% holder share of a 4 USD fee');
await sendAll((await call('halfsec_build_rewards', { action: 'harvest', coin: coin.address, from })).transactions);
const before = (await call('halfsec_balances', { owner: from })).pathUsd;
const owed = (await call('halfsec_fees', { owner: from })).claimableUsd;
await sendAll((await call('halfsec_build_rewards', { action: 'claim', from })).transactions);
const after = (await call('halfsec_balances', { owner: from })).pathUsd;
assert.ok(Math.abs(after - before - owed) < 0.000002, 'claimed every fee owed');
await sendAll((await call('halfsec_build_rewards', { action: 'unstake', coin: coin.address, amount: stakeAmt, from })).transactions);
console.log('ok - staked, earned', mine.pendingHolderRewardsUsd, 'USD as a holder, claimed', owed.toFixed(2), 'USD, unstaked');

await assert.rejects(call('halfsec_build_launch', { name: 'x', symbol: 'bad ticker!' }), /Ticker/);
console.log('ok - bad input rejected');
srv.kill(); process.exit(0);
