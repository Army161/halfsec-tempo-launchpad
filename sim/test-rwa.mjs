// Checks for the real-asset and credit module, run in Node without a browser: npm test
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.matchMedia = () => ({ matches: false });

const m = await import('../app/js/rwa.js');
const { ASSETS, POOLS, validateOffering, buildOffering, simulateInvestment } = m;

// 1. Nothing in the app still talks about memecoins.
const files = ['app/index.html', 'app/llms.txt', ...readdirSync('app/js').filter((f) => f.endsWith('.js')).map((f) => `app/js/${f}`)];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  assert.ok(!/memecoin|meme coin|\bcoins?\b|bonding curve|graduat/i.test(text), `${f} still mentions memecoins`);
}
for (const x of [...ASSETS, ...POOLS]) assert.ok(!/\bcoins?\b|creator\u2019s fee/i.test(JSON.stringify(x)), `${x.name} mentions coins`);
console.log('ok - no memecoin text left in the app');

// 2. Launch validation.
const empty = validateOffering({ kind: 'invoice', docs: [] });
for (const k of ['name', 'symbol', 'issuer', 'wrapper', 'price', 'yield', 'term', 'cap', 'min', 'deadline', 'about', 'earn', 'risks', 'docs']) assert.ok(empty[k], `empty form should flag ${k}`);
const good = { kind: 'invoice', name: 'Riverside Invoices Q1', symbol: 'rvi', issuer: 'Riverside Supply LLC', wrapper: 'Delaware series LLC', price: '1.00', yield: '9.5', term: '60 days', cap: '250,000', min: '100', deadline: '30', about: 'Unpaid invoices owed to Riverside Supply by regional grocery chains.', earn: 'A discount on each invoice when it is paid.', risks: 'A grocer pays late\nThe biggest buyer owes 30%', docs: ['Offering memorandum'] };
assert.deepEqual(validateOffering(good), {});
assert.ok(validateOffering({ ...good, symbol: 'KFR' }).symbol, 'taken ticker is refused');
assert.ok(validateOffering({ ...good, min: '300000' }).min, 'minimum above the raise target is refused');
assert.ok(validateOffering({ ...good, deadline: '0' }).deadline, 'zero days is refused');
assert.ok(validateOffering({ ...good, risks: 'Only one risk' }).risks, 'one risk is not enough');
const poolDraft = { kind: 'pool', name: 'Riverside Restaurant Loans', issuer: '40 restaurants via Riverside Lending', wrapper: 'Lending pool agreement', yield: '11', termMonths: '6', cap: '500000', about: 'Equipment loans to forty restaurants, secured by the equipment itself.', risks: 'Restaurants close\nEquipment sells for less', docs: ['Audit, appraisal or loan tape'] };
assert.deepEqual(validateOffering(poolDraft), {}, 'a pool needs no ticker, price or minimum');
assert.ok(validateOffering({ ...poolDraft, termMonths: '7' }).termMonths, 'pool terms come from the list');
console.log('ok - launch validation');

// 3. Built listings have the shape the pages read.
const a = buildOffering(good, 1_800_000_000_000);
assert.equal(a.symbol, 'RVI'); assert.equal(a.price, 1); assert.equal(a.cap, 250000); assert.equal(a.raised, 0); assert.equal(a.holders, 0);
assert.equal(a.risks.length, 2); assert.ok(a.mine); assert.match(a.address, /^0x[0-9a-f]{40}$/);
const p = buildOffering(poolDraft, 1_800_000_000_000);
assert.ok(p.pool); assert.equal(p.termMonths, 6); assert.equal(p.schedule.length, 6); assert.ok(p.schedule.every((s) => s === 'due')); assert.equal(p.funded, 0);
console.log('ok - built listings');

// 4. Simulated activity never pushes a raise past its target, and stops when everything is funded.
for (let i = 0; i < 20000; i++) {
  const e = simulateInvestment();
  if (!e) break;
  assert.ok(e.amount > 0);
}
for (const x of ASSETS) assert.ok(x.raised <= x.cap + 1e-6, `${x.name} raised past its target`);
for (const x of POOLS) assert.ok(x.funded <= x.cap + 1e-6, `${x.name} funded past its size`);
assert.equal(simulateInvestment(), null, 'nothing left to fund');
console.log('ok - simulated activity respects every cap');
