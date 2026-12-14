// Checks for the Pulse board's categories, filters, sorting, watchlist and presets (no browser needed).
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const { prefs, categoryOf, metrics, passes, sorter, toggleWatch, isWatched, savePreset, applyPreset, resetFilters, activeFilterCount } = await import('../app/js/board.js');

assert.equal(categoryOf({ name: 'Half Second Hound', symbol: 'HSH' }), 'animals');
assert.equal(categoryOf({ name: 'Agent Smith', symbol: 'AGNT' }), 'ai');
assert.equal(categoryOf({ name: 'Zorblax', symbol: 'ZRB' }), 'other');

const U = 1_000_000n;
const coin = (addr, sold, extra = {}) => ({ address: addr, name: 'Turbo Dog', symbol: 'TDOG', creator: '0xdev', createdAt: 1000, lastTradeAt: 1100, volume: 500n * U, curve: { virtualUsd: 4000n * U, virtualTokens: 1_073_000_000n * U, tokensSold: sold }, ...extra });
const holders = new Map([['0xdev', 150_000_000n * U], ['0xa', 10_000_000n * U]]);
const store = { holdersOf: () => holders, trades: () => [1, 2, 3], change: () => 4.2 };
const m = metrics(coin('0x1', 400_000_000n * U), store, 1000 + 600);
assert.equal(Math.round(m.progress), 50);
assert.equal(Math.round(m.devPct), 15);
assert.equal(m.holders, 2); assert.equal(m.trades, 3); assert.equal(Math.round(m.ageMin), 10);

assert.equal(passes(m), true);
prefs.ranges.devMax = '10';
assert.equal(passes(m), false, 'dev holds 15%, above the 10% limit');
assert.equal(activeFilterCount(), 1);
prefs.ranges.devMax = ''; prefs.toggles.hasSocials = true;
assert.equal(passes(m), false, 'no socials');
assert.equal(passes(metrics(coin('0x2', 0n, { twitter: 'https://x.com/t' }), store)), true);
resetFilters();
assert.equal(activeFilterCount(), 0);

const rows = [{ c: { createdAt: 1 }, m: { mcap: 5 } }, { c: { createdAt: 2 }, m: { mcap: 9 } }];
assert.equal([...rows].sort(sorter('mcap'))[0].m.mcap, 9);
assert.equal(sorter('smart'), null);

assert.equal(toggleWatch('0xABC'), true); assert.equal(isWatched('0xabc'), true); assert.equal(toggleWatch('0xabc'), false);
prefs.ranges.mcapMin = '5000'; savePreset('Big caps'); resetFilters();
assert.equal(applyPreset('Big caps'), true); assert.equal(prefs.ranges.mcapMin, '5000');
assert.ok(mem.get('halfsec.board.v1').includes('Big caps'), 'saved in this browser');
console.log('ok - board: categories, advanced filters, sorting, watchlist and presets');
