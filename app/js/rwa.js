// HALFSEC views: the Pulse board, real assets, credit pools, launch, portfolio and agents.
// On a deployed network every figure comes from the contracts (chain.js); elsewhere the samples show, read-only.
import * as C from './chain.js';
import { ACTIVE, explorerTx, explorerAddr } from './config.js';
import { signature, repaymentRing } from './ring.js';
import { SAMPLE_OFFERINGS, SAMPLE_POOLS } from './samples.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = navigator.languages?.[0] || 'en-US';
const usd = (n, d = 2) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(n || 0);
const usdC = (n) => (n >= 1e4 ? new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n) : usd(n, n % 1 ? 2 : 0));
const num = (n, d = 2) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: d }).format(n || 0);
const pctS = (n) => (n == null ? '–' : new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n) + '%');
const now = () => Math.floor(Date.now() / 1000);
const dateOf = (sec) => (sec ? new Date(sec * 1000).toLocaleDateString(LOCALE, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const timeLeft = (sec) => {
  const s = sec - now();
  if (s <= 0) return 'Closed';
  const d = Math.floor(s / 86400);
  if (d >= 2) return `${d} days`;
  const h = Math.floor(s / 3600);
  return h >= 1 ? `${h} h` : `${Math.max(1, Math.floor(s / 60))} min`;
};
const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`; };
const lc = (a) => String(a || '').toLowerCase();

const live = () => C.state.mode === 'live';
export const offerings = () => (live() ? C.state.offerings : C.state.mode === 'preview' ? SAMPLE_OFFERINGS : []);
export const pools = () => (live() ? C.state.pools : C.state.mode === 'preview' ? SAMPLE_POOLS : []);
const issuerOf = (o) => o.issuerName || C.nameOf(o.issuer);
const managerOf = (p) => p.managerName || C.nameOf(p.manager);
const isDemo = (x) => /^DEMO\b/.test(x?.name || '');
const termOf = (o) => (o.maturity ? `Matures ${dateOf(o.maturity)}` : 'Open-ended');
const ext = (href, label, cls = '') => (href ? `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : `<span class="${cls}">${label}</span>`);
const addrLink = (a, label) => (a ? ext(explorerAddr(a), esc(label || a), !label || /^0x/i.test(label) ? 'addr' : 'who') : '');
const whoHtml = (a, you) => { if (!a) return '<span class="who">Someone</span>'; if (you && lc(a) === lc(you)) return '<span class="who">You</span>'; const n = C.nameOf(a); return `<span class="${/^0x/i.test(n) ? 'addr' : 'who'}">${esc(n)}</span>`; };
const txLink = (h, label = 'View transaction') => (h ? ext(explorerTx(h), explorerTx(h) ? label : esc(C.short(h)), explorerTx(h) ? '' : 'addr') : '');
const shortHash = (h) => (h ? `${h.slice(0, 10)}…${h.slice(-8)}` : '');
// Signature rings take an address; anything else (a sample's key, a draft's name) becomes hex from its characters.
const seed = (x) => (/^0x[0-9a-f]+$/i.test(x || '') ? x : '0x' + Array.from(String(x || 'halfsec')).map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('').padEnd(40, '7').slice(0, 40));
const sigWrap = (addr, size, inner = '') => `<span class="sigwrap s${size}">${signature(seed(addr), size)}${inner}</span>`;
const glyph = (o, size = 48, cls = '') => sigWrap(o.token || o.key, size, `<span class="glyph ${cls}">${esc((o.symbol || '').replace(/^DEMO-/, '').slice(0, 2))}</span>`);
const STATE_BADGE = { succeeded: '<span class="badge grad">Raise succeeded</span>', failed: '<span class="badge warn">Raise failed, refunds open</span>', cancelled: '<span class="badge warn">Cancelled, refunds open</span>' };

let busy = false;
export const isBusy = () => busy;

export function modeNote() {
  const m = C.state.mode;
  if (m === 'live') {
    const demo = C.state.offerings.find(isDemo);
    return `<p class="testnote"><span class="badge hot">Live on ${esc(ACTIVE.label)}</span><span>Every figure here is read from the HALFSEC contracts${ACTIVE.testnet ? ', with test money' : ''}.${demo ? ` Listings named DEMO are HALFSEC demonstrations, not real companies (${ext(demo.docsURI, 'demo terms')}).` : ''}</span></p>`;
  }
  if (m === 'preview') return `<p class="testnote"><span class="badge warn">Preview</span><span>Sample listings. The HALFSEC contracts are not deployed on ${esc(ACTIVE.label)} yet, so nothing here can be bought.</span></p>`;
  if (m === 'error') return `<p class="testnote"><span class="badge warn">Offline</span><span>${esc(C.state.error)} This page shows nothing rather than guesses.</span></p>`;
  return `<p class="testnote"><span class="badge">Loading</span><span>Reading the HALFSEC contracts on ${esc(ACTIVE.label)}…</span></p>`;
}

// ── Running a transaction from a button: progress in the button, the outcome in a toast and a receipt ──
async function run(btn, ctx, fn, ok) {
  if (busy) return null;
  busy = true;
  const label = btn.textContent;
  const status = btn.closest('[data-flow]')?.querySelector('.txstatus');
  btn.disabled = true;
  const step = (t) => { btn.textContent = t; if (status) status.textContent = t; };
  try {
    const r = await fn(step);
    if (ok) ctx.toast(typeof ok === 'function' ? ok(r) : ok);
    return r;
  } catch (e) {
    console.error(e);
    ctx.toast(C.friendly(e), true);
    return null;
  } finally {
    busy = false;
    btn.disabled = false;
    btn.textContent = label;
    if (status) status.textContent = '';
  }
}

function receiptHtml(r, title, rows = []) {
  if (!r) return '';
  return `<div class="receipt" role="status"><span class="stat-label">${esc(title)}</span>
    <dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}<dt>Settled</dt><dd class="num up">${r.secs.toFixed(2)} s</dd><dt>Block</dt><dd class="num">${num(r.block, 0)}</dd><dt>Transaction</dt><dd>${txLink(r.hash, shortHash(r.hash))}</dd></dl></div>`;
}

// ── Gates: wallet, verification, test money ──
const COUNTRIES = [[840, 'United States'], [124, 'Canada'], [826, 'United Kingdom'], [372, 'Ireland'], [276, 'Germany'], [250, 'France'], [528, 'Netherlands'], [724, 'Spain'],
  [380, 'Italy'], [756, 'Switzerland'], [752, 'Sweden'], [208, 'Denmark'], [702, 'Singapore'], [344, 'Hong Kong'], [392, 'Japan'], [410, 'South Korea'], [36, 'Australia'],
  [554, 'New Zealand'], [356, 'India'], [784, 'United Arab Emirates'], [376, 'Israel'], [76, 'Brazil'], [484, 'Mexico'], [566, 'Nigeria'], [710, 'South Africa']];
const countryName = (code) => COUNTRIES.find(([c]) => c === code)?.[1] || `country ${code}`;
const countrySelect = (id, value = 840) => `<select class="input" id="${id}">${COUNTRIES.map(([c, n]) => `<option value="${c}" ${c === value ? 'selected' : ''}>${n}</option>`).join('')}</select>`;

function walletGate(ctx, why) {
  if (!C.hasWallet()) return { html: `<div class="gate"><h3>A browser wallet is needed</h3><p class="muted">${why} Install MetaMask, Rabby or another EVM wallet, then come back. Everything on this page is readable without one.</p></div>`, bind() {} };
  if (!C.me()) return { html: `<div class="gate"><h3>Sign in to continue</h3><p class="muted">${why}</p><button class="btn btn-acc big-btn" type="button" data-gate="connect">Sign in with your wallet</button></div>`, bind: (el) => el.querySelector('[data-gate="connect"]').addEventListener('click', ctx.connect) };
  if (!C.state.me) return { html: '<div class="gate"><p class="muted">Reading your wallet…</p></div>', bind() {} };
  return null;
}

function verifyGate(ctx, tier, onDone) {
  const me = C.state.me;
  const expired = me.expiresAt && me.expiresAt <= now();
  if (me.tier >= tier && !expired) return null;
  const accredited = tier >= 2;
  if (!me.selfOpen) return { html: `<div class="gate"><h3>${accredited ? 'Accredited investors only' : 'Verify to continue'}</h3><p class="muted">On ${esc(ACTIVE.label)} verification is done by HALFSEC's licensed identity partner. Your wallet is ${me.tier ? `verified as ${C.TIER_LABEL[me.tier].toLowerCase()}` : 'not verified'}.</p></div>`, bind() {} };
  return {
    html: `<div class="gate" data-flow><h3>${accredited ? 'Accredited investors only' : 'Verify your wallet'}</h3>
      <p class="muted">Only verified wallets can hold HALFSEC assets: Tempo's transfer allowlist (TIP-403) blocks every other wallet. On testnet you can verify yourself; on mainnet this step is a licensed identity provider.</p>
      <div class="field"><label for="v-country">Country of residence</label>${countrySelect('v-country', me.country || 840)}</div>
      <label class="check"><input type="checkbox" id="v-acc" ${accredited ? 'checked' : ''}> I am an accredited investor (self-declared, testnet only)</label>
      <button class="btn btn-acc big-btn" type="button" id="v-go">Verify on testnet</button>
      <p class="hint txstatus" aria-live="polite"></p>
      <p class="hint">Recorded on chain for 30 days. ${expired ? 'Your last check has expired.' : ''}</p></div>`,
    bind: (el) => el.querySelector('#v-go').addEventListener('click', async (e) => {
      const acc = el.querySelector('#v-acc').checked;
      if (accredited && !acc) return ctx.toast('This offering is for accredited investors only.', true);
      const r = await run(e.currentTarget, ctx, (s) => C.verifyInvestor(Number(el.querySelector('#v-country').value), acc, s), 'Verified on testnet. Your wallet is on the allowlist.');
      if (r) onDone();
    }),
  };
}

function fundsHtml(need) {
  const me = C.state.me;
  if (!me || me.usd >= need) return '';
  return `<div class="fundnote" data-flow><p class="hint">This wallet holds ${usd(me.usd)} pathUSD.${ACTIVE.faucet ? ' Tempo testnet gives free test money.' : ''}</p>${ACTIVE.faucet ? '<button class="btn" type="button" data-act="faucet">Get test money</button><p class="hint txstatus" aria-live="polite"></p>' : ''}</div>`;
}
function bindFunds(el, ctx, redraw) {
  el.querySelector('[data-act="faucet"]')?.addEventListener('click', async (e) => {
    const r = await run(e.currentTarget, ctx, (s) => { s('Asking the testnet faucet'); return C.faucet(); }, 'Added 1,000,000 test pathUSD (and AlphaUSD, BetaUSD, ThetaUSD) to your wallet.');
    if (r) redraw();
  });
}

// ── Hubs ──
export function renderAssets(main, ctx, filter = 'all') {
  document.title = 'Real assets | HALFSEC';
  const draw = () => {
    const all = offerings();
    const list = all.filter((o) => filter === 'all' || o.cls === filter);
    const raised = all.reduce((s, o) => s + o.raised, 0);
    const investors = live() ? new Set([...C.state.investors?.values() || []].flatMap((s) => [...s])).size : all.reduce((s, o) => s + (o.investors || 0), 0);
    const me = C.state.me;
    main.innerHTML = `
      <header class="page-head">
        <h1 class="page">Real assets<br><span>Owned by verified holders, settled in half a second.</span></h1>
        <div class="statrow">
          <div><span class="stat-label">Raised</span><span class="stat-value num">${usdC(raised)}</span></div>
          <div><span class="stat-label">Offerings</span><span class="stat-value num">${all.length}</span></div>
          <div><span class="stat-label">Investors</span><span class="stat-value num">${num(investors, 0)}</span></div>
          <div><span class="stat-label">Your status</span><span class="stat-value">${!C.me() ? 'Not signed in' : !me ? '…' : me.tier ? `<span class="up">${C.TIER_LABEL[me.tier]}</span>` : 'Not verified'}</span></div>
        </div>
      </header>
      ${modeNote()}
      <div class="filters" role="toolbar" aria-label="Asset type">
        ${[['all', 'All'], ...Object.entries(C.CLASS_LABEL)].map(([k, l]) => `<button class="chip" type="button" data-type="${k}" aria-pressed="${filter === k}">${l}</button>`).join('')}
      </div>
      <section class="mlist panel" aria-label="Real assets">
        <div class="mhead"><span>Asset</span><span>Price</span><span>Target yield</span><span>Term</span><span>Raised</span><span></span></div>
        ${list.map((o) => `
          <div class="mrow">
            <div class="mname">${glyph(o)}<div><a class="card-link" href="${o.href}"><b>${esc(o.name)}</b></a><span class="muted">${esc(o.classLabel)} · ${num(o.investors || 0, 0)} investor${o.investors === 1 ? '' : 's'}</span></div></div>
            <span class="num" data-l="Price">${usd(o.price)}</span>
            <span class="num up" data-l="Yield">${pctS(o.yieldPct)}</span>
            <span data-l="Term">${esc(termOf(o))}</span>
            <div data-l="Raised"><span class="num">${usdC(o.raised)} <span class="muted">of ${usdC(o.cap)}</span></span><div class="bar"><i style="width:${Math.min(100, (o.raised / o.cap) * 100)}%"></i></div></div>
            <a class="btn btn-sm" href="${o.href}">View</a>
          </div>`).join('') || `<div class="empty">${C.state.mode === 'loading' ? 'Reading the chain…' : 'No offerings of this type yet. <a href="#/launch">Launch one</a>.'}</div>`}
      </section>`;
    main.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.type; draw(); }));
  };
  draw();
  return { update: draw };
}

export function renderCredit(main, ctx) {
  document.title = 'Credit | HALFSEC';
  const draw = () => {
    const ps = pools();
    const funded = ps.reduce((s, p) => s + p.funded, 0), lent = ps.reduce((s, p) => s + (p.lent || 0), 0);
    const sched = ps.flatMap((p) => p.schedule || []).filter((x) => x !== 'due');
    main.innerHTML = `
      <header class="page-head">
        <h1 class="page">Credit<br><span>Lend to real borrowers. Every payment is on the record.</span></h1>
        <div class="statrow">
          <div><span class="stat-label">In pools</span><span class="stat-value num">${usdC(funded)}</span></div>
          <div><span class="stat-label">Lent out</span><span class="stat-value num">${usdC(lent)}</span></div>
          <div><span class="stat-label">Payments on time</span><span class="stat-value num">${sched.filter((x) => x === 'paid').length} of ${sched.length}</span></div>
          <div><span class="stat-label">Borrowers with a score</span><span class="stat-value num">${live() ? C.state.scores.length : 0}</span></div>
        </div>
      </header>
      ${modeNote()}
      <div class="pools">
        ${ps.map((p) => `
          <a class="pool panel" href="${p.href}">
            <div class="pool-top">${repaymentRing(p.schedule, 88)}<div><span class="badge">${esc(p.kindLabel)}</span>${p.tier >= 2 ? ' <span class="badge">Accredited</span>' : ''}<h2>${esc(p.name)}</h2><span class="muted">Managed by ${esc(managerOf(p))}</span></div></div>
            <dl class="kv"><dt>Borrowers pay</dt><dd class="num">${p.aprPct == null ? 'No loans yet' : pctS(p.aprPct) + ' APR'}</dd><dt>Lenders earn now</dt><dd class="num up">${pctS(p.netYieldPct)}</dd><dt>Lent out</dt><dd class="num">${pctS((p.utilization || 0) * 100)} of the pool</dd><dt>Funded</dt><dd class="num">${usdC(p.funded)} of ${usdC(p.cap)}</dd></dl>
            <div class="bar"><i style="width:${Math.min(100, (p.funded / p.cap) * 100)}%"></i></div>
          </a>`).join('') || `<div class="empty">${C.state.mode === 'loading' ? 'Reading the chain…' : 'No credit pools yet.'}</div>`}
      </div>
      <div class="split2">
        <section class="panel panel-pad" aria-labelledby="borrow-h" data-flow>
          <h2 id="borrow-h" class="sec">Borrow</h2>
          <p class="muted">Each pool's manager underwrites borrowers and offers terms on chain: amount, rate, schedule and any collateral, such as your real-asset tokens. Accept an offer to receive the money in about half a second.</p>
          ${borrowPanel()}
        </section>
        <section class="panel" aria-labelledby="score-h">
          <h2 id="score-h" class="sec panel-pad" style="padding-bottom:0">Credit scores</h2>
          <p class="muted panel-pad" style="padding-top:6px">From each borrower's record on HALFSEC: payments on time, loans repaid, raises completed. Defaults cut a score hard. Range 300 to 850.</p>
          ${scoreTable()}
        </section>
      </div>`;
    bindBorrow(main, ctx, draw);
  };
  draw();
  return { update: () => { if (!busy) draw(); } };
}

function borrowPanel() {
  if (!live()) return '<p class="hint">Loan offers appear here once the contracts are live on this network.</p>';
  if (!C.me()) return '<p class="hint">Sign in to see loan offers made to your wallet.</p>';
  const loans = C.state.me?.loans || [];
  if (!loans.length) return '<p class="hint">No loan offers for this wallet yet.</p>';
  return `<ul class="loanlist">${loans.map(loanItem).join('')}</ul><p class="hint txstatus" aria-live="polite"></p>`;
}
function loanItem(l) {
  const terms = `${usd(l.principalUsd, 0)} at ${pctS(l.aprPct)} APR, ${l.payments} payment${l.payments > 1 ? 's' : ''} every ${num(l.intervalDays, 0)} days${l.bullet ? ' (interest each time, principal at the end)' : ''}`;
  const act = l.status === 'offered' && l.offerExpiresAt > now() ? `<button class="btn btn-sm btn-acc" type="button" data-loan="accept" data-pool="${l.pool.address}" data-id="${l.id}">Accept</button>`
    : l.status === 'active' ? `<button class="btn btn-sm" type="button" data-loan="repay" data-pool="${l.pool.address}" data-id="${l.id}">Pay next</button> <button class="btn btn-sm" type="button" data-loan="payoff" data-pool="${l.pool.address}" data-id="${l.id}">Pay off</button>` : '';
  return `<li><div><b>${esc(l.pool.name)}</b><span class="muted">${terms}</span><span class="muted">${l.status === 'active' ? `${l.paid} of ${l.total} paid · next due ${dateOf(l.nextDueAt)} · ${usd(l.outstandingUsd)} left` : l.status === 'offered' ? `Offer expires ${dateOf(l.offerExpiresAt)}` : C.LOAN_STATUS[C.LOAN_STATUS.indexOf(l.status)]}</span></div><div class="loanact">${act}</div></li>`;
}
function bindBorrow(root, ctx, redraw) {
  root.querySelectorAll('[data-loan]').forEach((b) => b.addEventListener('click', async (e) => {
    const p = C.state.pools.find((x) => lc(x.address) === lc(b.dataset.pool));
    const id = Number(b.dataset.id), kind = b.dataset.loan;
    const fn = kind === 'accept' ? (s) => C.acceptLoan(p, id, s) : (s) => C.repayLoan(p, id, kind === 'payoff', s);
    const r = await run(e.currentTarget, ctx, fn, kind === 'accept' ? 'Loan accepted. The money is in your wallet.' : 'Payment made and recorded on your credit record.');
    if (r) redraw();
  }));
}

function scoreTable() {
  const rows = live() ? C.state.scores : [];
  if (!rows.length) return `<p class="hint panel-pad">${live() ? 'No borrowers yet.' : 'Scores appear once the contracts are live on this network.'}</p>`;
  return `<div class="tscroll"><table class="scores"><thead><tr><th>Borrower</th><th class="td-r">Score</th><th class="td-r">Paid on time</th><th class="td-r">Loans repaid</th><th class="td-r">Raises</th></tr></thead><tbody>
    ${rows.map((s) => `<tr><td>${addrLink(s.address, C.nameOf(s.address))}</td><td class="td-r num ${s.score >= 700 ? 'up' : s.score < 580 ? 'down' : ''}">${s.score}</td><td class="td-r num">${s.onTime} of ${s.onTime + s.late}${s.defaults ? ` <span class="down">· ${s.defaults} default${s.defaults > 1 ? 's' : ''}</span>` : ''}</td><td class="td-r num">${s.repaid}</td><td class="td-r num">${s.raises}</td></tr>`).join('')}
  </tbody></table></div>`;
}

// ── Asset detail ──
const RISKS = {
  invoice: ['A customer pays late or not at all, so payouts are smaller or later.', 'Concentration: a few large customers can owe most of the pool.', 'There is no market for the tokens; you hold them until maturity or redemption.'],
  note: ['Borrowers default and collateral sells for less than the loans.', 'Interest can stop if the issuer runs short of cash.', 'There is no market for the tokens; you hold them until maturity or redemption.'],
  estate: ['Vacancies and repairs reduce payouts.', 'Property values can fall.', 'Selling the property can take months; there is no market for the tokens meanwhile.'],
  royalty: ['Revenue usually falls as a catalog ages.', 'Platform payout rates can change.', 'Payouts depend on the issuer reporting and paying on time.'],
};

function buyingText(o) {
  if (o.sample) return `A sample ${esc(o.classLabel.toLowerCase())} listing by ${esc(issuerOf(o))}. On a deployed network this section is written from the offering's terms on chain.`;
  const succeeded = o.state === 'succeeded';
  const what = { invoice: 'an invoice-backed offering', note: 'a private credit note', estate: 'a real estate offering', royalty: 'a revenue-share offering' }[o.cls] || 'an offering';
  return `${esc(o.name)} is ${what} by <b>${esc(issuerOf(o))}</b>. Each token costs ${usd(o.price)}.
    ${o.state === 'open' ? `The raise succeeds if at least <b>${usdC(o.softCap)}</b> is committed by <b>${dateOf(o.closesAt)}</b>; if not, every investor gets a full refund. At most ${usdC(o.cap)} can be raised.` : succeeded ? `The raise succeeded with ${usdC(o.raised)} from ${num(o.investors, 0)} investor${o.investors === 1 ? '' : 's'}.` : 'The raise did not go ahead and every investor can take a full refund.'}
    Tokens are created only ${succeeded ? 'for' : 'after the raise succeeds, and only for'} verified wallets. The issuer targets ${pctS(o.yieldPct)} a year, paid as distributions; it is a target, not a promise.${o.maturity ? ` The offering matures on ${dateOf(o.maturity)}.` : ''}`;
}

function rulesList(o) {
  if (o.sample) return '';
  const policy = C.state.policies[o.tier];
  return `<h2 class="sec">What the contract enforces</h2><ul class="risks rules">
    <li>Only ${o.tier >= 2 ? 'accredited' : 'verified'} wallets can buy, hold or receive the token: Tempo transfer policy #${policy} (TIP-403).</li>
    <li>Your payment waits in the contract until the raise closes. You can cancel and take it back until 48 hours before the close.</li>
    <li>If less than ${usdC(o.softCap)} is committed, nothing is issued and everyone is refunded in full.</li>
    <li>The issuer receives the money only after the raise succeeds, less HALFSEC's ${num(o.feeBps / 100, 2)}% placement fee.</li>
    <li>The token supply is capped at exactly what was sold. A lost wallet's tokens can be moved to a new verified wallet by compliance.</li></ul>`;
}

function docsBlock(x) {
  if (x.sample || !x.docsURI) return '<p class="hint">Documents are linked here, with their fingerprint, on a deployed network.</p>';
  return `<dl class="kv cert"><dt>Documents</dt><dd>${ext(x.docsURI, 'Read the offering documents')}</dd><dt>Fingerprint</dt><dd class="addr" title="${esc(x.docsHash)}">${esc(shortHash(x.docsHash))}</dd><dt>Check</dt><dd class="doccheck" data-doc="${esc(x.docsURI)}" data-hash="${esc(x.docsHash)}">Checking the document against the chain…</dd></dl>`;
}
async function checkDocs(root) {
  for (const el of root.querySelectorAll('[data-doc]')) {
    const r = await C.checkDocument(el.dataset.doc, el.dataset.hash);
    el.innerHTML = r.ok ? '<span class="up">Matches the fingerprint on chain</span>' : r.reason === 'compared' ? '<span class="down">Does not match the fingerprint on chain</span>' : '<span class="muted">Could not fetch the document to compare</span>';
  }
}

function prefillAmt(o) {
  try {
    const p = JSON.parse(sessionStorage.getItem('halfsec.prefill') || 'null');
    sessionStorage.removeItem('halfsec.prefill');
    if (p && String(p.id) === String(o.id) && p.amt > 0) return Math.max(o.minTicket, p.amt);
  } catch { /* the default amount applies */ }
  return Math.max(o.minTicket, 500);
}

export function renderAsset(main, ctx, id) {
  const find = () => offerings().find((x) => String(x.id) === String(id));
  let amount = null, last = null;
  const draw = () => {
    const o = find();
    if (!o) { main.innerHTML = C.state.mode === 'loading' ? `${modeNote()}<div class="empty">Reading the chain…</div>` : '<div class="empty">That offering does not exist. <a href="#/assets">See all real assets</a>.</div>'; return; }
    document.title = `${o.name} | HALFSEC`;
    const prev = main.querySelector('#rwa-amt');
    if (prev) amount = prev.value;
    if (amount == null) amount = String(prefillAmt(o));
    main.innerHTML = `
      <a class="back" href="#/assets">← Real assets</a>
      <div class="token">
        <div class="stack">
          <section class="panel panel-pad">
            <div class="token-head">${glyph(o, 64, 'lg')}<div><h1>${esc(o.name)}</h1><span class="muted"><span class="badge">${esc(o.classLabel)}</span>${o.tier >= 2 ? ' <span class="badge">Accredited only</span>' : ''} ${STATE_BADGE[o.state] || ''} <span translate="no">${esc(o.symbol)}</span> · ${esc(issuerOf(o))}</span></div></div>
            <div class="token-stats">
              <div><span class="stat-label">Price</span><span class="stat-value num">${usd(o.price)}</span></div>
              <div><span class="stat-label">Target yield</span><span class="stat-value num up">${pctS(o.yieldPct)}</span></div>
              <div><span class="stat-label">Matures</span><span class="stat-value">${o.maturity ? dateOf(o.maturity) : 'Open-ended'}</span></div>
              <div><span class="stat-label">Investors</span><span class="stat-value num">${num(o.investors || 0, 0)}</span></div>
              <div><span class="stat-label">${o.state === 'open' ? 'Raise closes' : 'Raise'}</span><span class="stat-value num">${o.state === 'open' ? timeLeft(o.closesAt) : o.state === 'succeeded' ? 'Succeeded' : 'Refunds open'}</span></div>
            </div>
            <div class="raise"><span class="num">${usdC(o.raised)} committed of ${usdC(o.cap)}</span><div class="bar softbar" style="--soft:${Math.min(100, (o.softCap / o.cap) * 100)}%"><i style="width:${Math.min(100, (o.raised / o.cap) * 100)}%"></i></div><span class="hint">Succeeds at ${usdC(o.softCap)} · closes ${dateOf(o.closesAt)}</span></div>
          </section>
          <section class="panel panel-pad prose"><h2 class="sec">What you are buying</h2><p>${buyingText(o)}</p>${rulesList(o)}<h2 class="sec">What can go wrong</h2><ul class="risks">${(RISKS[o.cls] || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
          <section class="panel panel-pad" aria-labelledby="cert-h"><h2 id="cert-h" class="sec">Certificate</h2>
            <dl class="kv cert">
              <dt>Issuer</dt><dd>${o.issuer ? addrLink(o.issuer, issuerOf(o)) : esc(issuerOf(o))}${o.issuer && C.state.names.has(lc(o.issuer)) ? ' <span class="badge grad">Verified issuer</span>' : ''}</dd>
              <dt>Who can hold</dt><dd>${o.tier >= 2 ? 'Accredited' : 'Verified'} wallets on the Tempo allowlist${live() ? ` (policy #${C.state.policies[o.tier]})` : ''}</dd>
              <dt>Minimum</dt><dd class="num">${usd(o.minTicket)}</dd>
              ${o.token ? `<dt>Token</dt><dd>${addrLink(o.token)}</dd><dt>Contract</dt><dd>${addrLink(C.state.dep?.offerings)} · offering #${o.id}</dd>` : ''}
              ${o.launchLoan ? `<dt>Launch financing</dt><dd><a href="#/pool/${o.launchLoan.pool}">Loan #${o.launchLoan.loanId}</a>, repaid first from the proceeds</dd>` : ''}
            </dl>
            <h3 class="sub3">Documents</h3>${docsBlock(o)}
          </section>
        </div>
        <aside class="trade-box panel panel-pad" aria-label="Invest" id="tradebox">${tradeBox(o)}</aside>
      </div>
      ${modeNote()}`;
    bindTrade(main, ctx, o, draw, (r) => { last = r; });
    if (last) main.querySelector('#rwa-receipt')?.insertAdjacentHTML('beforeend', last);
    checkDocs(main);
  };

  function tradeBox(o) {
    if (o.sample) return '<h2 class="sec">Invest</h2><p class="muted">This is a sample listing. Investing opens once the HALFSEC contracts are live on this network.</p>';
    const g = walletGate(ctx, 'Real assets are open to verified wallets only.') || (o.state === 'open' && verifyGate(ctx, o.tier, draw));
    if (g) return g.html;
    const me = C.state.me;
    const pos = me.positions[o.id] || { tokens: 0n, paid: 0, settled: false };
    const held = me.holdings[o.id] || 0n;
    const mine = lc(o.issuer) === lc(me.address);
    const parts = [];
    if (o.isOpen && !mine) {
      parts.push(`<div data-flow><h2 class="sec">Invest at a fixed price</h2>
        <div class="field"><label for="rwa-amt">Amount</label><div class="input-row"><input class="input num" id="rwa-amt" inputmode="decimal" value="${esc(amount)}" autocomplete="off"><span class="unit">pathUSD</span></div></div>
        <div class="quote" id="rwa-quote"></div>
        <button class="btn btn-acc big-btn" type="button" id="rwa-buy">Invest in ${esc(o.symbol)}</button>
        <p class="hint txstatus" aria-live="polite"></p>
        <p class="hint">Your money can be lost. Read what you are buying and the documents first.</p></div>`);
      parts.push(fundsHtml(o.minTicket));
    } else if (o.state === 'open' && !o.canFinalize && !mine) {
      parts.push(`<h2 class="sec">Not open right now</h2><p class="muted">${o.sold >= o.maxTokens ? 'This raise is fully subscribed.' : now() < o.opensAt ? `Opens ${dateOf(o.opensAt)}.` : 'The raise window has ended.'}</p>`);
    }
    if (pos.tokens > 0n && !pos.settled) {
      const stateLine = o.state === 'open' ? (o.canCancel ? `You can cancel until ${dateOf(o.closesAt - C.CANCELLATION_CUTOFF)}.` : 'Cancellations are closed for the last 48 hours.') : '';
      parts.push(`<div class="mypos" data-flow><span class="stat-label">Your commitment</span><b class="num">${num(C.usdOf(pos.tokens), 4)} ${esc(o.symbol)}</b><span class="muted">for ${usd(pos.paid)} · ${stateLine}</span>
        ${o.state === 'open' && o.canCancel ? '<button class="btn big-btn" type="button" data-act="cancel">Cancel and take back my money</button>' : ''}
        ${o.state === 'succeeded' ? '<button class="btn btn-acc big-btn" type="button" data-act="claim">Receive my tokens</button>' : ''}
        ${o.state === 'failed' || o.state === 'cancelled' ? '<button class="btn btn-acc big-btn" type="button" data-act="refund">Take my refund</button>' : ''}
        <p class="hint txstatus" aria-live="polite"></p></div>`);
    }
    if (held > 0n) parts.push(`<div class="mypos"><span class="stat-label">You hold</span><b class="num">${num(C.usdOf(held), 4)} ${esc(o.symbol)}</b><span class="muted">in your wallet, ≈ ${usd(C.usdOf(held) * o.price)} at the offering price</span></div>`);
    if (o.canFinalize) parts.push(`<div data-flow><h2 class="sec">Close the raise</h2><p class="muted">The window has ended${o.sold >= o.maxTokens ? ' or it is fully subscribed' : ''}. Anyone can settle it: ${o.sold >= o.minTokens && o.sold > 0n ? 'it reached its minimum, so tokens will be issued.' : 'it missed its minimum, so everyone will be refunded.'}</p><button class="btn btn-acc big-btn" type="button" data-act="settle">Close the raise</button><p class="hint txstatus" aria-live="polite"></p></div>`);
    if (mine && o.state === 'succeeded' && !o.proceedsWithdrawn) parts.push(`<div data-flow><h2 class="sec">Your raise succeeded</h2><p class="muted">${usd(o.raised)} is ready, less the ${num(o.feeBps / 100, 2)}% placement fee${o.launchLoan ? ' and the launch loan, which is repaid first' : ''}.</p><button class="btn btn-acc big-btn" type="button" data-act="proceeds">Withdraw proceeds</button><p class="hint txstatus" aria-live="polite"></p></div>`);
    if (mine && o.state === 'open') parts.push('<p class="hint">You are the issuer of this offering. Investors see the invest panel here.</p>');
    return (parts.join('') || `<h2 class="sec">${o.state === 'succeeded' ? 'Raise succeeded' : 'Nothing to do'}</h2><p class="muted">${o.state === 'succeeded' ? 'This raise has closed and its tokens were issued.' : 'There is nothing for this wallet here.'}</p>`) + '<div id="rwa-receipt"></div>';
  }

  function bindTrade(root, ctx2, o, redraw, keep) {
    if (o.sample) return;
    const gateEl = root.querySelector('[data-gate]') || root.querySelector('#v-go');
    if (gateEl) { (walletGate(ctx2, '') || (o.state === 'open' && verifyGate(ctx2, o.tier, redraw)))?.bind(root.querySelector('#tradebox')); }
    bindFunds(root, ctx2, redraw);
    const amt = root.querySelector('#rwa-amt');
    if (amt) {
      const quote = () => {
        const v = Number(String(amt.value).replace(/[^0-9.]/g, '')) || 0;
        const tokens = v > 0 ? C.tokensFor(o, v) : 0n;
        const cost = C.costOf(o, tokens);
        root.querySelector('#rwa-quote').innerHTML = `<div><span>You receive</span><span class="num">${num(C.usdOf(tokens), 6)} ${esc(o.symbol)}</span></div><div><span>You pay</span><span class="num">${usd(C.usdOf(cost))}</span></div><div><span>Fee to you</span><span class="num">None</span></div><div><span>Settles in</span><span class="num">~0.5 s</span></div>`;
        return { v, tokens };
      };
      amt.addEventListener('input', () => { amount = amt.value; quote(); });
      quote();
      root.querySelector('#rwa-buy').addEventListener('click', async (e) => {
        const { v, tokens } = quote();
        if (v < o.minTicket && C.usdOf(o.remainingTokens) * o.price > o.minTicket) return ctx2.toast(`The minimum for ${o.symbol} is ${usd(o.minTicket)}`, true);
        if (tokens > o.remainingTokens) return ctx2.toast(`Only ${usd(C.usdOf(o.remainingTokens) * o.price)} is left in this raise`, true);
        if (C.state.me.usd < v) return ctx2.toast('Not enough pathUSD in this wallet.', true);
        const r = await run(e.currentTarget, ctx2, (s) => C.invest(o, v, s), (x) => `Invested ${usd(C.usdOf(x.cost))} in ${o.symbol}`);
        if (r) { keep(receiptHtml(r, 'Invested', [['Paid', `<span class="num">${usd(C.usdOf(r.cost))}</span>`], ['Tokens', `<span class="num">${num(C.usdOf(r.tokens), 6)} ${esc(o.symbol)}</span>`]])); redraw(); }
      });
    }
    const acts = { cancel: [C.cancelInvestment, 'Cancelled. Your money is back in your wallet.'], claim: [C.claimTokens, 'Your tokens are in your wallet.'], refund: [C.claimRefund, 'Refunded in full.'], settle: [C.settle, 'The raise is closed.'], proceeds: [C.withdrawProceeds, 'Proceeds sent to your wallet.'] };
    root.querySelectorAll('[data-act]').forEach((b) => {
      const a = acts[b.dataset.act];
      if (!a) return;
      b.addEventListener('click', async () => { const label = b.textContent; const r = await run(b, ctx2, (s) => a[0](o, s), a[1]); if (r) { keep(receiptHtml(r, label)); redraw(); } });
    });
  }

  draw();
  return { update: () => { if (!busy && document.activeElement?.id !== 'rwa-amt') draw(); } };
}

// ── Pool detail ──
export function renderPool(main, ctx, id) {
  const find = () => pools().find((x) => lc(x.id) === lc(id));
  let amount = '1000', last = null;
  const draw = () => {
    const p = find();
    if (!p) { main.innerHTML = C.state.mode === 'loading' ? `${modeNote()}<div class="empty">Reading the chain…</div>` : '<div class="empty">That pool does not exist. <a href="#/credit">See all pools</a>.</div>'; return; }
    document.title = `${p.name} | HALFSEC`;
    const prev = main.querySelector('#pool-amt');
    if (prev) amount = prev.value;
    const paid = p.schedule.filter((s) => s === 'paid').length, missed = p.schedule.filter((s) => s === 'missed').length;
    main.innerHTML = `
      <a class="back" href="#/credit">← Credit</a>
      <div class="token">
        <div class="stack">
          <section class="panel panel-pad pool-hero">
            <div class="ringbox">${repaymentRing(p.schedule, 200)}<div class="ringlabel"><b class="num">${paid}/${p.schedule.length}</b><span class="muted">payments made</span></div></div>
            <div><span class="badge">${esc(p.kindLabel)}</span>${p.paused ? ' <span class="badge warn">Paused</span>' : ''}<h1>${esc(p.name)}</h1><p class="muted">Managed by ${p.manager ? addrLink(p.manager, managerOf(p)) : esc(managerOf(p))}</p>
              <div class="token-stats three">
                <div><span class="stat-label">Borrowers pay</span><span class="stat-value num">${p.aprPct == null ? '–' : pctS(p.aprPct)}</span></div>
                <div><span class="stat-label">Lenders earn now</span><span class="stat-value num up">${pctS(p.netYieldPct)}</span></div>
                <div><span class="stat-label">Missed</span><span class="stat-value num ${missed ? 'down' : ''}">${missed}</span></div>
              </div>
              <div class="raise"><span class="num">${usdC(p.funded)} in the pool of ${usdC(p.cap)}</span><div class="bar"><i style="width:${Math.min(100, (p.funded / p.cap) * 100)}%"></i></div><span class="hint">${usdC(p.lent || 0)} lent out · ${usdC(p.idle || 0)} in cash${p.queued ? ` · ${p.queued} withdrawal${p.queued > 1 ? 's' : ''} queued` : ''}</span></div>
            </div>
          </section>
          <section class="panel panel-pad prose"><h2 class="sec">How lenders earn</h2>
            <p>Lenders deposit pathUSD and receive pool shares${p.symbol ? ` (<span translate="no">${esc(p.symbol)}</span>)` : ''}. Borrowers' interest raises the value of every share, released over 7 days so nobody can time a payment. “Lenders earn now” is today's run rate: the loan rate × the share of the pool lent out × what is left after fees${p.platformFeeBps != null ? ` (${num(p.platformFeeBps / 100, 2)}% HALFSEC, ${num(p.managerFeeBps / 100, 2)}% manager)` : ''}.</p>
            <p>To withdraw, ask for it; the pool pays queued withdrawals in order from its cash, at the share price of that moment.</p>
            <h2 class="sec">What can go wrong</h2><ul class="risks"><li>Borrowers miss payments; recoveries can take months and may be partial. A default is written off against the pool, after any profit still unlocking.</li><li>Withdrawals wait for repayments when the pool is fully lent out.</li><li>The manager decides who borrows and when a loan is in default. The contract enforces the schedule, not the quality of the loan.</li></ul>
          </section>
          <section class="panel" aria-labelledby="book-h"><h2 id="book-h" class="sec panel-pad" style="padding-bottom:0">Loan book</h2>${loanBook(p)}</section>
          <section class="panel panel-pad" aria-labelledby="pterms-h"><h2 id="pterms-h" class="sec">Terms</h2>
            <dl class="kv cert">${p.sample ? '<dt>Status</dt><dd>Sample pool</dd>' : `
              <dt>Who can lend</dt><dd>${p.tier >= 2 ? 'Accredited' : 'Verified'} wallets on the Tempo allowlist (policy #${C.state.policies[p.tier]})</dd>
              <dt>Minimum borrower score</dt><dd class="num">${p.minScore || 'None'}</dd>
              <dt>Late fee</dt><dd class="num">${num(p.lateFeeBps / 100, 2)}% of the late payment</dd>
              <dt>Grace, then default</dt><dd class="num">${num(p.graceDays, 1)} days, then ${num(p.defaultDays, 1)} days</dd>
              <dt>Share price</dt><dd class="num">${usd(p.sharePrice, 6)}</dd>
              <dt>Pool contract</dt><dd>${addrLink(p.address)}</dd><dt>Share token</dt><dd>${addrLink(p.share)}</dd>`}
            </dl><h3 class="sub3">Documents</h3>${docsBlock(p)}
          </section>
        </div>
        <aside class="trade-box panel panel-pad" aria-label="Lend" id="tradebox">${poolBox(p)}</aside>
      </div>
      ${modeNote()}`;
    bindPool(main, p);
    if (last) main.querySelector('#pool-receipt')?.insertAdjacentHTML('beforeend', last);
    checkDocs(main);
  };

  function poolBox(p) {
    if (p.sample) return '<h2 class="sec">Lend</h2><p class="muted">This is a sample pool. Lending opens once the HALFSEC contracts are live on this network.</p>';
    const g = walletGate(ctx, 'Credit pools are open to verified wallets only.') || verifyGate(ctx, p.tier, draw);
    if (g) return g.html;
    const me = C.state.me;
    const L = me.lending[lc(p.address)] || { shares: 0n, value: 0, pending: 0n, claimable: 0n, claimUsd: 0, room: 0 };
    return `<div data-flow><h2 class="sec">Lend to this pool</h2>
        <div class="field"><label for="pool-amt">Amount</label><div class="input-row"><input class="input num" id="pool-amt" inputmode="decimal" value="${esc(amount)}" autocomplete="off"><span class="unit">pathUSD</span></div></div>
        <div class="quote" id="pool-quote"></div>
        <button class="btn btn-acc big-btn" type="button" id="pool-fund" ${L.room > 0 ? '' : 'disabled'}>Lend</button>
        <p class="hint txstatus" aria-live="polite"></p>
        <p class="hint">${L.room > 0 ? `Room left in the pool: ${usd(L.room)}.` : p.paused ? 'The manager has paused new deposits.' : 'The pool is full.'} Lending can lose money.</p></div>
      ${fundsHtml(10)}
      ${L.shares > 0n || L.pending > 0n || L.claimable > 0n ? `<div class="mypos" data-flow><span class="stat-label">Your position</span><b class="num">${usd(L.value)}</b><span class="muted">${num(C.usdOf(L.shares), 6)} shares in your wallet${L.pending > 0n ? ` · ${num(C.usdOf(L.pending), 6)} queued to withdraw` : ''}${L.claimable > 0n ? ` · ${usd(L.claimUsd)} ready` : ''}</span>
        ${L.shares > 0n ? '<button class="btn big-btn" type="button" data-pact="request">Ask to withdraw everything</button>' : ''}
        ${L.pending > 0n ? '<button class="btn big-btn" type="button" data-pact="process">Process the withdrawal queue</button>' : ''}
        ${L.claimable > 0n ? `<button class="btn btn-acc big-btn" type="button" data-pact="claim">Withdraw ${usd(L.claimUsd)}</button>` : ''}
        <p class="hint txstatus" aria-live="polite"></p></div>` : ''}
      <div id="pool-receipt"></div>`;
  }

  function bindPool(root, p) {
    if (p.sample) return;
    const g = walletGate(ctx, '') || verifyGate(ctx, p.tier, draw);
    if (g) { g.bind(root.querySelector('#tradebox')); return; }
    bindFunds(root, ctx, draw);
    const me = C.state.me;
    const L = me.lending[lc(p.address)];
    const amt = root.querySelector('#pool-amt');
    const quote = () => {
      const v = Number(String(amt.value).replace(/[^0-9.]/g, '')) || 0;
      root.querySelector('#pool-quote').innerHTML = `<div><span>You receive</span><span class="num">≈ ${num(p.sharePrice ? v / p.sharePrice : 0, 6)} shares</span></div><div><span>Share price</span><span class="num">${usd(p.sharePrice, 6)}</span></div><div><span>Lenders earn now</span><span class="num up">${pctS(p.netYieldPct)}</span></div><div><span>Settles in</span><span class="num">~0.5 s</span></div>`;
      return v;
    };
    amt.addEventListener('input', () => { amount = amt.value; quote(); });
    quote();
    root.querySelector('#pool-fund').addEventListener('click', async (e) => {
      const v = quote();
      if (!(v > 0)) return ctx.toast('Enter an amount.', true);
      if (v > L.room) return ctx.toast(`Only ${usd(L.room)} of room is left in this pool`, true);
      if (me.usd < v) return ctx.toast('Not enough pathUSD in this wallet.', true);
      const r = await run(e.currentTarget, ctx, (s) => C.lend(p, v, s), `Lent ${usd(v)} to ${p.name}`);
      if (r) { last = receiptHtml(r, 'Lent', [['Amount', `<span class="num">${usd(v)}</span>`]]); draw(); }
    });
    const pacts = {
      request: [(s) => C.requestWithdrawal(p, L.shares, s), 'Withdrawal queued. It is paid in order from the pool\u2019s cash.'],
      process: [(s) => C.processQueue(p, s), 'The queue was processed as far as the pool\u2019s cash allows.'],
      claim: [(s) => C.claimWithdrawal(p, L.claimable, s), 'Withdrawn to your wallet.'],
    };
    root.querySelectorAll('[data-pact]').forEach((b) => b.addEventListener('click', async () => {
      const [fn, ok] = pacts[b.dataset.pact];
      const label = b.textContent;
      const r = await run(b, ctx, fn, ok);
      if (r) { last = receiptHtml(r, label); draw(); }
    }));
  }

  draw();
  return { update: () => { if (!busy && document.activeElement?.id !== 'pool-amt') draw(); } };
}

function loanBook(p) {
  if (p.sample) return '<p class="hint panel-pad">The loan book is read from the pool contract on a deployed network.</p>';
  if (!p.loans.length) return '<p class="hint panel-pad">No loans yet. The manager offers loans to verified borrowers; each one appears here.</p>';
  return `<div class="tscroll"><table><thead><tr><th>Loan</th><th>Borrower</th><th class="td-r">Amount</th><th class="td-r">APR</th><th class="td-r">Paid</th><th>Status</th></tr></thead><tbody>
    ${p.loans.map((l) => `<tr><td class="num">#${l.id}</td><td>${addrLink(l.borrower, C.nameOf(l.borrower))}</td><td class="td-r num">${usd(l.principalUsd, 0)}</td><td class="td-r num">${pctS(l.aprPct)}</td><td class="td-r num">${l.paid}/${l.total}${l.missed ? ` <span class="down">(${l.missed} missed)</span>` : ''}</td><td>${l.status === 'active' ? `Active · next ${dateOf(l.nextDueAt)}` : l.status === 'offered' ? 'Offered' : l.status[0].toUpperCase() + l.status.slice(1)}</td></tr>`).join('')}
  </tbody></table></div>`;
}

// ── The Pulse: every offering and credit pool on one live board (home) ──
const PULSE_TYPES = [['all', 'All'], ['invoice', 'Invoices'], ['note', 'Private credit'], ['estate', 'Real estate'], ['royalty', 'Revenue share'], ['pool', 'Credit pools']];
const PULSE_SORTS = [['closing', 'Closing soon'], ['yield', 'Highest yield'], ['raised', 'Most funded'], ['new', 'Newest']];
const pulse = { type: 'all', sort: 'closing', q: '' };
const SEARCH_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

function pulseRows() {
  const items = [
    ...offerings().map((o, i) => ({ pool: false, key: o.key, href: o.href, name: o.name, symbol: o.symbol, type: o.cls, label: o.classLabel, who: issuerOf(o), yld: o.yieldPct, yldNote: 'target', term: termOf(o), raised: o.raised, cap: o.cap, closes: o.state === 'open' ? o.closesAt : Infinity, state: o.state, token: o.token, o, order: o.id ?? i, tier: o.tier })),
    ...pools().map((p, i) => ({ pool: true, key: p.key, href: p.href, name: p.name, symbol: '', type: 'pool', label: p.kindLabel, who: managerOf(p), yld: p.aprPct, yldNote: 'loan APR', term: 'Withdraw any time', raised: p.funded, cap: p.cap, closes: Infinity, schedule: p.schedule, paused: p.paused, order: 1000 + i, tier: p.tier })),
  ];
  const q = pulse.q.trim().toLowerCase();
  const by = {
    closing: (a, b) => (a.closes - b.closes) || ((b.yld ?? 0) - (a.yld ?? 0)),
    yield: (a, b) => (b.yld ?? -1) - (a.yld ?? -1),
    raised: (a, b) => b.raised / b.cap - a.raised / a.cap,
    new: (a, b) => b.order - a.order,
  };
  return items
    .filter((r) => (pulse.type === 'all' || r.type === pulse.type) && (!q || `${r.name} ${r.symbol} ${r.who}`.toLowerCase().includes(q)))
    .sort(by[pulse.sort]);
}

function pulseRow(r, flash) {
  const full = r.raised >= r.cap;
  const art = r.pool ? `<span class="sigwrap s48">${repaymentRing(r.schedule || [], 48)}</span>` : glyph({ token: r.token, key: r.key, symbol: r.symbol });
  const closes = r.pool ? (r.paused ? 'Paused' : full ? '<span class="up">Full</span>' : 'Open')
    : r.state === 'succeeded' ? '<span class="up">Succeeded</span>' : r.state === 'failed' || r.state === 'cancelled' ? '<span class="down">Refunding</span>' : full ? '<span class="up">Funded</span>' : timeLeft(r.closes);
  const action = r.pool ? (full || r.paused ? 'View' : 'Lend') : r.state === 'open' && !full && r.closes > now() ? 'Invest' : 'View';
  return `<div class="prow${flash ? ' flash' : ''}">
    <div class="mname">${art}<div><a class="card-link" href="${r.href}"><b>${esc(r.name)}</b></a><span class="muted">${esc(r.who)}</span></div></div>
    <span class="ptype" data-l="Type"><span class="badge">${esc(r.label)}</span>${r.tier >= 2 ? '<span class="badge">Accredited</span>' : ''}</span>
    <span class="num up" data-l="Yield">${pctS(r.yld)} <small class="muted">${r.yld == null ? 'no loans yet' : r.yldNote}</small></span>
    <span data-l="Term">${esc(r.term)}</span>
    <div data-l="Raised"><span class="num">${usdC(r.raised)} <span class="muted">of ${usdC(r.cap)}</span></span><div class="bar"><i style="width:${Math.min(100, (r.raised / r.cap) * 100)}%"></i></div></div>
    <span class="num" data-l="Closes">${closes}</span>
    <a class="btn btn-sm" href="${r.href}">${action}</a>
  </div>`;
}

function pulseStats() {
  const os = offerings(), ps = pools();
  const raised = os.filter((o) => o.state === 'open' || o.state === 'succeeded').reduce((s, o) => s + o.raised, 0);
  const inPools = ps.reduce((s, p) => s + p.funded, 0);
  const open = os.filter((o) => o.isOpen).length + ps.filter((p) => !p.paused && p.funded < p.cap).length;
  const verified = live() ? C.state.verifiedWallets : os.reduce((s, o) => s + (o.investors || 0), 0);
  return `<div><span class="stat-label">Raised on HALFSEC</span><span class="stat-value num">${usdC(raised)}</span></div>
    <div><span class="stat-label">In credit pools</span><span class="stat-value num">${usdC(inPools)}</span></div>
    <div><span class="stat-label">Open now</span><span class="stat-value num">${open}</span></div>
    <div><span class="stat-label">${live() ? 'Verified wallets' : 'Investors'}</span><span class="stat-value num">${num(verified, 0)}</span></div>`;
}

const tlink = (t) => (t ? `<a href="${t.href}">${esc(t.name)}</a>` : '');
const money = (e) => (e.usd != null ? ` <b class="num">${usd(e.usd, e.usd < 100 ? 2 : 0)}</b>` : '');
function activityText(e, you) {
  if (e.lead) return `${tlink(e.target)} ${esc(e.verb)}${money(e)}`;
  return `${whoHtml(e.who, you)} ${esc(e.verb)}${money(e)}${e.target ? ` ${e.prep ? esc(e.prep) + ' ' : ''}${tlink(e.target)}` : ''}`;
}
function feedHtml() {
  if (!live()) return `<li class="muted">${C.state.mode === 'preview' ? 'Activity appears here, transaction by transaction, once the contracts are live on this network.' : C.state.mode === 'loading' ? 'Reading the chain…' : 'Activity is unavailable right now.'}</li>`;
  return C.state.activity.slice(0, 9).map((e) => `<li>${activityText(e)}<span class="muted">${e.at ? ago(e.at) : ''}${explorerTx(e.tx) ? ` · ${ext(explorerTx(e.tx), 'tx')}` : ''}</span></li>`).join('') || '<li class="muted">No activity yet.</li>';
}

export function renderPulse(el) {
  let seen = new Map(pulseRows().map((r) => [r.key, r.raised]));
  el.innerHTML = `
    <div class="board-head" id="board"><h2 class="sec">The Pulse</h2><span class="muted">Every offering and credit pool on HALFSEC, live.</span><span class="spacer"></span>
      <div class="search"><label for="search" class="visually-hidden">Search offerings</label>${SEARCH_ICON}<input id="search" type="search" placeholder="Search name, ticker or issuer…" autocomplete="off" spellcheck="false" value="${esc(pulse.q)}"></div>
    </div>
    <div class="statrow pulse-stats" id="pulse-stats">${pulseStats()}</div>
    <div class="filters" role="toolbar" aria-label="Offering type">
      ${PULSE_TYPES.map(([k, l]) => `<button class="chip" type="button" data-ptype="${k}" aria-pressed="${pulse.type === k}">${l}</button>`).join('')}
      <span class="spacer"></span>
      <label class="visually-hidden" for="psort">Sort offerings</label>
      <select class="input sort-select" id="psort">${PULSE_SORTS.map(([k, l]) => `<option value="${k}" ${pulse.sort === k ? 'selected' : ''}>Sort: ${l}</option>`).join('')}</select>
    </div>
    <div class="pulse-grid">
      <section class="plist panel" aria-label="Offerings and credit pools">
        <div class="phead"><span>Offering</span><span>Type</span><span>Yield</span><span>Term</span><span>Raised</span><span>Closes</span><span></span></div>
        <div id="plist-body"></div>
      </section>
      <aside class="pside">
        <section class="panel feed" aria-labelledby="feed-h"><div class="feed-head"><h3 id="feed-h">Live activity</h3>${live() ? '<span class="badge hot">On chain</span>' : '<span class="badge">Not live</span>'}</div><ul id="feed">${feedHtml()}</ul></section>
        <section class="panel panel-pad issuer-cta" aria-labelledby="cta-h"><h3 id="cta-h">Raising for your business?</h3><p class="muted">Tokenize invoices, a loan book, a property or a revenue share, or open a credit pool. Only verified investors can buy.</p><a class="btn btn-acc big-btn" href="#/launch">Launch an offering</a></section>
      </aside>
    </div>
    ${modeNote()}`;
  const draw = (flashKeys = new Set()) => {
    el.querySelector('#plist-body').innerHTML = pulseRows().map((r) => pulseRow(r, flashKeys.has(r.key))).join('') || `<div class="empty">${C.state.mode === 'loading' ? 'Reading the chain…' : offerings().length + pools().length ? 'No offerings match.' : 'Nothing is listed yet. <a href="#/launch">Launch the first offering</a>.'}</div>`;
  };
  draw();
  el.querySelector('#search').addEventListener('input', (e) => { pulse.q = e.target.value; draw(); });
  el.querySelectorAll('[data-ptype]').forEach((b) => b.addEventListener('click', () => {
    pulse.type = b.dataset.ptype;
    el.querySelectorAll('[data-ptype]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  el.querySelector('#psort').addEventListener('change', (e) => { pulse.sort = e.target.value; draw(); });
  return {
    update() {
      const rows = pulseRows();
      const flash = new Set(rows.filter((r) => seen.has(r.key) && seen.get(r.key) !== r.raised).map((r) => r.key));
      seen = new Map(rows.map((r) => [r.key, r.raised]));
      draw(flash);
      el.querySelector('#pulse-stats').innerHTML = pulseStats();
      el.querySelector('#feed').innerHTML = feedHtml();
      const head = el.querySelector('.feed-head .badge');
      if (head) { head.className = live() ? 'badge hot' : 'badge'; head.textContent = live() ? 'On chain' : 'Not live'; }
      const note = el.querySelector(':scope > .testnote');
      if (note) note.outerHTML = modeNote();
    },
  };
}

// The hero's featured offering and its raise over time (from Subscribed and SubscriptionCancelled events).
export function featured() {
  const os = offerings();
  return os.filter((o) => o.isOpen).sort((a, b) => a.closesAt - b.closesAt)[0] || os[0] || null;
}
export function raiseBars(o, n = 48) {
  if (!o) return [];
  if (o.sample) return Array.from({ length: n }, (_, i) => ({ h: Math.min(1, (o.raised / o.cap) * (0.35 + 0.65 * (i / (n - 1)) ** 1.6)), drop: false }));
  const flows = C.state.flows?.get(o.id) || [];
  const t0 = o.opensAt * 1000, t1 = Math.max(t0 + 1, Math.min(Date.now(), o.closesAt * 1000));
  const bars = [];
  let total = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const edge = t0 + ((t1 - t0) * (i + 1)) / n;
    let drop = false;
    while (j < flows.length && flows[j].at <= edge) { total += flows[j].usd; drop = drop || flows[j].usd < 0; j++; }
    bars.push({ h: o.cap ? Math.max(0, total) / o.cap : 0, drop });
  }
  return bars;
}

// ── Launch: a verified business lists an offering or opens a credit pool, on chain ──
const KINDS = [
  { id: 'invoice', cls: 0, label: 'Invoices or receivables', hint: 'Get paid now for invoices your customers owe you.' },
  { id: 'note', cls: 1, label: 'Private credit note', hint: 'Bundle loans you made into one note investors can buy.' },
  { id: 'estate', cls: 2, label: 'Real estate', hint: 'Split a property into units that share its rent.' },
  { id: 'royalty', cls: 3, label: 'Revenue or royalty share', hint: 'Sell a share of future revenue or royalties.' },
  { id: 'pool', cls: -1, label: 'Credit pool', hint: 'Let verified lenders fund loans you make to your borrowers.' },
];
const POOL_KIND_OPTIONS = C.POOL_KINDS.map((l, i) => [i, l]);
const draft = { kind: 'invoice', days: '30', poolKind: '0', score: '600', mgrFee: '10', lateFee: '2', grace: '5', defaultDays: '30' };
const toNum = (v) => Number(String(v ?? '').replace(/[,$%\s]/g, ''));
const toStr = (v) => String(v ?? '').trim();
const byteLen = (s) => new TextEncoder().encode(s).length;
let docFile = null; // { name, hash } of the document fingerprinted in this browser; the file is never uploaded

export function validateOffering(d, fileHash = docFile?.hash) {
  const pool = d.kind === 'pool';
  const e = {};
  const name = toStr(d.name);
  if (name.length < 3 || byteLen(name) > 64) e.name = 'Use 3 to 64 characters.';
  const sym = toStr(d.symbol).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,11}$/.test(sym)) e.symbol = 'Use 2 to 12 letters, digits or dashes.';
  if (!pool && (offerings().some((o) => o.symbol === sym))) e.symbol = 'That ticker is already taken.';
  if (!pool) {
    if (!(toNum(d.price) > 0 && toNum(d.price) <= 1_000_000)) e.price = 'Enter a price above $0.';
    if (!(toNum(d.yield) >= 0 && toNum(d.yield) <= 100)) e.yield = 'Enter a target yield from 0% to 100%.';
    if (!(toNum(d.cap) >= 100 && toNum(d.cap) <= 1e12)) e.cap = 'Enter at least $100.';
    if (!(toNum(d.soft) >= 0 && toNum(d.soft) <= toNum(d.cap))) e.soft = 'Enter an amount no more than the raise target.';
    if (!(toNum(d.min) >= 0 && toNum(d.min) <= toNum(d.cap))) e.min = 'Enter an amount no more than the raise target.';
    const days = toNum(d.days);
    if (!(Number.isInteger(days) && days >= 1 && days <= 180)) e.days = 'Enter a whole number of days from 1 to 180.';
    const m = d.maturity ? Date.parse(d.maturity) / 1000 : 0;
    if (d.kind !== 'estate' && !d.maturity) e.maturity = 'Pick the maturity date.';
    else if (d.maturity && !(m > now() + days * 86400)) e.maturity = 'Maturity must be after the raise closes.';
  } else {
    if (!(toNum(d.cap) >= 100 && toNum(d.cap) <= 1e12)) e.cap = 'Enter at least $100.';
    const s = toNum(d.score);
    if (!(Number.isInteger(s) && s >= 0 && s <= 850)) e.score = 'Enter a score from 0 to 850.';
    if (!(toNum(d.mgrFee) >= 0 && toNum(d.mgrFee) <= 20)) e.mgrFee = 'Enter 0% to 20%.';
    if (!(toNum(d.lateFee) >= 0 && toNum(d.lateFee) <= 10)) e.lateFee = 'Enter 0% to 10%.';
    if (!(toNum(d.grace) >= 0 && toNum(d.grace) <= 365)) e.grace = 'Enter 0 to 365 days.';
    if (!(toNum(d.defaultDays) >= 1 && toNum(d.defaultDays) >= toNum(d.grace))) e.defaultDays = 'Enter at least 1 day, and no less than the grace period.';
  }
  if (!/^https:\/\/\S+$/.test(toStr(d.docsURI))) e.docsURI = 'Enter the https link where the documents are published.';
  if (!fileHash) e.docFile = 'Choose the document file so its fingerprint can be recorded.';
  return e;
}

export function buildParams(d, fileHash, at = now()) {
  const pool = d.kind === 'pool';
  const tier = d.accredited ? 2 : 1;
  const base = { name: toStr(d.name), symbol: toStr(d.symbol).toUpperCase(), tier, docsHash: fileHash, docsURI: toStr(d.docsURI) };
  if (pool) {
    return { ...base, kind: Number(d.poolKind), depositCap: C.toRaw(toNum(d.cap)), minBorrowerScore: toNum(d.score), managerFeeBps: Math.round(toNum(d.mgrFee) * 100),
      lateFeeBps: Math.round(toNum(d.lateFee) * 100), gracePeriod: Math.round(toNum(d.grace) * 86400), defaultPeriod: Math.round(toNum(d.defaultDays) * 86400) };
  }
  const price = C.toRaw(toNum(d.price));
  const tokensFor = (usdAmt) => (C.toRaw(usdAmt) * C.ONE) / price;
  return {
    ...base, assetClass: KINDS.find((k) => k.id === d.kind).cls, opensAt: 0n, closesAt: BigInt(at + toNum(d.days) * 86400 - 120), // two minutes early, for clock skew against the 180-day limit
    maturity: d.maturity ? BigInt(Math.floor(Date.parse(d.maturity) / 1000)) : 0n, targetYieldBps: Math.round(toNum(d.yield) * 100),
    price, minTokens: tokensFor(toNum(d.soft)), maxTokens: tokensFor(toNum(d.cap)), minTicket: C.toRaw(toNum(d.min)),
  };
}

const fv = (k) => esc(draft[k] ?? '');
const ferr = (k) => `<p class="ferr" id="e-${k}"></p>`;
const textField = (k, label, ph, cls = '', extra = '') => `<div class="field ${cls}"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" name="${k}" value="${fv(k)}" placeholder="${esc(ph)}" autocomplete="off" aria-describedby="e-${k}" ${extra}>${ferr(k)}</div>`;
const numField = (k, label, unit, ph) => `<div class="field"><label for="f-${k}">${label}</label><div class="input-row"><input class="input num" id="f-${k}" name="${k}" inputmode="decimal" value="${fv(k)}" placeholder="${esc(ph)}" autocomplete="off" aria-describedby="e-${k}"><span class="unit">${unit}</span></div>${ferr(k)}</div>`;

function launchPreview(d = draft) {
  const pool = d.kind === 'pool';
  const k = KINDS.find((x) => x.id === d.kind);
  const name = toStr(d.name) || (pool ? 'Your credit pool' : 'Your offering');
  const sym = toStr(d.symbol).toUpperCase() || '??';
  const v = (key, fmt) => (toNum(d[key]) > 0 ? fmt(toNum(d[key])) : '<span class="muted">Not set</span>');
  const art = pool ? `<span class="sigwrap s64">${repaymentRing([], 64)}</span>` : sigWrap(name + sym, 64, `<span class="glyph lg">${esc(sym.slice(0, 2))}</span>`);
  return `<div class="lprev">${art}<div><b>${esc(name)}</b><span class="muted">${esc(k.label)} · <span translate="no">${esc(sym)}</span></span></div></div>
    <dl class="kv">${pool ? `<dt>Pool size</dt><dd class="num">${v('cap', usdC)}</dd><dt>Manager fee</dt><dd class="num">${num(toNum(d.mgrFee), 2)}% of interest</dd><dt>Borrowers need</dt><dd class="num">score ${toNum(d.score) || 'any'}</dd>`
    : `<dt>Target yield</dt><dd class="num up">${v('yield', pctS)}</dd><dt>Raise target</dt><dd class="num">${v('cap', usdC)}</dd><dt>Succeeds at</dt><dd class="num">${v('soft', usdC)}</dd><dt>Price</dt><dd class="num">${v('price', (n) => usd(n))}</dd><dt>Closes</dt><dd class="num">${toNum(d.days) ? `in ${toNum(d.days)} days` : 'Not set'}</dd>`}
    <dt>Who can invest</dt><dd>${d.accredited ? 'Accredited wallets' : 'Verified wallets'}</dd><dt>Documents</dt><dd>${docFile ? '<span class="up">Fingerprinted</span>' : '<span class="muted">Not chosen</span>'}</dd></dl>`;
}

export function renderLaunch(main, ctx) {
  document.title = 'Launch an offering | HALFSEC';
  const draw = () => {
    const k = KINDS.find((x) => x.id === draft.kind);
    const pool = k.id === 'pool';
    const g = live() ? walletGate(ctx, 'Offerings are launched by verified businesses only.') || issuerGate() : null;
    main.innerHTML = `
      <header class="page-head"><h1 class="page">Launch an offering<br><span>Raise from verified investors, settled in half a second.</span></h1></header>
      ${modeNote()}
      <div class="token launch">
        <form class="stack" id="lf" novalidate>
          <section class="panel panel-pad" aria-labelledby="l1"><h2 class="sec" id="l1">1. What are you raising against?</h2>
            <div class="kinds" role="radiogroup" aria-labelledby="l1">${KINDS.map((x) => `<label class="kind"><input type="radio" name="kind" value="${x.id}" ${x.id === k.id ? 'checked' : ''}><span><b>${x.label}</b><span class="muted">${x.hint}</span></span></label>`).join('')}</div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l2"><h2 class="sec" id="l2">2. The basics</h2>
            <div class="fgrid">
              ${textField('name', pool ? 'Pool name' : 'Offering name', pool ? 'e.g. Riverside Restaurant Loans…' : 'e.g. Riverside Invoices Q1…', 'span2', 'maxlength="64"')}
              ${textField('symbol', pool ? 'Share ticker' : 'Ticker', 'e.g. RIVQ1…', '', 'maxlength="12" autocapitalize="characters" spellcheck="false"')}
              ${pool ? `<div class="field"><label for="f-poolKind">Kind of credit</label><select class="input" id="f-poolKind" name="poolKind">${POOL_KIND_OPTIONS.map(([i, l]) => `<option value="${i}" ${String(draft.poolKind) === String(i) ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
            </div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l3"><h2 class="sec" id="l3">3. Terms</h2>
            <div class="fgrid">
              ${pool ? `${numField('cap', 'Pool size', 'USD', '250,000')}${numField('score', 'Minimum borrower score', 'of 850', '600')}${numField('mgrFee', 'Your manager fee', '% of interest', '10')}${numField('lateFee', 'Late fee', '%', '2')}${numField('grace', 'Grace period', 'days', '5')}${numField('defaultDays', 'Default after', 'days late', '30')}`
                : `${numField('price', 'Price per token', 'USD', '1.00')}${numField('yield', 'Target yield', '% a year', '9.5')}${numField('cap', 'Raise target', 'USD', '250,000')}${numField('soft', 'Minimum to succeed', 'USD', '50,000')}${numField('min', 'Minimum investment', 'USD', '100')}${numField('days', 'Raise closes in', 'days', '30')}
                  <div class="field"><label for="f-maturity">Matures on${k.id === 'estate' ? ' (optional)' : ''}</label><input class="input" type="date" id="f-maturity" name="maturity" value="${fv('maturity')}" aria-describedby="e-maturity">${ferr('maturity')}</div>`}
            </div>
            ${pool ? '<p class="hint">HALFSEC takes a platform fee on interest, set by the protocol. Borrowers who pay after the grace period count as late; after the default period you can declare a default.</p>' : '<p class="hint">If less than the minimum is committed by the close, nothing is issued and every investor is refunded. HALFSEC charges a placement fee on what you raise, taken when you withdraw.</p>'}
          </section>
          <section class="panel panel-pad" aria-labelledby="l4"><h2 class="sec" id="l4">4. Documents</h2>
            <p class="muted">Everything investors read lives in your ${pool ? 'pool' : 'offering'} documents. HALFSEC records their fingerprint on chain, so nobody can swap them later without it showing.</p>
            <div class="stack tight">
              ${textField('docsURI', 'Public link to the documents', 'https://…', '', 'inputmode="url" spellcheck="false"')}
              <div class="field"><label for="f-docFile">The same file, to fingerprint</label><input class="input" type="file" id="f-docFile" aria-describedby="e-docFile">${ferr('docFile')}<p class="hint" id="docfp">${docFile ? `Fingerprint of ${esc(docFile.name)}: <span class="addr">${esc(shortHash(docFile.hash))}</span>` : 'The file stays on your device; only its fingerprint is recorded.'}</p></div>
            </div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l5"><h2 class="sec" id="l5">5. Who can invest</h2>
            <div class="stack tight">
              <label class="check"><input type="checkbox" checked disabled> Verified wallets only, enforced by Tempo\u2019s transfer allowlist (TIP-403)</label>
              <label class="check"><input type="checkbox" name="accredited" ${draft.accredited ? 'checked' : ''}> Accredited investors only</label>
            </div>
          </section>
        </form>
        <aside class="trade-box panel panel-pad" aria-label="Preview and launch" id="tradebox">
          <h2 class="sec">Preview</h2>
          <div id="lpreview">${launchPreview()}</div>
          ${!live() ? '<p class="hint">Launching opens once the HALFSEC contracts are live on this network.</p>' : g ? g.html : `<div data-flow><button class="btn btn-acc big-btn" id="lgo" type="button">Launch ${pool ? 'pool' : 'offering'} on ${ACTIVE.testnet ? 'testnet' : 'Tempo'}</button><p class="hint txstatus" aria-live="polite"></p><p class="hint">Launching as <b>${esc(C.state.me.issuer.name)}</b>. One transaction creates the ${pool ? 'pool and its share token' : 'offering and its token'}.</p></div>`}
          ${pool ? '' : '<p class="hint">Launch costs can be financed by a <a href="#/credit">Launch now, pay later</a> pool.</p>'}
        </aside>
      </div>`;
    bindLaunch(g);
  };

  function issuerGate() {
    const me = C.state.me;
    if (me.issuer) return null;
    if (!me.selfOpen) return { html: `<div class="gate"><h3>Verify your business</h3><p class="muted">On ${esc(ACTIVE.label)} businesses are verified by HALFSEC's licensed identity partner before they can launch.</p></div>`, bind() {} };
    return {
      html: `<div class="gate" data-flow><h3>Verify your business</h3><p class="muted">Only verified businesses can launch. On testnet you can verify yourself; on mainnet this is a licensed check of the business and the people who control it.</p>
        <div class="field"><label for="b-name">Legal name</label><input class="input" id="b-name" maxlength="100" placeholder="e.g. Riverside Supply LLC…" autocomplete="organization"></div>
        <div class="field"><label for="b-country">Country</label>${countrySelect('b-country')}</div>
        <button class="btn btn-acc big-btn" type="button" id="b-go">Verify business on testnet</button><p class="hint txstatus" aria-live="polite"></p></div>`,
      bind: (el) => el.querySelector('#b-go').addEventListener('click', async (e) => {
        const name = el.querySelector('#b-name').value.trim();
        if (name.length < 2 || name.length > 100) return ctx.toast('Enter the legal name, 2 to 100 characters.', true);
        const r = await run(e.currentTarget, ctx, (s) => C.verifyIssuer(name, Number(el.querySelector('#b-country').value), s), `${name} is verified on testnet. You can launch.`);
        if (r) draw();
      }),
    };
  }

  function bindLaunch(g) {
    const form = main.querySelector('#lf');
    const preview = () => { main.querySelector('#lpreview').innerHTML = launchPreview(); };
    form.addEventListener('input', (e) => {
      const n = e.target.name;
      if (!n || n === 'kind') return;
      draft[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      preview();
      const errEl = main.querySelector(`#e-${n}`);
      if (errEl) errEl.textContent = '';
      e.target.removeAttribute('aria-invalid');
    });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'kind') { draft.kind = e.target.value; draw(); main.querySelector(`input[name="kind"][value="${draft.kind}"]`)?.focus(); return; }
      if (e.target.name) { draft[e.target.name] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; preview(); }
    });
    main.querySelector('#f-docFile').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        docFile = { name: f.name, hash: C.fingerprint(new Uint8Array(await f.arrayBuffer())) };
      } catch (err) {
        console.error(err);
        docFile = null;
        main.querySelector('#docfp').textContent = 'The file stays on your device; only its fingerprint is recorded.';
        main.querySelector('#e-docFile').textContent = 'This file could not be read. Choose it again.';
        preview();
        return;
      }
      main.querySelector('#docfp').innerHTML = `Fingerprint of ${esc(docFile.name)}: <span class="addr">${esc(shortHash(docFile.hash))}</span>`;
      main.querySelector('#e-docFile').textContent = '';
      preview();
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    if (g) { g.bind(main.querySelector('#tradebox')); return; }
    main.querySelector('#lgo')?.addEventListener('click', async (e) => {
      const errs = validateOffering(draft);
      form.querySelectorAll('.ferr').forEach((p) => { p.textContent = ''; });
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      const keys = Object.keys(errs);
      if (keys.length) {
        keys.forEach((key) => { const p = main.querySelector(`#e-${key}`); if (p) p.textContent = errs[key]; main.querySelector(`#f-${key}`)?.setAttribute('aria-invalid', 'true'); });
        const first = main.querySelector(`#f-${keys[0]}`);
        first?.focus({ preventScroll: true });
        first?.scrollIntoView({ block: 'center' });
        ctx.toast(`Fix ${keys.length} field${keys.length > 1 ? 's' : ''} to launch`, true);
        return;
      }
      const pool = draft.kind === 'pool';
      const params = buildParams(draft, docFile.hash);
      const r = await run(e.currentTarget, ctx, (s) => (pool ? C.createPool(params, s) : C.createOffering(params, s)), `${params.name} is live on the Pulse`);
      if (!r) return;
      const href = pool ? `#/pool/${r.address}` : `#/asset/${r.id}`;
      Object.keys(draft).forEach((key) => delete draft[key]);
      Object.assign(draft, { kind: 'invoice', days: '30', poolKind: '0', score: '600', mgrFee: '10', lateFee: '2', grace: '5', defaultDays: '30' });
      docFile = null;
      main.innerHTML = `
        <header class="page-head"><h1 class="page">Launched<br><span>${esc(params.name)} is on the Pulse.</span></h1></header>
        ${modeNote()}
        <section class="panel panel-pad launched" role="status">
          ${receiptHtml(r, pool ? 'Pool opened' : 'Offering created')}
          <div class="links"><a class="btn btn-acc" href="${href}">View your ${pool ? 'pool' : 'offering'}</a><a class="btn" href="#/">See it on the Pulse</a><a class="btn" href="#/launch">Launch another</a></div>
        </section>`;
      window.scrollTo(0, 0);
    });
  }

  draw();
  let gateKey = '';
  const key = () => `${C.state.mode}:${!!C.me()}:${!!C.state.me}:${!!C.state.me?.issuer}`;
  gateKey = key();
  return { update: () => { if (!busy && key() !== gateKey) { gateKey = key(); draw(); } } };
}

// ── Portfolio ──
export function renderPortfolio(main, ctx) {
  document.title = 'Portfolio | HALFSEC';
  const draw = () => {
    const head = '<header class="page-head"><h1 class="page">Portfolio<br><span>Your real assets, loans and receipts, read from the chain.</span></h1>';
    const g = !live() ? { html: '<div class="gate"><h3>Not live on this network</h3><p class="muted">Your portfolio reads the HALFSEC contracts, which are not deployed here yet.</p></div>' } : walletGate(ctx, 'See what this wallet holds on HALFSEC.');
    if (g) { main.innerHTML = `${head}</header>${modeNote()}<section class="panel panel-pad narrow">${g.html}</section>`; g.bind?.(main); return; }
    const me = C.state.me;
    const subs = C.state.offerings.filter((o) => me.positions[o.id]?.tokens > 0n && !me.positions[o.id].settled);
    const holds = C.state.offerings.filter((o) => me.holdings[o.id] > 0n);
    const lends = C.state.pools.filter((p) => { const L = me.lending[lc(p.address)]; return L && (L.shares > 0n || L.pending > 0n || L.claimable > 0n); });
    const mine = C.state.offerings.filter((o) => lc(o.issuer) === lc(me.address));
    const managed = C.state.pools.filter((p) => lc(p.manager) === lc(me.address));
    const committed = subs.reduce((s, o) => s + me.positions[o.id].paid, 0);
    const held = holds.reduce((s, o) => s + C.usdOf(me.holdings[o.id]) * o.price, 0);
    const lent = lends.reduce((s, p) => s + me.lending[lc(p.address)].value, 0);
    main.innerHTML = `${head}
        <p class="sub">${addrLink(me.address)} ${me.tier ? `<span class="badge grad">${C.TIER_LABEL[me.tier]}${me.expiresAt ? ` until ${dateOf(me.expiresAt)}` : ''}</span>` : '<span class="badge">Not verified</span>'} ${me.issuer ? `<span class="badge hot">Issuer: ${esc(me.issuer.name)}</span>` : ''} <span class="badge">Credit score ${me.score}</span> <button class="btn btn-sm" type="button" id="me-out">Sign out</button></p>
        <div class="statrow">
          <div><span class="stat-label">pathUSD</span><span class="stat-value num">${usd(me.usd)}</span></div>
          <div><span class="stat-label">Committed to raises</span><span class="stat-value num">${usd(committed)}</span></div>
          <div><span class="stat-label">Real assets held</span><span class="stat-value num">${usd(held)}</span></div>
          <div><span class="stat-label">Lent to pools</span><span class="stat-value num">${usd(lent)}</span></div>
        </div>
      </header>
      ${modeNote()}
      <div class="mebar" data-flow>${ACTIVE.faucet ? '<button class="btn" type="button" data-act="faucet">Get test money</button>' : ''}${!me.tier ? '<a class="btn" href="#/assets">Verify to invest</a>' : ''}<span class="hint txstatus" aria-live="polite"></span></div>
      <div class="board two">
        <div class="col"><div class="col-head"><h2>Positions</h2></div><div class="col-list">
          ${subs.map((o) => `<div class="card"><span class="sigwrap s48">${signature(seed(o.token), 48)}<span class="glyph">${esc(o.symbol.replace(/^DEMO-/, '').slice(0, 2))}</span></span><div class="card-main"><div class="card-title"><a class="card-link" href="${o.href}"><b>${esc(o.name)}</b></a><span>${o.state === 'open' ? 'Raise open' : o.state === 'succeeded' ? 'Tokens ready' : 'Refund ready'}</span></div><div class="card-meta"><span class="num">${usd(me.positions[o.id].paid)} committed</span><span class="num">${num(C.usdOf(me.positions[o.id].tokens), 4)} ${esc(o.symbol)}</span></div></div><div class="card-side"><a class="btn btn-sm" href="${o.href}">${o.state === 'open' ? 'Manage' : o.state === 'succeeded' ? 'Receive' : 'Refund'}</a></div></div>`).join('')}
          ${holds.map((o) => `<div class="card"><span class="sigwrap s48">${signature(seed(o.token), 48)}<span class="glyph">${esc(o.symbol.replace(/^DEMO-/, '').slice(0, 2))}</span></span><div class="card-main"><div class="card-title"><a class="card-link" href="${o.href}"><b>${esc(o.name)}</b></a><span>Held</span></div><div class="card-meta"><span class="num">${num(C.usdOf(me.holdings[o.id]), 4)} ${esc(o.symbol)}</span><span class="num">≈ ${usd(C.usdOf(me.holdings[o.id]) * o.price)}</span></div></div><div class="card-side"><span class="num up">${pctS(o.yieldPct)}</span></div></div>`).join('')}
          ${lends.map((p) => { const L = me.lending[lc(p.address)]; return `<div class="card"><span class="sigwrap s48">${repaymentRing(p.schedule, 48)}</span><div class="card-main"><div class="card-title"><a class="card-link" href="${p.href}"><b>${esc(p.name)}</b></a><span>${L.claimable > 0n ? 'Withdrawal ready' : L.pending > 0n ? 'Withdrawal queued' : 'Lending'}</span></div><div class="card-meta"><span class="num">${usd(L.value)}</span><span class="num">${num(C.usdOf(L.shares), 4)} shares</span></div></div><div class="card-side"><span class="num up">${pctS(p.netYieldPct)}</span></div></div>`; }).join('')}
          ${me.loans.length ? `<div class="col-head"><h2>Loans</h2></div><ul class="loanlist">${me.loans.map(loanItem).join('')}</ul>` : ''}
          ${subs.length || holds.length || lends.length || me.loans.length ? '' : '<div class="empty">Nothing yet. <a href="#/">Browse the Pulse</a>.</div>'}
        </div></div>
        <div class="col"><div class="col-head"><h2>Receipts</h2></div><div class="col-list">
          ${me.activity.slice(0, 14).map((e) => `<div class="card nogrid"><div class="card-main"><div class="card-title"><span class="rtext">${activityText(e, me.address)}</span></div><div class="card-meta"><span class="num">Block ${num(e.block, 0)}</span><span>${e.at ? ago(e.at) : ''}</span>${explorerTx(e.tx) ? ext(explorerTx(e.tx), 'View transaction') : ''}</div></div><div class="card-side">${e.usd != null ? `<span class="num">${usd(e.usd)}</span>` : ''}</div></div>`).join('') || '<div class="empty">Your HALFSEC transactions show here, each with a link to the chain.</div>'}
        </div></div>
      </div>
      ${mine.length || managed.length ? `<section class="col mine-list" aria-labelledby="mine-h"><div class="col-head"><h2 id="mine-h">Your listings</h2></div><div class="col-list">
        ${mine.map((o) => `<div class="card nogrid"><div class="card-main"><div class="card-title"><a class="card-link" href="${o.href}"><b>${esc(o.name)}</b></a><span>${o.state === 'open' ? `Closes in ${timeLeft(o.closesAt)}` : o.state === 'succeeded' ? (o.proceedsWithdrawn ? 'Proceeds withdrawn' : 'Proceeds ready') : 'Refunding'}</span></div><div class="card-meta"><span class="num">${usdC(o.raised)} of ${usdC(o.cap)}</span><span class="num">${num(o.investors, 0)} investors</span></div></div></div>`).join('')}
        ${managed.map((p) => `<div class="card nogrid"><div class="card-main"><div class="card-title"><a class="card-link" href="${p.href}"><b>${esc(p.name)}</b></a><span>Pool you manage</span></div><div class="card-meta"><span class="num">${usdC(p.funded)} of ${usdC(p.cap)}</span><span class="num">${p.loans.length} loans</span></div></div></div>`).join('')}
      </div></section>` : ''}
      ${me.loans.length ? '<p class="hint txstatus" aria-live="polite"></p>' : ''}`;
    main.querySelector('#me-out').addEventListener('click', ctx.signOut);
    bindFunds(main, ctx, draw);
    bindBorrow(main, ctx, draw);
  };
  draw();
  return { update: () => { if (!busy) draw(); } };
}

// ── Agents ──
export function renderAgents(main, ctx) {
  document.title = 'Agents | HALFSEC';
  const draw = () => {
    const me = C.state.me;
    const agentsPanel = !live() ? '<p class="hint">Agent wallets can be added once the contracts are live on this network.</p>'
      : !C.me() ? '<p class="hint">Sign in to add an agent wallet.</p>'
        : !me ? '<p class="hint">Reading your wallet…</p>'
          : !me.tier ? '<p class="hint">Verify your own wallet first; an agent invests under your verification.</p>'
            : `<div data-flow>${me.agents.length ? `<ul class="alist">${me.agents.map((a) => `<li>${addrLink(a)}</li>`).join('')}</ul>` : '<p class="hint">No agent wallets yet.</p>'}
              <div class="field"><label for="ag-addr">Agent wallet address</label><input class="input" id="ag-addr" placeholder="0x…" spellcheck="false" autocomplete="off"></div>
              <button class="btn btn-acc big-btn" type="button" id="ag-go">Add agent wallet</button><p class="hint txstatus" aria-live="polite"></p>
              <p class="hint">The agent gets your verification level until ${me.expiresAt ? dateOf(me.expiresAt) : 'your check expires'}, so it can buy only what you could. Up to 10 agents.</p></div>`;
    main.innerHTML = `
      <header class="page-head"><h1 class="page">Agents<br><span>Invest and borrow for the people who verified them.</span></h1></header>
      ${modeNote()}
      <div class="steps3">
        <section class="panel panel-pad"><span class="step-n">1</span><h2 class="sec">Act for a verified owner</h2><p class="muted">An agent wallet is registered by its owner on chain and inherits the owner's verification, so it can only buy what the owner could buy.</p></section>
        <section class="panel panel-pad"><span class="step-n">2</span><h2 class="sec">Work inside limits</h2><p class="muted">On Tempo the owner can also give an agent an access key with a spending limit, an expiry and a list of allowed calls. Never the main key.</p></section>
        <section class="panel panel-pad"><span class="step-n">3</span><h2 class="sec">Build a credit record</h2><p class="muted">Every payment a borrower makes on HALFSEC is recorded on chain, and the credit score is computed from that record by the registry contract.</p></section>
      </div>
      <div class="split2">
        <section class="panel panel-pad" aria-labelledby="can-h"><h2 class="sec" id="can-h">Your agent wallets</h2>${agentsPanel}
          <p class="hint">Agents can read everything here through <a href="llms.txt">llms.txt</a> and call the contracts directly.</p>
        </section>
        <section class="panel" aria-labelledby="ascore-h">
          <h2 id="ascore-h" class="sec panel-pad" style="padding-bottom:0">Credit scores</h2>
          <p class="muted panel-pad" style="padding-top:6px">Computed on chain from each borrower's repayment record.</p>
          ${scoreTable()}
        </section>
      </div>`;
    main.querySelector('#ag-go')?.addEventListener('click', async (e) => {
      const a = main.querySelector('#ag-addr').value.trim();
      if (!C.isAddress(a)) return ctx.toast('Enter a wallet address (0x followed by 40 hex characters).', true);
      const r = await run(e.currentTarget, ctx, (s) => C.registerAgent(a, s), 'Agent wallet added.');
      if (r) draw();
    });
  };
  draw();
  return { update: () => { if (!busy && document.activeElement?.id !== 'ag-addr') draw(); } };
}
