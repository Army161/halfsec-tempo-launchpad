// Checks the app's live chain source (app/js/chain.js) reads launches and trades from a chain.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = { ethers: require('../app/vendor/ethers-6.13.4.umd.min.js').ethers };
globalThis.location = { search: '' };
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
const { ACTIVE } = await import('../app/js/config.js');
Object.assign(ACTIVE, { rpc: process.env.HALFSEC_RPC, chainId: 31337, launchpad: process.env.HALFSEC_LAUNCHPAD, pathUsd: process.env.HALFSEC_PATH_USD, deployBlock: 0 });
const { store } = await import('../app/js/store.js');
const { createChainSource } = await import('../app/js/chain.js');
const src = createChainSource(store);
await src.start();
const coins = store.tokens();
// test-agent launches $ADOG; test-http may add $RAGT, so find the coin by its ticker.
const c = coins.find((x) => x.symbol === 'ADOG');
assert.ok(c, 'the ADOG launch from test-agent was read');
const trades = store.trades(c.address);
assert.equal(trades.length, 4, 'dev buy, buy, sell, buy');
assert.deepEqual(trades.map((t) => t.isBuy), [true, true, false, true]);
const q = await src.quoteBuy(c.address, 10_000_000n);
assert.ok(q.tokensOut > 0n);
console.log(`ok - live source: ${coins.length} coin, ${trades.length} trades, holders ${store.holdersOf(c.address).size}, block ${store.block.number}`);
process.exit(0);
