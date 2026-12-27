// Checks for the HALFSEC app, run in Node without a browser: npm test
// (The end-to-end browser test against a local Tempo fork is tools/e2e/local-fork.py.)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.matchMedia = () => ({ matches: false });
globalThis.location = { search: '' };

const rwa = await import('../app/js/rwa.js');
const C = await import('../app/js/chain.js');
const ABI = await import('../app/js/abi.js');
const { SAMPLE_OFFERINGS, SAMPLE_POOLS } = await import('../app/js/samples.js');

const appFiles = ['app/index.html', 'app/llms.txt', ...readdirSync('app/js').filter((f) => f.endsWith('.js')).map((f) => `app/js/${f}`)];

// 1. Nothing in the app still talks about memecoins.
for (const f of appFiles) {
  const text = readFileSync(f, 'utf8');
  assert.ok(!/memecoin|meme coin|\bcoins?\b|bonding curve|graduat/i.test(text), `${f} still mentions memecoins`);
}
for (const x of [...SAMPLE_OFFERINGS, ...SAMPLE_POOLS]) assert.ok(!/\bcoins?\b/i.test(JSON.stringify(x)), `${x.name} mentions coins`);
console.log('ok - no memecoin text left in the app');

// 2. No invented figures: nothing in the app makes up numbers, and every sample says it is one.
for (const f of appFiles.filter((f) => f.endsWith('.js') && !f.endsWith('abi.js'))) {
  assert.ok(!/Math\.random/.test(readFileSync(f, 'utf8')), `${f} generates random figures`);
}
for (const x of [...SAMPLE_OFFERINGS, ...SAMPLE_POOLS]) {
  assert.ok(x.sample === true, `${x.name} is not marked as a sample`);
  assert.match(x.issuerName || x.managerName, /\(sample\)/, `${x.name} does not say it is a sample`);
}
console.log('ok - no random figures; samples are labelled');

// 3. Every contract call in chain.js exists in the ABI the app ships.
const chainSrc = readFileSync('app/js/chain.js', 'utf8');
const names = new Set(Object.values(ABI).flat().filter((e) => e.type === 'function').map((e) => e.name));
const called = [...chainSrc.matchAll(/functionName: '([A-Za-z0-9_]+)'/g)].map((m) => m[1]);
assert.ok(called.length > 40, 'chain.js calls the contracts');
for (const n of called) assert.ok(names.has(n), `${n} is not in app/js/abi.js`);
for (const n of [...new Set([...chainSrc.matchAll(/POOL_FIELDS = \[([^\]]+)\]/gs)].flatMap((m) => m[1].match(/'([A-Za-z]+)'/g).map((q) => q.slice(1, -1))))]) assert.ok(names.has(n), `pool field ${n} is not in the ABI`);
const errors = new Set(Object.values(ABI).flat().filter((e) => e.type === 'error').map((e) => e.name));
for (const e of ['NotEligible', 'ExceedsHardCap', 'BelowMinimumTicket', 'CancellationWindowClosed', 'ExceedsMaxDeposit', 'ScoreTooLow', 'SelfAttestationNotOpen']) assert.ok(errors.has(e), `error ${e} would not decode`);
console.log(`ok - ${new Set(called).size} contract functions and the custom errors match the ABI`);

// 4. Investment arithmetic matches the contract: tokens round down, cost rounds up, cost never exceeds the amount.
const o = { priceRaw: 1_000_000n };
assert.equal(C.tokensFor(o, 750), 750_000_000n);
assert.equal(C.costOf(o, 750_000_000n), 750_000_000n);
const odd = { priceRaw: 10_000_000n }; // $10 a token
for (const usd of [0.01, 1, 9.99, 10, 123.45, 99_999.99]) {
  const t = C.tokensFor(odd, usd);
  const cost = C.costOf(odd, t);
  assert.ok(cost <= C.toRaw(usd), `cost ${cost} exceeds ${usd}`);
  assert.ok(C.toRaw(usd) - cost < 10n, 'leftover is under one pathUSD base unit per token step');
}
assert.equal(C.costOf({ priceRaw: 3n }, 1n), 1n, 'a part of a base unit is charged as a whole one');
console.log('ok - investment arithmetic');

// 5. Launch validation and the parameters sent to the contracts.
const FP = '0x' + 'ab'.repeat(32);
const empty = rwa.validateOffering({ kind: 'invoice' }, null);
for (const k of ['name', 'symbol', 'price', 'cap', 'days', 'maturity', 'docsURI', 'docFile']) assert.ok(empty[k], `empty form should flag ${k}`);
const good = { kind: 'invoice', name: 'Riverside Invoices Q1', symbol: 'rivq1', price: '1.00', yield: '9.5', cap: '250,000', soft: '50,000', min: '100', days: '30', maturity: '2030-06-30', docsURI: 'https://example.com/memo.pdf' };
assert.deepEqual(rwa.validateOffering(good, FP), {});
assert.ok(rwa.validateOffering({ ...good, soft: '300000' }, FP).soft, 'a minimum above the target is refused');
assert.ok(rwa.validateOffering({ ...good, days: '181' }, FP).days, 'more than 180 days is refused (MAX_OFFERING_DURATION)');
assert.ok(rwa.validateOffering({ ...good, maturity: '2020-01-01' }, FP).maturity, 'maturity before the close is refused');
assert.ok(rwa.validateOffering({ ...good, docsURI: 'http://example.com' }, FP).docsURI, 'documents need https');
assert.ok(rwa.validateOffering({ ...good, symbol: 'THIS-IS-TOO-LONG' }, FP).symbol, 'tickers are at most 12 characters');
assert.deepEqual(rwa.validateOffering({ ...good, kind: 'estate', maturity: '' }, FP), {}, 'real estate may be open-ended');
const at = 1_800_000_000;
const p = rwa.buildParams({ ...good, accredited: true }, FP, at);
assert.equal(p.symbol, 'RIVQ1');
assert.equal(p.assetClass, 0);
assert.equal(p.tier, 2);
assert.equal(p.price, 1_000_000n);
assert.equal(p.maxTokens, 250_000_000_000n);
assert.equal(p.minTokens, 50_000_000_000n);
assert.equal(p.minTicket, 100_000_000n);
assert.equal(p.targetYieldBps, 950);
assert.equal(p.closesAt, BigInt(at + 30 * 86400 - 120));
assert.equal(p.maturity, BigInt(Date.parse('2030-06-30') / 1000));
assert.equal(p.opensAt, 0n);
assert.equal(p.docsHash, FP);
const fn = ABI.OFFERINGS.find((e) => e.name === 'createOffering').inputs[0].components.map((c) => c.name);
assert.deepEqual(Object.keys(p).sort(), [...fn].sort(), 'offering params carry exactly the OfferingParams fields');
const poolDraft = { kind: 'pool', name: 'Riverside Restaurant Loans', symbol: 'RRL', poolKind: '0', cap: '500000', score: '620', mgrFee: '10', lateFee: '2', grace: '5', defaultDays: '30', docsURI: 'https://example.com/pool.pdf' };
assert.deepEqual(rwa.validateOffering(poolDraft, FP), {});
assert.ok(rwa.validateOffering({ ...poolDraft, mgrFee: '25' }, FP).mgrFee, 'manager fee above 20% is refused (MAX_MANAGER_FEE_BPS)');
assert.ok(rwa.validateOffering({ ...poolDraft, defaultDays: '3' }, FP).defaultDays, 'default period shorter than the grace period is refused');
const pp = rwa.buildParams(poolDraft, FP, at);
assert.equal(pp.depositCap, 500_000_000_000n);
assert.equal(pp.managerFeeBps, 1000);
assert.equal(pp.lateFeeBps, 200);
assert.equal(pp.gracePeriod, 5 * 86400);
assert.equal(pp.defaultPeriod, 30 * 86400);
const pfn = ABI.FACTORY.find((e) => e.name === 'createPool').inputs[0].components.map((c) => c.name);
assert.deepEqual(Object.keys(pp).sort(), [...pfn].sort(), 'pool params carry exactly the PoolParams fields');
console.log('ok - launch validation and contract parameters');

// 6. Error messages: a contract revert becomes plain words.
const { BaseError, ContractFunctionRevertedError } = await import('../app/vendor/viem.js');
const rev = new ContractFunctionRevertedError({ abi: ABI.OFFERINGS, functionName: 'subscribe', data: '0x' });
rev.data = { errorName: 'BelowMinimumTicket', args: [100_000_000n] };
const wrapped = new BaseError('call failed', { cause: rev });
assert.equal(C.friendly(wrapped), 'The minimum investment is $100.00.');
assert.equal(C.friendly({ code: 4001 }), 'You cancelled in your wallet.');
console.log('ok - contract errors in plain words');

// 7. Network failures: the faucet explains itself in plain words, and a failed read of the wallet's figures never turns
// something that went through (a sign-in, an account switch, test money) into an error. No request leaves this process:
// fetch is replaced, and both the faucet and viem look it up on every request.
{
  const realFetch = globalThis.fetch, realWarn = console.warn;
  const warned = [];
  console.warn = (msg) => warned.push(String(msg));
  const json =(o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  let answer = () => json({ jsonrpc: '2.0', id: 1, result: [] });
  globalThis.fetch = async (url, init) => answer(JSON.parse(init.body));
  const A = '0x00000000000000000000000000000000000000A1', B = '0x00000000000000000000000000000000000000b2';
  const handlers = {};
  globalThis.window = { ethereum: { request: async ({ method }) => (method === 'eth_requestAccounts' || method === 'eth_accounts' ? [A] : null), on: (ev, fn) => { handlers[ev] = fn; } } };
  let emitted = 0;
  C.onUpdate(() => { emitted++; });
  await C.connect(); // not live yet: no wallet read

  answer = () => new Response('<html>Too Many Requests</html>', { status: 429, headers: { 'content-type': 'text/html' } });
  await assert.rejects(C.faucet(), { message: 'The testnet faucet is busy. Try again in a minute.' });
  answer = () => { throw new TypeError('fetch failed'); };
  await assert.rejects(C.faucet(), { message: 'The testnet faucet could not be reached. Try again in a minute.' });

  // From here every contract read fails, as when the RPC is down for a moment.
  C.state.dep = { compliance: B, paymentToken: B, creditRegistry: B, offerings: B, poolFactory: B };
  answer = (body) => (body.method === 'tempo_fundAddress' ? json({ jsonrpc: '2.0', id: 1, result: [] }) : new Response('down', { status: 503 }));
  assert.deepEqual(await C.faucet(), [], 'test money that arrived is not reported as a failed faucet');
  C.state.mode = 'live';
  assert.equal(await C.connect(), A, 'signing in succeeds even if the wallet figures cannot be read yet');
  const before = emitted;
  await handlers.accountsChanged([B]); // rejected before; a browser would log an unhandled rejection and skip the redraw
  assert.equal(C.me(), B);
  assert.ok(emitted > before, 'an account switch redraws the page even if its figures cannot be read yet');
  assert.equal(warned.filter((w) => w.startsWith('Could not read this wallet')).length, 3, 'each failed wallet read is logged, not swallowed');
  globalThis.fetch = realFetch;
  console.warn = realWarn;
}
console.log('ok - network failures do not turn finished actions into errors');
