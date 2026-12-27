// HALFSEC on Tempo: reads every offering, credit pool, loan, credit score and contract event from the chain,
// and sends the user's transactions through their browser wallet. No figures here are invented: each one is a
// contract read or a decoded event, and each event links to its transaction.
import {
  createClient, custom, http, defineChain, readContract, multicall, getLogs, getBlockNumber,
  waitForTransactionReceipt, writeContract, simulateContract, decodeEventLog, keccak256, toHex,
  getAddress, isAddress, zeroAddress, BaseError, ContractFunctionRevertedError, UserRejectedRequestError,
} from '../vendor/viem.js';
import { ACTIVE } from './config.js';
import { OFFERINGS, POOL, FACTORY, COMPLIANCE, REGISTRY, TIP20 } from './abi.js';
import { DEPLOYMENTS } from './deployments.js';

export const ONE = 1_000_000n; // TIP-20 tokens use 6 decimals; prices are pathUSD base units per whole token
export const CANCELLATION_CUTOFF = 48 * 3600; // HalfsecOfferings.CANCELLATION_CUTOFF
const LOG_STEP = 99_000n; // Tempo's public RPC answers eth_getLogs for at most 100,000 blocks
const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11';

export const CLASSES = ['invoice', 'note', 'estate', 'royalty']; // HalfsecOfferings.AssetClass
export const CLASS_LABEL = { invoice: 'Invoices', note: 'Private credit', estate: 'Real estate', royalty: 'Revenue share' };
export const STATES = ['open', 'succeeded', 'failed', 'cancelled']; // HalfsecOfferings.State
export const POOL_KINDS = ['Small-business lending', 'Borrow against real assets', 'Launch now, pay later', 'Agent credit', 'General credit']; // PoolKind
export const LOAN_STATUS = ['none', 'offered', 'active', 'repaid', 'defaulted', 'cancelled']; // LoanStatus
export const TIER_LABEL = ['Not verified', 'Verified', 'Accredited']; // HalfsecTypes.Tier

export const chain = defineChain({
  id: ACTIVE.chainId,
  name: ACTIVE.label,
  nativeCurrency: { name: 'USD', symbol: 'USD', decimals: 18 }, // Tempo has no gas token; wallets show USD
  rpcUrls: { default: { http: [ACTIVE.rpc] } },
  blockExplorers: ACTIVE.explorer ? { default: { name: 'Tempo Explorer', url: ACTIVE.explorer } } : undefined,
  contracts: { multicall3: { address: MULTICALL3 } },
  testnet: ACTIVE.testnet,
});
export const client = createClient({ chain, transport: http(ACTIVE.rpc, { retryCount: 2, timeout: 15_000 }) });

// ── State ──
export const state = {
  mode: 'loading', // loading | live | preview | error
  error: '',
  dep: null,
  head: 0n,
  scannedTo: 0n,
  policies: {},
  offerings: [],
  pools: [],
  scores: [],
  activity: [],
  names: new Map(), // lowercase address -> verified legal name
  verifiedWallets: 0,
  me: null, // the connected wallet's on-chain view
};
const listeners = new Set();
export const onUpdate = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });

// ── Helpers ──
const lc = (a) => (a ? String(a).toLowerCase() : '');
export const usdOf = (raw) => Number(raw) / 1e6;
export const toRaw = (usd) => BigInt(Math.round(Number(usd) * 1e6));
const mulDivCeil = (a, b, d) => (a * b + d - 1n) / d;
const nowSec = () => Math.floor(Date.now() / 1000);
export const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');
export const nameOf = (a) => state.names.get(lc(a)) || short(a);
const mc = (contracts) => multicall(client, { contracts, allowFailure: false });

async function chunked(contracts, size = 120) {
  const out = [];
  for (let i = 0; i < contracts.length; i += size) out.push(...(await mc(contracts.slice(i, i + size))));
  return out;
}

// ── Load ──
export async function start() {
  try {
    state.dep = DEPLOYMENTS[ACTIVE.chainId] || null;
    if (!state.dep && ACTIVE.key === 'local') {
      const r = await fetch(`deployments/${ACTIVE.chainId}.json`, { cache: 'no-cache' });
      if (r.ok) state.dep = await r.json();
    }
    if (!state.dep || Number(state.dep.chainId) !== ACTIVE.chainId) { state.dep = null; state.mode = 'preview'; emit(); return; }
  } catch {
    state.dep = null;
    state.mode = 'preview';
    emit();
    return;
  }
  await firstLoad();
}

// The first full read. If the chain cannot be read, the page says why and tries again after 3 s, 6 s, 12 s and 24 s,
// then every 30 s.
async function firstLoad(attempt = 0) {
  try {
    state.head = await getBlockNumber(client, { cacheTime: 0 });
    await loadContracts();
    await scanLogs(BigInt(state.dep.deployBlock), state.head);
  } catch (e) {
    console.error(e);
    state.mode = 'error';
    state.error = `${e?.shortMessage || e?.message || 'Could not read the HALFSEC contracts.'} Trying again…`;
    emit();
    setTimeout(() => firstLoad(attempt + 1), Math.min(30_000, 3_000 * 2 ** attempt));
    return;
  }
  state.mode = 'live';
  state.error = '';
  emit();
  setInterval(() => { if (!document.hidden) poll(); }, 2000);
  if (account) { await readMe(); emit(); }
}

async function loadContracts() {
  const d = state.dep;
  const [count, poolAddrs, verifiedPolicy, accreditedPolicy] = await mc([
    { address: d.offerings, abi: OFFERINGS, functionName: 'offeringCount' },
    { address: d.poolFactory, abi: FACTORY, functionName: 'pools' },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'policyFor', args: [1] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'policyFor', args: [2] },
  ]);
  state.policies = { 1: verifiedPolicy, 2: accreditedPolicy };
  const ids = Array.from({ length: Number(count) }, (_, i) => BigInt(i + 1));

  // Offerings: terms and state, documents, launch-loan link.
  const raw = await chunked(ids.flatMap((id) => [
    { address: d.offerings, abi: OFFERINGS, functionName: 'offering', args: [id] },
    { address: d.offerings, abi: OFFERINGS, functionName: 'docsURI', args: [id] },
    { address: d.offerings, abi: OFFERINGS, functionName: 'launchLoan', args: [id] },
  ]));
  const offs = ids.map((id, i) => ({ id, o: raw[i * 3], docsURI: raw[i * 3 + 1], ll: raw[i * 3 + 2] }));

  // Pools: every figure the board shows.
  const POOL_FIELDS = ['shareToken', 'kind', 'manager', 'depositCap', 'totalAssets', 'idleAssets', 'principalOutstanding', 'sharePrice',
    'loanCount', 'tier', 'minBorrowerScore', 'managerFeeBps', 'platformFeeBps', 'lateFeeBps', 'gracePeriod', 'defaultPeriod', 'docsURI',
    'docsHash', 'paused', 'queuedRequests'];
  const praw = await chunked(poolAddrs.flatMap((address) => POOL_FIELDS.map((functionName) => ({ address, abi: POOL, functionName }))));
  const pools = poolAddrs.map((address, i) => {
    const p = { address };
    POOL_FIELDS.forEach((f, j) => { p[f] = praw[i * POOL_FIELDS.length + j]; });
    return p;
  });

  // Names and symbols of every token, the loan book, and the legal names of issuers and managers.
  const tokens = [...offs.map((x) => x.o.token), ...pools.map((p) => p.shareToken)];
  const loanCalls = pools.flatMap((p) => Array.from({ length: Number(p.loanCount) }, (_, k) => BigInt(k + 1)).flatMap((loanId) => [
    { address: p.address, abi: POOL, functionName: 'loan', args: [loanId], meta: { pool: p.address, loanId } },
    { address: p.address, abi: POOL, functionName: 'repaymentSchedule', args: [loanId] },
  ]));
  const people = [...new Set([...offs.map((x) => lc(x.o.issuer)), ...pools.map((p) => lc(p.manager))])];
  const meta = await chunked([
    ...tokens.flatMap((address) => [{ address, abi: TIP20, functionName: 'name' }, { address, abi: TIP20, functionName: 'symbol' }]),
    ...loanCalls.map(({ meta: _m, ...c }) => c),
    ...people.map((a) => ({ address: d.compliance, abi: COMPLIANCE, functionName: 'issuer', args: [a] })),
  ]);
  let k = 0;
  const tokenMeta = tokens.map(() => ({ name: meta[k++], symbol: meta[k++] }));
  const loanRaw = loanCalls.map(() => meta[k++]);
  people.forEach((a) => { const rec = meta[k++]; if (rec.active && rec.legalName) state.names.set(a, rec.legalName); });

  const loansByPool = new Map();
  for (let i = 0; i < loanCalls.length; i += 2) {
    const { pool, loanId } = loanCalls[i].meta;
    const l = loanRaw[i];
    const [paid, missed, total, nextDueAt] = loanRaw[i + 1];
    const list = loansByPool.get(pool) || [];
    list.push({
      id: Number(loanId), borrower: l.borrower, status: LOAN_STATUS[l.status], aprPct: l.aprBps / 100, payments: l.payments,
      paymentsMade: l.paymentsMade, intervalDays: l.paymentInterval / 86400, bullet: l.amortization === 0,
      principalUsd: usdOf(l.principal), outstandingUsd: usdOf(l.outstanding), interestPaidUsd: usdOf(l.interestPaid),
      startedAt: Number(l.startedAt), offerExpiresAt: Number(l.offerExpiresAt), paid, missed, total, nextDueAt: Number(nextDueAt),
      collateralToken: l.collateralToken === zeroAddress ? null : l.collateralToken, collateralUsd: usdOf(l.collateralAmount),
    });
    loansByPool.set(pool, list);
  }

  state.offerings = offs.map((x, i) => normOffering(x, tokenMeta[i]));
  state.pools = pools.map((p, i) => normPool(p, tokenMeta[offs.length + i], loansByPool.get(p.address) || []));

  // Credit records of everyone who borrowed or raised.
  const who = [...new Set([...state.pools.flatMap((p) => p.loans.map((l) => lc(l.borrower))), ...state.offerings.map((o) => lc(o.issuer))])];
  const recs = await chunked(who.flatMap((a) => [
    { address: d.creditRegistry, abi: REGISTRY, functionName: 'scoreOf', args: [a] },
    { address: d.creditRegistry, abi: REGISTRY, functionName: 'recordOf', args: [a] },
  ]));
  state.scores = who.map((a, i) => {
    const r = recs[i * 2 + 1];
    return { address: getAddress(a), score: recs[i * 2], onTime: r.onTimePayments, late: r.latePayments, defaults: r.defaults, repaid: r.loansRepaid, raises: r.successfulRaises };
  }).sort((a, b) => b.score - a.score);
  if (state.investors) applyInvestors();
}

function normOffering({ id, o, docsURI, ll }, t) {
  const capRaw = mulDivCeil(o.maxTokens, o.price, ONE);
  const softRaw = mulDivCeil(o.minTokens, o.price, ONE);
  const cls = CLASSES[o.assetClass] || 'invoice';
  const st = STATES[o.state] || 'open';
  const closesAt = Number(o.closesAt);
  const n = nowSec();
  return {
    kind: 'offering', id: Number(id), key: `o${id}`, href: `#/asset/${id}`,
    name: t.name, symbol: t.symbol, cls, classLabel: CLASS_LABEL[cls],
    issuer: o.issuer, token: o.token, tier: o.tier, state: st, feeBps: o.feeBps, proceedsWithdrawn: o.proceedsWithdrawn,
    yieldPct: o.targetYieldBps / 100, opensAt: Number(o.opensAt), closesAt, maturity: Number(o.maturity),
    priceRaw: o.price, price: usdOf(o.price), minTokens: o.minTokens, maxTokens: o.maxTokens, minTicketRaw: o.minTicket, minTicket: usdOf(o.minTicket),
    sold: o.sold, soldTokens: usdOf(o.sold), raisedRaw: o.raised, raised: usdOf(o.raised), claimed: o.claimed,
    cap: usdOf(capRaw), softCap: usdOf(softRaw), remainingTokens: o.maxTokens - o.sold,
    redemptionPrice: usdOf(o.redemptionPrice), redemptionFunds: usdOf(o.redemptionFunds),
    docsHash: o.docsHash, docsURI,
    launchLoan: ll.pool !== zeroAddress ? { pool: ll.pool, loanId: Number(ll.loanId) } : null,
    investors: null,
    canCancel: st === 'open' && n + CANCELLATION_CUTOFF <= closesAt,
    canFinalize: st === 'open' && (n >= closesAt || (o.sold === o.maxTokens && n + CANCELLATION_CUTOFF > closesAt)),
    isOpen: st === 'open' && n >= Number(o.opensAt) && n < closesAt && o.sold < o.maxTokens,
  };
}

function normPool(p, t, loans) {
  const active = loans.filter((l) => l.status === 'active');
  const basis = active.length ? active.map((l) => [l.aprPct, l.outstandingUsd]) : loans.filter((l) => l.status !== 'cancelled').map((l) => [l.aprPct, l.principalUsd]);
  const weight = basis.reduce((s, [, w]) => s + w, 0);
  const aprPct = weight ? basis.reduce((s, [a, w]) => s + a * w, 0) / weight : null;
  const funded = usdOf(p.totalAssets);
  const lent = usdOf(p.principalOutstanding);
  const fees = (Number(p.platformFeeBps) + Number(p.managerFeeBps)) / 10_000;
  const schedule = loans.filter((l) => ['active', 'repaid', 'defaulted'].includes(l.status))
    .flatMap((l) => [...Array(l.paid).fill('paid'), ...Array(l.missed).fill('missed'), ...Array(Math.max(0, l.total - l.paid - l.missed)).fill(l.status === 'defaulted' ? 'missed' : 'due')]);
  return {
    kind: 'pool', id: p.address, key: `p${lc(p.address)}`, href: `#/pool/${p.address}`,
    address: p.address, name: t.name, symbol: t.symbol, poolKind: Number(p.kind), kindLabel: POOL_KINDS[p.kind] || 'Credit pool',
    manager: p.manager, share: p.shareToken, tier: Number(p.tier),
    cap: usdOf(p.depositCap), funded, idle: usdOf(p.idleAssets), lent, sharePrice: usdOf(p.sharePrice),
    utilization: funded ? lent / funded : 0, aprPct, netYieldPct: aprPct == null || !funded ? null : aprPct * (lent / funded) * (1 - fees),
    minScore: Number(p.minBorrowerScore), managerFeeBps: Number(p.managerFeeBps), platformFeeBps: Number(p.platformFeeBps), lateFeeBps: Number(p.lateFeeBps),
    graceDays: Number(p.gracePeriod) / 86400, defaultDays: Number(p.defaultPeriod) / 86400,
    docsURI: p.docsURI, docsHash: p.docsHash, paused: p.paused, queued: Number(p.queuedRequests),
    loans, schedule,
  };
}

// ── Events ──
const abiFor = (address) => {
  const a = lc(address), d = state.dep;
  if (a === lc(d.offerings)) return OFFERINGS;
  if (a === lc(d.poolFactory)) return FACTORY;
  if (a === lc(d.compliance)) return COMPLIANCE;
  if (state.pools.some((p) => lc(p.address) === a)) return POOL;
  return null;
};
const watched = () => [state.dep.offerings, state.dep.poolFactory, state.dep.compliance, ...state.pools.map((p) => p.address)];
const decoded = [];

async function fetchLogs(addresses, from, to) {
  const ranges = [];
  for (let a = from; a <= to; a += LOG_STEP) ranges.push([a, a + LOG_STEP - 1n < to ? a + LOG_STEP - 1n : to]);
  const out = [];
  for (let i = 0; i < ranges.length; i += 4) {
    const parts = await Promise.all(ranges.slice(i, i + 4).map(([fromBlock, toBlock]) => getLogs(client, { address: addresses, fromBlock, toBlock })));
    parts.forEach((p) => out.push(...p));
  }
  return out;
}

async function scanLogs(from, to) {
  if (to < from) return false;
  const known = new Set(state.pools.map((p) => lc(p.address)));
  let logs = await fetchLogs(watched(), from, to);
  // A pool created in this range emitted events before it was on the watch list: read those too.
  const created = logs.map((l) => (lc(l.address) === lc(state.dep.poolFactory) ? safeDecode(FACTORY, l) : null)).filter((e) => e?.eventName === 'PoolCreated');
  const fresh = created.map((e) => e.args.pool).filter((a) => !known.has(lc(a)));
  if (fresh.length) logs = logs.concat(await fetchLogs(fresh, from, to));
  state.scannedTo = to;
  const added = [];
  for (const l of logs) {
    const abi = lc(l.address) === lc(state.dep.poolFactory) ? FACTORY : abiFor(l.address) || (fresh.some((a) => lc(a) === lc(l.address)) ? POOL : null);
    const e = abi && safeDecode(abi, l);
    if (!e) continue;
    added.push({ ...e, address: l.address, block: l.blockNumber, index: l.logIndex, tx: l.transactionHash, at: Number(l.blockTimestamp || 0) * 1000 });
  }
  added.sort((a, b) => (a.block === b.block ? a.index - b.index : a.block < b.block ? -1 : 1));
  decoded.push(...added);
  deriveFromEvents();
  return added.length > 0 || fresh.length > 0;
}

function safeDecode(abi, log) {
  try { return decodeEventLog({ abi, data: log.data, topics: log.topics }); } catch { return null; }
}

function deriveFromEvents() {
  const investors = new Map(); // offering id -> Set of investors with a live subscription
  const flows = new Map(); // offering id -> [{ at, usd }] money in (+) and out (-) of the raise
  const verified = new Set();
  const flow = (id, at, usd) => { const f = flows.get(id) || []; f.push({ at, usd }); flows.set(id, f); };
  for (const e of decoded) {
    const a = e.args;
    if (e.eventName === 'Subscribed') { const s = investors.get(Number(a.id)) || new Set(); s.add(lc(a.investor)); investors.set(Number(a.id), s); flow(Number(a.id), e.at, usdOf(a.cost)); }
    if (e.eventName === 'SubscriptionCancelled') { investors.get(Number(a.id))?.delete(lc(a.investor)); flow(Number(a.id), e.at, -usdOf(a.refund)); }
    if (e.eventName === 'InvestorVerified') verified.add(lc(a.account));
    if (e.eventName === 'InvestorRevoked') verified.delete(lc(a.account));
    if (e.eventName === 'IssuerVerified' && a.legalName) state.names.set(lc(a.issuer), a.legalName);
  }
  state.investors = investors;
  state.flows = flows;
  state.verifiedWallets = verified.size;
  applyInvestors();
  state.activity = decoded.map(toActivity).filter(Boolean).reverse().slice(0, 60);
}

function applyInvestors() {
  for (const o of state.offerings) o.investors = state.investors?.get(o.id)?.size ?? 0;
}

function toActivity(e) {
  const a = e.args;
  const off = (id) => state.offerings.find((o) => o.id === Number(id));
  const pool = state.pools.find((p) => lc(p.address) === lc(e.address));
  const target = (x) => (x ? { name: x.name, href: x.href } : null);
  const base = { tx: e.tx, block: Number(e.block), at: e.at, key: `${e.tx}:${e.index}` };
  switch (e.eventName) {
    case 'Subscribed': return { ...base, who: a.investor, verb: 'invested', usd: usdOf(a.cost), prep: 'in', target: target(off(a.id)) };
    case 'SubscriptionCancelled': return { ...base, who: a.investor, verb: 'took back', usd: usdOf(a.refund), prep: 'from', target: target(off(a.id)) };
    case 'OfferingCreated': return { ...base, who: a.issuer, verb: 'listed', target: target(off(a.id)) };
    case 'OfferingFinalized': return { ...base, lead: true, verb: STATES[a.state] === 'succeeded' ? 'closed: raise succeeded with' : 'closed: raise failed at', usd: usdOf(a.raised), target: target(off(a.id)) };
    case 'TokensClaimed': return { ...base, who: a.investor, verb: 'received the tokens of', target: target(off(a.id)) };
    case 'Refunded': return { ...base, who: a.investor, verb: 'was refunded', usd: usdOf(a.amount), prep: 'by', target: target(off(a.id)) };
    case 'ProceedsWithdrawn': return { ...base, who: a.issuer, verb: 'withdrew', usd: usdOf(a.net), prep: 'raised by', target: target(off(a.id)) };
    case 'Redeemed': return { ...base, who: a.holder, verb: 'redeemed', usd: usdOf(a.payout), prep: 'of', target: target(off(a.id)) };
    case 'PoolCreated': return { ...base, who: a.manager, verb: 'opened', target: target(state.pools.find((p) => lc(p.address) === lc(a.pool))) };
    case 'Deposit': return { ...base, who: a.owner, verb: 'lent', usd: usdOf(a.assets), prep: 'to', target: target(pool) };
    case 'RedeemRequest': return { ...base, who: a.owner, verb: 'asked to withdraw from', target: target(pool) };
    case 'Withdraw': return { ...base, who: a.owner, verb: 'withdrew', usd: usdOf(a.assets), prep: 'from', target: target(pool) };
    case 'LoanDrawn': return { ...base, who: a.borrower, verb: 'borrowed', usd: usdOf(a.principal), prep: 'from', target: target(pool) };
    case 'LoanPayment': return { ...base, who: pool?.loans.find((l) => l.id === Number(a.loanId))?.borrower, verb: 'repaid', usd: usdOf(a.principal + a.interest + a.lateFee), prep: a.onTime ? 'on time to' : 'late to', target: target(pool) };
    case 'LoanPaidOff': return { ...base, who: pool?.loans.find((l) => l.id === Number(a.loanId))?.borrower, verb: 'paid off', usd: usdOf(a.principal + a.interest + a.lateFee), prep: 'owed to', target: target(pool) };
    case 'LoanDefaulted': return { ...base, who: a.borrower, verb: 'defaulted on', usd: usdOf(a.writtenOff), prep: 'owed to', target: target(pool) };
    case 'InvestorVerified': return { ...base, who: a.account, verb: a.selfAttested ? 'passed the testnet identity check' : 'was verified', target: null };
    case 'IssuerVerified': return { ...base, who: a.issuer, verb: 'was verified as an issuer', target: null };
    default: return null;
  }
}

// One sync at a time: read new events up to the head, and re-read the contracts when any arrived, when forced (right
// after the user's own transaction), or when the last re-read failed. Events are consumed as soon as they are read,
// so a failed re-read leaves `stale` set and the next poll re-reads the contracts even if no new event arrives.
let syncing = null;
let stale = false;
function sync(force = false) {
  if (state.mode !== 'live') return Promise.resolve();
  if (syncing && !force) return syncing;
  const run = (syncing || Promise.resolve()).then(async () => {
    if (force) stale = true;
    const head = await getBlockNumber(client, { cacheTime: 0 });
    if (head > state.scannedTo) {
      state.head = head;
      if (await scanLogs(state.scannedTo + 1n, head)) stale = true;
    }
    if (!stale) return;
    await loadContracts();
    deriveFromEvents();
    stale = false;
    if (account) await readMe();
    emit();
  }).catch((e) => { console.warn('Could not read the chain; the next poll tries again.', e); })
    .finally(() => { if (syncing === run) syncing = null; });
  syncing = run;
  return run;
}
const poll = () => sync(false);
export const refresh = () => sync(true);

// ── Wallet ──
let account = null;
const eth = () => window.ethereum;
export const hasWallet = () => !!eth()?.request;
export const me = () => account;

export async function restore() {
  try {
    if (!hasWallet() || localStorage.getItem('halfsec.session.v2') !== 'wallet') return null;
    const [a] = await eth().request({ method: 'eth_accounts' });
    if (a) { account = getAddress(a); listenWallet(); }
  } catch { /* stay signed out */ }
  return account;
}

export async function connect() {
  if (!hasWallet()) throw new Error('No browser wallet found. Install MetaMask, Rabby or another EVM wallet to sign in.');
  const [a] = await eth().request({ method: 'eth_requestAccounts' });
  if (!a) throw new Error('The wallet shared no account.');
  account = getAddress(a);
  try { localStorage.setItem('halfsec.session.v2', 'wallet'); } catch { /* sign-in lasts this visit */ }
  listenWallet();
  if (state.mode === 'live') await readMe();
  emit();
  return account;
}

export function disconnect() {
  account = null;
  state.me = null;
  try { localStorage.removeItem('halfsec.session.v2'); } catch { /* nothing kept */ }
  emit();
}

let listening = false;
function listenWallet() {
  if (listening || !eth()?.on) return;
  listening = true;
  eth().on('accountsChanged', async (list) => {
    account = list?.[0] ? getAddress(list[0]) : null;
    state.me = null;
    if (account && state.mode === 'live') await readMe();
    emit();
  });
}

// Reads the wallet's own figures for the sign-in, account switch, faucet and sync paths. A failed read leaves the last
// figures on screen and marks the view stale, so the next poll reads them again; signing in still counts as done.
async function readMe() {
  try {
    await loadMe();
  } catch (e) {
    stale = true;
    console.warn('Could not read this wallet; the next poll tries again.', e);
  }
}

export async function loadMe() {
  if (!account || !state.dep) return;
  const d = state.dep, a = account;
  const base = await mc([
    { address: d.compliance, abi: COMPLIANCE, functionName: 'investor', args: [a] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'tierOf', args: [a] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'isEligible', args: [a, 1] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'isEligible', args: [a, 2] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'issuer', args: [a] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'agentsOf', args: [a] },
    { address: d.compliance, abi: COMPLIANCE, functionName: 'selfAttestationOpen' },
    { address: d.paymentToken, abi: TIP20, functionName: 'balanceOf', args: [a] },
    { address: d.creditRegistry, abi: REGISTRY, functionName: 'scoreOf', args: [a] },
  ]);
  const per = await chunked([
    ...state.offerings.flatMap((o) => [
      { address: d.offerings, abi: OFFERINGS, functionName: 'position', args: [BigInt(o.id), a] },
      { address: o.token, abi: TIP20, functionName: 'balanceOf', args: [a] },
    ]),
    ...state.pools.flatMap((p) => [
      { address: p.share, abi: TIP20, functionName: 'balanceOf', args: [a] },
      { address: p.address, abi: POOL, functionName: 'pendingRedeemRequest', args: [0n, a] },
      { address: p.address, abi: POOL, functionName: 'claimableRedeemRequest', args: [0n, a] },
      { address: p.address, abi: POOL, functionName: 'maxWithdraw', args: [a] },
      { address: p.address, abi: POOL, functionName: 'maxDeposit', args: [a] },
    ]),
  ]);
  let k = 0;
  const positions = {}, holdings = {}, lending = {};
  for (const o of state.offerings) {
    const pos = per[k++], bal = per[k++];
    positions[o.id] = { tokens: pos.tokens, paid: usdOf(pos.paid), settled: pos.settled };
    holdings[o.id] = bal;
  }
  for (const p of state.pools) {
    const shares = per[k++], pending = per[k++], claimable = per[k++], claimUsd = per[k++], room = per[k++];
    lending[lc(p.address)] = { shares, value: p.sharePrice * usdOf(shares), pending, claimable, claimUsd: usdOf(claimUsd), room: usdOf(room) };
  }
  const inv = base[0], iss = base[4];
  state.me = {
    address: a,
    tier: Number(base[1]), verified: base[2], accredited: base[3],
    country: inv.country, expiresAt: Number(inv.expiresAt), selfOpen: base[6],
    issuer: iss.active ? { name: iss.legalName, country: iss.country } : null,
    agents: base[5], usd: usdOf(base[7]), usdRaw: base[7], score: base[8],
    positions, holdings, lending,
    loans: state.pools.flatMap((p) => p.loans.filter((l) => lc(l.borrower) === lc(a)).map((l) => ({ ...l, pool: p }))),
    activity: state.activity.filter((x) => lc(x.who) === lc(a)),
  };
}

// ── Transactions ──
async function ensureNetwork() {
  const id = parseInt(await eth().request({ method: 'eth_chainId' }), 16);
  if (id === chain.id) return;
  const chainId = toHex(chain.id);
  try {
    await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
  } catch (e) {
    const code = e?.code ?? e?.data?.originalError?.code;
    if (code !== 4902 && code !== -32603) throw e;
    await eth().request({
      method: 'wallet_addEthereumChain',
      params: [{ chainId, chainName: ACTIVE.label, nativeCurrency: chain.nativeCurrency, rpcUrls: [ACTIVE.rpc], blockExplorerUrls: ACTIVE.explorer ? [ACTIVE.explorer] : undefined }],
    });
  }
}

// Simulates first so a contract's reason comes back before the wallet opens, then sends and waits for the block.
async function send(step, { address, abi, functionName, args }, onStep) {
  if (!account) throw new Error('Sign in with your wallet first.');
  await ensureNetwork();
  onStep?.(`${step}: check`);
  const { request } = await simulateContract(client, { address, abi, functionName, args, account });
  onStep?.(`${step}: confirm in your wallet`);
  const wallet = createClient({ chain, transport: custom(eth()), account });
  const sent = performance.now();
  const hash = await writeContract(wallet, request);
  onStep?.(`${step}: settling`);
  const receipt = await waitForTransactionReceipt(client, { hash, pollingInterval: 250 });
  if (receipt.status !== 'success') throw new Error(`${step} did not go through.`);
  return { hash, block: Number(receipt.blockNumber), secs: (performance.now() - sent) / 1000, gasUsed: receipt.gasUsed };
}

async function ensureAllowance(token, spender, amount, label, onStep) {
  const have = await readContract(client, { address: token, abi: TIP20, functionName: 'allowance', args: [account, spender] });
  if (have >= amount) return null;
  return send(`Approve ${label}`, { address: token, abi: TIP20, functionName: 'approve', args: [spender, amount] }, onStep);
}

const done = async (r) => { await refresh(); return r; };

export async function faucet() {
  if (!ACTIVE.faucet) throw new Error('Test money is only available on Tempo testnet.');
  if (!account) throw new Error('Sign in with your wallet first.');
  let r = null, j = null;
  try {
    r = await fetch(ACTIVE.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tempo_fundAddress', params: [account] }) });
    if (r.ok) j = await r.json();
  } catch (e) {
    console.warn(e); // no network, or an answer that is not JSON
  }
  if (!j) throw new Error(r?.status === 429 ? 'The testnet faucet is busy. Try again in a minute.' : 'The testnet faucet could not be reached. Try again in a minute.');
  if (j.error) throw new Error(j.error.message || 'The faucet did not answer.');
  const hashes = Array.isArray(j.result) ? j.result : [];
  if (hashes[0]) await waitForTransactionReceipt(client, { hash: hashes[0], pollingInterval: 250 });
  await readMe(); // the money has arrived: a failed read of the new balance is not a failed faucet
  emit();
  return hashes;
}

export const verifyInvestor = (country, accredited, onStep) =>
  send('Verify', { address: state.dep.compliance, abi: COMPLIANCE, functionName: 'selfVerify', args: [country, accredited] }, onStep).then(done);

export const verifyIssuer = (legalName, country, onStep) =>
  send('Verify business', { address: state.dep.compliance, abi: COMPLIANCE, functionName: 'selfVerifyIssuer', args: [legalName, country] }, onStep).then(done);

export const registerAgent = (agent, onStep) =>
  send('Add agent', { address: state.dep.compliance, abi: COMPLIANCE, functionName: 'registerAgent', args: [getAddress(agent)] }, onStep).then(done);

// Tokens bought with `usd`: rounded down to whole base units so the cost never exceeds the amount.
export const tokensFor = (o, usd) => (toRaw(usd) * ONE) / o.priceRaw;
export const costOf = (o, tokens) => mulDivCeil(tokens, o.priceRaw, ONE);

export async function invest(o, usd, onStep) {
  const tokens = tokensFor(o, usd);
  if (tokens <= 0n) throw new Error('Enter an amount.');
  const cost = costOf(o, tokens);
  const steps = [await ensureAllowance(state.dep.paymentToken, state.dep.offerings, cost, 'pathUSD', onStep)];
  steps.push(await send('Invest', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'subscribe', args: [BigInt(o.id), tokens] }, onStep));
  return done({ ...steps.at(-1), steps: steps.filter(Boolean), tokens, cost });
}
export const cancelInvestment = (o, onStep) => send('Cancel', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'cancelSubscription', args: [BigInt(o.id)] }, onStep).then(done);
export const settle = (o, onStep) => send('Close the raise', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'finalize', args: [BigInt(o.id)] }, onStep).then(done);
export const claimTokens = (o, onStep) => send('Receive tokens', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'claimTokens', args: [BigInt(o.id), account] }, onStep).then(done);
export const claimRefund = (o, onStep) => send('Refund', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'refund', args: [BigInt(o.id), account] }, onStep).then(done);
export const withdrawProceeds = (o, onStep) => send('Withdraw proceeds', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'withdrawProceeds', args: [BigInt(o.id)] }, onStep).then(done);
export async function redeemTokens(o, tokens, onStep) {
  await ensureAllowance(o.token, state.dep.offerings, tokens, o.symbol, onStep);
  return send('Redeem', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'redeem', args: [BigInt(o.id), tokens] }, onStep).then(done);
}

export async function lend(p, usd, onStep) {
  const assets = toRaw(usd);
  if (assets <= 0n) throw new Error('Enter an amount.');
  await ensureAllowance(state.dep.paymentToken, p.address, assets, 'pathUSD', onStep);
  return send('Lend', { address: p.address, abi: POOL, functionName: 'deposit', args: [assets, account] }, onStep).then(done);
}
export async function requestWithdrawal(p, shares, onStep) {
  await ensureAllowance(p.share, p.address, shares, p.symbol, onStep);
  return send('Request withdrawal', { address: p.address, abi: POOL, functionName: 'requestRedeem', args: [shares, account, account] }, onStep).then(done);
}
export const processQueue = (p, onStep) => send('Process withdrawals', { address: p.address, abi: POOL, functionName: 'processRedemptions', args: [20n] }, onStep).then(done);
export const claimWithdrawal = (p, shares, onStep) => send('Withdraw', { address: p.address, abi: POOL, functionName: 'redeem', args: [shares, account, account] }, onStep).then(done);
export const acceptLoan = (p, loanId, onStep) => send('Accept loan', { address: p.address, abi: POOL, functionName: 'acceptLoan', args: [BigInt(loanId)] }, onStep).then(done);
export async function repayLoan(p, loanId, full, onStep) {
  const due = full
    ? await readContract(client, { address: p.address, abi: POOL, functionName: 'payoffAmount', args: [BigInt(loanId)] })
    : (await readContract(client, { address: p.address, abi: POOL, functionName: 'amountDue', args: [BigInt(loanId)] })).slice(0, 3).reduce((s, x) => s + x, 0n);
  await ensureAllowance(state.dep.paymentToken, p.address, due + due / 100n + 1n, 'pathUSD', onStep); // 1% headroom for a late fee that accrues meanwhile
  return send(full ? 'Pay off' : 'Repay', { address: p.address, abi: POOL, functionName: full ? 'payoff' : 'repay', args: [BigInt(loanId)] }, onStep).then(done);
}

export async function createOffering(params, onStep) {
  const r = await send('Launch', { address: state.dep.offerings, abi: OFFERINGS, functionName: 'createOffering', args: [params] }, onStep);
  await refresh();
  return { ...r, id: Math.max(0, ...state.offerings.filter((o) => lc(o.issuer) === lc(account)).map((o) => o.id)) };
}
export async function createPool(params, onStep) {
  const r = await send('Open pool', { address: state.dep.poolFactory, abi: FACTORY, functionName: 'createPool', args: [params] }, onStep);
  await refresh();
  const mine = state.pools.filter((p) => lc(p.manager) === lc(account));
  return { ...r, address: mine.at(-1)?.address };
}

// ── Documents ──
// The keccak-256 of a document's bytes, as the contracts record it.
export const fingerprint = (bytes) => keccak256(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));

// Fetches a document from its URI and checks it against the fingerprint on chain. GitHub page links are read
// from raw.githubusercontent.com, which allows cross-origin reads.
export async function checkDocument(uri, hash) {
  let url = uri;
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(uri || '');
  if (m) url = `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
  if (!/^https:\/\//.test(url || '')) return { ok: false, reason: 'no-https' };
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) return { ok: false, reason: 'unreachable' };
    const got = fingerprint(new Uint8Array(await r.arrayBuffer()));
    return { ok: got.toLowerCase() === String(hash).toLowerCase(), got, reason: 'compared' };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}

// ── Errors in plain words ──
const REASONS = {
  NotEligible: 'Your wallet is not verified for this offering yet.',
  ExceedsHardCap: (r) => `Only ${fmtTokens(r[0])} tokens are left in this raise.`,
  BelowMinimumTicket: (r) => `The minimum investment is ${fmtUsd(r[0])}.`,
  OutsideWindow: 'This raise is not open right now.',
  NotOpen: 'This raise has already closed.',
  StillOpen: 'The raise is still open. It can be closed once its window ends.',
  CancellationWindowClosed: 'Cancellations close 48 hours before the raise ends.',
  NothingToSettle: 'There is nothing to settle for this wallet.',
  NotSucceeded: 'The raise did not succeed, so there are no tokens to receive.',
  NotRefundable: 'Refunds open only if the raise fails or is cancelled.',
  NotIssuer: 'Only verified businesses can launch offerings or open pools.',
  NotOfferingIssuer: 'Only the issuer of this offering can do that.',
  InvalidTerms: 'These terms are not valid. Check the dates, the price and the raise sizes.',
  InvalidParams: 'These pool settings are not valid. Check the fees and the grace and default periods.',
  AlreadyWithdrawn: 'The proceeds were already withdrawn.',
  ExceedsMaxDeposit: 'That is more than this pool can take, or your wallet is not verified for it.',
  ZeroShares: 'That amount is too small.',
  ExceedsClaimable: 'That is more than you can withdraw right now.',
  InsufficientLiquidity: 'The pool does not have enough cash for this right now.',
  ScoreTooLow: (r) => `This pool needs a credit score of ${r[1]}. Yours is ${r[0]}.`,
  BorrowerNotVerified: 'Your wallet must be verified to borrow.',
  OfferExpired: 'This loan offer has expired.',
  NotBorrower: 'Only the borrower can accept this loan.',
  InvalidLoanStatus: 'This loan cannot do that in its current state.',
  PoolPaused: 'This pool is paused by its manager.',
  RedemptionNotOpen: 'Redemptions are not open for this offering.',
  InsufficientRedemptionFunds: 'The issuer has not funded enough for this redemption.',
  SelfAttestationNotOpen: 'The testnet self-check is closed on this network.',
  NotVerified: 'Verify your own wallet first.',
  AccountIsAgent: 'This wallet is an agent of another wallet, so it cannot do that.',
  AccountAlreadyVerified: 'That wallet is already verified on its own.',
  TooManyAgents: 'A wallet can have at most 10 agents.',
  InvalidCountry: 'Pick a country.',
  InvalidLegalName: 'Enter the legal name, up to 100 characters.',
  EnforcedPause: 'HALFSEC is paused for maintenance.',
};
const fmtUsd = (raw) => `$${usdOf(raw).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtTokens = (raw) => usdOf(raw).toLocaleString('en-US', { maximumFractionDigits: 6 });

export function friendly(e) {
  if (!e) return 'Something went wrong.';
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError) || e.walk((x) => x?.code === 4001)) return 'You cancelled in your wallet.';
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (rev?.data?.errorName) {
      const r = REASONS[rev.data.errorName];
      if (typeof r === 'function') return r(rev.data.args || []);
      if (r) return r;
      return `The contract refused: ${rev.data.errorName}.`;
    }
    if (/insufficient|balance/i.test(e.details || e.shortMessage || '')) return 'Not enough pathUSD in this wallet. On testnet, use Get test money.';
    return e.shortMessage || e.message;
  }
  if (e?.code === 4001) return 'You cancelled in your wallet.';
  return e?.message || String(e);
}

export { isAddress, getAddress, keccak256, toHex };
