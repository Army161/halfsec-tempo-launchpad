// Real assets and credit (testnet preview). Every figure here is sample data with fake money.
import { signature, repaymentRing } from './ring.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = navigator.languages?.[0] || 'en-US';
const usd = (n, d = 2) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const usdC = (n) => (n >= 1e4 ? new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n) : usd(n, 0));
const num = (n, d = 2) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: d }).format(n);
const pctS = (n) => num(n, 1) + '%';
const hexOf = (s) => '0x' + Array.from(s).map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('').padEnd(40, '7').slice(0, 40);

export const TYPES = { invoice: 'Invoices', note: 'Private credit', estate: 'Real estate', royalty: 'Royalties' };

export const ASSETS = [
  { id: 'kfr', name: 'Kingfisher Receivables', symbol: 'KFR', type: 'invoice', issuer: 'Kingfisher Supply Co. (sample)', wrapper: 'Delaware series LLC, series 7 (test)', price: 1.0, yield: 9.8, term: '60 days', raised: 412_000, cap: 500_000, holders: 184, min: 100, deadline: 9,
    about: 'A pool of 212 unpaid invoices owed to a mid-size food distributor by grocery chains. Buyers fund the invoices today and are repaid when the grocers pay, usually within 60 days.',
    earn: 'A discount on each invoice, paid out when it is settled. Target 9.8% a year; actual return depends on when grocers pay.',
    risks: ['A grocer pays late or not at all; a reserve of 5% covers the first losses only.', 'Concentration: the three largest grocers owe 41% of the pool.', 'You cannot sell before maturity except to another verified holder.'],
    docs: ['Offering memorandum', 'Invoice tape (212 lines)', 'Servicer agreement', 'Legal opinion'] },
  { id: 'hcn', name: 'Harbor Credit Note 12M', symbol: 'HCN', type: 'note', issuer: 'Harbor Lending Partners (sample)', wrapper: 'Note issued by Harbor SPV I (test)', price: 1.02, yield: 11.2, term: '12 months', raised: 642_000, cap: 1_000_000, holders: 237, min: 250, deadline: 21,
    about: 'Senior secured loans to 38 small businesses, bundled into one note. Interest is paid monthly; principal at the end of 12 months.',
    earn: 'Monthly interest at a target 11.2% a year, from the borrowers\u2019 repayments.',
    risks: ['Borrowers default; collateral may sell for less than the loan.', 'Interest can stop if the note\u2019s cash reserve runs out.', 'Early exit only through the verified-holder market.'],
    docs: ['Note agreement', 'Loan tape (38 loans)', 'Collateral report', 'Audit letter'] },
  { id: 'od3', name: 'Ohio Duplex No. 3', symbol: 'OD3', type: 'estate', issuer: 'Sullivant Homes LLC (sample)', wrapper: 'Property LLC, units as membership interests (test)', price: 24.1, yield: 7.4, term: 'Open-ended', raised: 188_400, cap: 241_000, holders: 212, min: 24.1, deadline: 30,
    about: 'A fully rented two-unit home in Columbus, Ohio, split into 10,000 units. Rent is collected by a property manager and shared each month.',
    earn: 'Monthly rent after costs, a target 7.4% a year, plus any change in the home\u2019s value when it is sold.',
    risks: ['Vacancies and repairs reduce payouts.', 'Property values can fall.', 'The home may take months to sell when the LLC decides to exit.'],
    docs: ['Operating agreement', 'Appraisal', 'Leases (2)', 'Inspection report'] },
  { id: 'hwy', name: 'Hwy 29 South Royalties', symbol: 'H29', type: 'royalty', issuer: 'Independent artist catalog (sample)', wrapper: 'Royalty participation agreement (test)', price: 5.0, yield: 8.1, term: '10 years', raised: 41_000, cap: 120_000, holders: 96, min: 50, deadline: 14,
    about: 'A share of streaming and licensing income from an independent album, paid quarterly for ten years.',
    earn: 'Quarterly royalty payments; last year\u2019s income implies about 8.1% a year at today\u2019s price.',
    risks: ['Streaming income usually falls as an album ages.', 'Platform payout rates can change.', 'Payments depend on the distributor reporting on time.'],
    docs: ['Participation agreement', 'Royalty statements (24 months)', 'Rights confirmation'] },
  { id: 'gsc', name: 'Great Lakes Freight Invoices', symbol: 'GLF', type: 'invoice', issuer: 'Great Lakes Haulage (sample)', wrapper: 'Delaware series LLC, series 9 (test)', price: 1.0, yield: 10.4, term: '45 days', raised: 96_000, cap: 300_000, holders: 61, min: 100, deadline: 18,
    about: 'Invoices owed to a trucking company by shippers, funded early so the fleet can keep moving.',
    earn: 'A discount on each invoice; target 10.4% a year.',
    risks: ['Shippers pay late or dispute invoices.', 'Fuel costs can strain the issuer.', 'No early exit except to verified holders.'],
    docs: ['Offering memorandum', 'Invoice tape (88 lines)', 'Servicer agreement'] },
].map((a) => ({ ...a, address: hexOf(a.id + a.symbol) }));

export const POOLS = [
  { id: 'smb', name: 'Main Street Working Capital', borrower: '38 small businesses via Harbor Lending (sample)', kind: 'Lending pool', apy: 10.6, termMonths: 12, funded: 742_000, cap: 1_000_000,
    schedule: ['paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'paid', 'due', 'due', 'due'], profile: 'Senior secured, first-lien on equipment and receivables. Average loan $26,000.' },
  { id: 'rwa', name: 'Borrow Against Real Assets', borrower: 'Verified holders of HALFSEC real-asset tokens', kind: 'Collateral pool', apy: 7.2, termMonths: 6, funded: 318_000, cap: 600_000,
    schedule: ['paid', 'paid', 'paid', 'paid', 'due', 'due'], profile: 'Loans up to 50% of a real-asset token\u2019s value. Liquidation at 75%.' },
  { id: 'lnpl', name: 'Launch Now, Pay Later', borrower: 'Verified issuers with a HALFSEC credit score above 640', kind: 'Issuer credit', apy: 14.5, termMonths: 3, funded: 58_000, cap: 150_000,
    schedule: ['paid', 'missed', 'paid'], profile: 'Covers the cost of launching an offering, such as the legal wrapper, the audit and identity checks, up to $25,000. Repaid from the issuer\u2019s first raise. Higher risk, higher yield.' },
].map((p) => ({ ...p, address: hexOf(p.id + p.kind) }));

export const AGENT_SCORES = [
  { agent: 'tidewater.agent', score: 782, loans: 14, onTime: 14, limit: 5000 },
  { agent: 'fieldnote-bot', score: 731, loans: 9, onTime: 9, limit: 2500 },
  { agent: 'quarterback.ai', score: 664, loans: 6, onTime: 5, limit: 1000 },
  { agent: 'new-agent-0x51', score: 600, loans: 0, onTime: 0, limit: 100 },
];

// ── Local state (one viewer, this browser) ──
const KEY = 'halfsec.rwa.v1';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function persist(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be unavailable */ } }
const state = Object.assign({ verified: {}, positions: {}, funded: {}, receipts: [], offerings: [] }, load());
for (const o of state.offerings) {
  if (o.pool) { if (!POOLS.some((p) => p.id === o.id)) POOLS.push(o); }
  else if (!ASSETS.some((a) => a.id === o.id)) ASSETS.push(o);
}

export const isVerified = (addr) => !!(addr && state.verified[addr.toLowerCase()]);

function sigWrap(addr, size, inner = '') {
  return `<span class="sigwrap s${size}">${signature(addr, size)}${inner}</span>`;
}
function badge(type) { return `<span class="badge">${esc(TYPES[type] || type)}</span>`; }
export const testNote = '<p class="testnote"><span class="badge warn">Test</span> Sample assets and fake money on Tempo testnet. Real issuance needs licensed issuers, KYC and audited contracts.</p>';

// ── Hubs ──
export function renderAssets(main, ctx, filter = 'all') {
  document.title = 'Real assets | HALFSEC';
  const list = ASSETS.filter((a) => filter === 'all' || a.type === filter);
  const raised = ASSETS.reduce((s, a) => s + a.raised, 0);
  const holders = ASSETS.reduce((s, a) => s + a.holders, 0);
  main.innerHTML = `
    <header class="page-head">
      <h1 class="page">Real assets<br><span>Owned by verified holders, settled in half a second.</span></h1>
      <div class="statrow">
        <div><span class="stat-label">Raised</span><span class="stat-value num">${usdC(raised)}</span></div>
        <div><span class="stat-label">Assets</span><span class="stat-value num">${ASSETS.length}</span></div>
        <div><span class="stat-label">Verified holders</span><span class="stat-value num">${num(holders, 0)}</span></div>
        <div><span class="stat-label">Your status</span><span class="stat-value">${ctx.wallet() ? (isVerified(ctx.wallet().address) ? '<span class="up">Verified</span>' : 'Not verified') : 'No wallet'}</span></div>
      </div>
    </header>
    ${testNote}
    <div class="filters" role="toolbar" aria-label="Asset type">
      ${[['all', 'All'], ...Object.entries(TYPES)].map(([k, l]) => `<button class="chip" data-type="${k}" aria-pressed="${filter === k}">${l}</button>`).join('')}
    </div>
    <section class="mlist panel" aria-label="Real assets">
      <div class="mhead"><span>Asset</span><span>Price</span><span>Target yield</span><span>Term</span><span>Raised</span><span></span></div>
      ${list.map((a) => `
        <div class="mrow">
          <div class="mname">${sigWrap(a.address, 48, `<span class="glyph">${esc(a.symbol.slice(0, 2))}</span>`)}<div><a class="card-link" href="#/asset/${a.id}"><b>${esc(a.name)}</b></a><span class="muted">${esc(TYPES[a.type])} · ${num(a.holders, 0)} holders</span></div></div>
          <span class="num" data-l="Price">${usd(a.price)}</span>
          <span class="num up" data-l="Yield">${pctS(a.yield)}</span>
          <span data-l="Term">${esc(a.term)}</span>
          <div data-l="Raised"><span class="num">${usdC(a.raised)} <span class="muted">of ${usdC(a.cap)}</span></span><div class="bar"><i style="width:${Math.min(100, (a.raised / a.cap) * 100)}%"></i></div></div>
          <a class="btn btn-sm" href="#/asset/${a.id}">View</a>
        </div>`).join('') || '<div class="empty">No assets of this type yet.</div>'}
    </section>`;
  main.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => renderAssets(main, ctx, b.dataset.type)));
}

export function renderCredit(main, ctx) {
  document.title = 'Credit | HALFSEC';
  const w = ctx.wallet();
  const held = ASSETS.reduce((s, a) => s + (state.positions[a.id] || 0) * a.price, 0);
  main.innerHTML = `
    <header class="page-head">
      <h1 class="page">Credit<br><span>Lend to real borrowers. Borrow against what you hold.</span></h1>
      <div class="statrow">
        <div><span class="stat-label">In pools</span><span class="stat-value num">${usdC(POOLS.reduce((s, p) => s + p.funded, 0))}</span></div>
        <div><span class="stat-label">Payments on time</span><span class="stat-value num">${(() => { const all = POOLS.flatMap((p) => p.schedule.filter((x) => x !== 'due')); return all.filter((x) => x === 'paid').length + ' of ' + all.length; })()}</span></div>
        <div><span class="stat-label">Agents with a score</span><span class="stat-value num">${AGENT_SCORES.length}</span></div>
      </div>
    </header>
    ${testNote}
    <div class="pools">
      ${POOLS.map((p) => `
        <a class="pool panel" href="#/pool/${p.id}">
          <div class="pool-top">${repaymentRing(p.schedule, 88)}<div><span class="badge">${esc(p.kind)}</span><h2>${esc(p.name)}</h2><span class="muted">${esc(p.borrower)}</span></div></div>
          <dl class="kv"><dt>Target yield</dt><dd class="num up">${pctS(p.apy)}</dd><dt>Term</dt><dd class="num">${p.termMonths} months</dd><dt>Funded</dt><dd class="num">${usdC(p.funded)} of ${usdC(p.cap)}</dd><dt>Payments</dt><dd class="num">${p.schedule.filter((s) => s === 'paid').length} paid, ${p.schedule.filter((s) => s === 'missed').length} missed</dd></dl>
          <div class="bar"><i style="width:${(p.funded / p.cap) * 100}%"></i></div>
        </a>`).join('')}
    </div>
    <div class="split2">
      <section class="panel panel-pad" aria-labelledby="borrow-h">
        <h2 id="borrow-h" class="sec">Borrow against your real assets</h2>
        <p class="muted">Lock real-asset tokens and borrow up to 50% of their value in USD. Liquidation starts at 75%.</p>
        <dl class="kv"><dt>Your real assets</dt><dd class="num">${usd(held)}</dd><dt>You can borrow up to</dt><dd class="num">${usd(held * 0.5)}</dd><dt>Rate</dt><dd class="num">7.2% a year</dd></dl>
        <button class="btn btn-acc" id="borrow" ${held > 0 && w && isVerified(w.address) ? '' : 'disabled'}>Borrow (test)</button>
        <p class="hint">${!w ? 'Connect a wallet first.' : !isVerified(w.address) ? 'Verify your wallet on any real asset first.' : held ? 'Opens a test loan in your portfolio.' : 'Buy a real asset to use as collateral.'}</p>
      </section>
      <section class="panel" aria-labelledby="score-h">
        <h2 id="score-h" class="sec panel-pad" style="padding-bottom:0">Agent credit scores</h2>
        <p class="muted panel-pad" style="padding-top:6px">Built from each agent\u2019s repayment history on HALFSEC. Higher scores unlock bigger limits.</p>
        <div class="tscroll"><table><thead><tr><th>Agent</th><th class="td-r">Score</th><th class="td-r">Loans repaid</th><th class="td-r">Limit</th></tr></thead><tbody>
          ${AGENT_SCORES.map((s) => `<tr><td class="addr">${esc(s.agent)}</td><td class="td-r num ${s.score >= 700 ? 'up' : ''}">${s.score}</td><td class="td-r num">${s.onTime} of ${s.loans}</td><td class="td-r num">${usd(s.limit, 0)}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
    </div>`;
  main.querySelector('#borrow').addEventListener('click', () => {
    const amt = Math.floor(held * 0.5 * 100) / 100;
    state.receipts.unshift({ kind: 'Loan', name: 'Borrow against real assets', amount: amt, at: Date.now() });
    persist(state);
    ctx.toast(`Test loan of ${usd(amt)} opened against your real assets`);
    renderCredit(main, ctx);
  });
}

// ── Detail pages ──
function gate(ctx, onDone, who = 'investor') {
  const w = ctx.wallet();
  const issuer = who === 'issuer';
  if (!w) return { html: `<div class="gate"><h3>Sign in to ${issuer ? 'launch' : 'invest'}</h3><p class="muted">${issuer ? 'Offerings are launched by verified businesses only.' : 'Real assets and credit pools are open to verified wallets only.'}</p><button class="btn btn-acc big-btn" type="button" data-gate="connect">Sign in</button></div>`, bind: (el) => el.querySelector('[data-gate]').addEventListener('click', ctx.connect) };
  if (isVerified(w.address)) return null;
  const pass = () => { state.verified[w.address.toLowerCase()] = true; persist(state); ctx.toast(issuer ? 'Test business check passed: you can launch offerings' : 'Test verification passed: your wallet is on the allowlist'); onDone(); };
  if (issuer) return { html: `<div class="gate"><h3>Verify your business</h3><p class="muted">Only businesses that passed checks can launch. Investors still pass their own checks before they buy.</p><ol class="steps"><li>Confirm the business and the people who control it with a verification partner</li><li>Your wallet joins the issuer allowlist</li><li>Launch offerings and credit pools</li></ol><button class="btn btn-acc big-btn" type="button" data-gate="verify">Verify business (test)</button><p class="hint">In this preview the check passes at once. Live, it opens a licensed verification provider.</p></div>`, bind: (el) => el.querySelector('[data-gate]').addEventListener('click', pass) };
  return { html: `<div class="gate"><h3>Verify to invest</h3><p class="muted">Only wallets that passed identity checks can hold real assets or lend to pools. Tempo enforces it with a transfer allowlist, so an unverified wallet cannot receive it.</p><ol class="steps"><li>Confirm your identity with the issuer\u2019s verification partner</li><li>Your wallet joins the allowlist</li><li>Buy, hold and trade with other verified holders</li></ol><button class="btn btn-acc big-btn" type="button" data-gate="verify">Verify wallet (test)</button><p class="hint">In this preview the check passes at once. Live, it opens a licensed verification provider.</p></div>`, bind: (el) => el.querySelector('[data-gate]').addEventListener('click', pass) };
}

function receipt(r) {
  return `<div class="receipt" role="status"><span class="stat-label">Receipt</span><b class="num">${usd(r.amount)}</b>
    <dl class="kv"><dt>${r.kind === 'Funded' ? 'Pool' : 'Asset'}</dt><dd>${esc(r.name)}</dd>${r.units ? `<dt>Units</dt><dd class="num">${num(r.units, 4)}</dd>` : ''}<dt>Settled</dt><dd class="num up">${r.secs.toFixed(2)} s</dd><dt>Fee</dt><dd class="num">${usd(r.fee)}</dd><dt>Block</dt><dd class="num">${num(r.block, 0)}</dd></dl></div>`;
}

function prefillAmt(a) {
  try {
    const p = JSON.parse(sessionStorage.getItem('halfsec.prefill') || 'null');
    sessionStorage.removeItem('halfsec.prefill');
    if (p && p.id === a.id && p.amt > 0) return Math.max(a.min, p.amt);
  } catch {}
  return Math.max(a.min, 500);
}

export function renderAsset(main, ctx, id) {
  const a = ASSETS.find((x) => x.id === id);
  if (!a) { main.innerHTML = '<div class="empty">That asset does not exist. <a href="#/assets">See all real assets</a>.</div>'; return; }
  document.title = `${a.name} | HALFSEC`;
  const draw = () => {
    const g = gate(ctx, draw);
    const pos = state.positions[a.id] || 0;
    main.innerHTML = `
      <a class="back" href="#/assets">← Real assets</a>
      <div class="token">
        <div class="stack">
          <section class="panel panel-pad">
            <div class="token-head">${sigWrap(a.address, 64, `<span class="glyph lg">${esc(a.symbol.slice(0, 2))}</span>`)}<div><h1>${esc(a.name)}</h1><span class="muted">${badge(a.type)}${a.mine ? ' <span class="badge warn">Your test listing</span>' : ''} <span translate="no">${esc(a.symbol)}</span> · ${esc(a.issuer)}</span></div></div>
            <div class="token-stats">
              <div><span class="stat-label">Price</span><span class="stat-value num">${usd(a.price)}</span></div>
              <div><span class="stat-label">Target yield</span><span class="stat-value num up">${pctS(a.yield)}</span></div>
              <div><span class="stat-label">Term</span><span class="stat-value">${esc(a.term)}</span></div>
              <div><span class="stat-label">Verified holders</span><span class="stat-value num">${num(a.holders, 0)}</span></div>
              <div><span class="stat-label">Raise closes</span><span class="stat-value num">${a.deadline} days</span></div>
            </div>
            <div class="raise"><span class="num">${usdC(a.raised)} raised of ${usdC(a.cap)}</span><div class="bar"><i style="width:${Math.min(100, (a.raised / a.cap) * 100)}%"></i></div></div>
          </section>
          <section class="panel panel-pad prose"><h2 class="sec">What it is</h2><p>${esc(a.about)}</p><h2 class="sec">What you earn</h2><p>${esc(a.earn)}</p><h2 class="sec">What can go wrong</h2><ul class="risks">${a.risks.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>
          <section class="panel panel-pad" aria-labelledby="cert-h"><h2 id="cert-h" class="sec">Certificate</h2>
            <dl class="kv cert"><dt>Issuer</dt><dd>${esc(a.issuer)}</dd><dt>Legal wrapper</dt><dd>${esc(a.wrapper)}</dd><dt>Who can hold</dt><dd>Verified wallets on the Tempo allowlist (TIP-403)</dd><dt>Minimum</dt><dd class="num">${usd(a.min)}</dd><dt>Token address</dt><dd class="addr">${a.address}</dd></dl>
            <h3 class="sub3">Documents</h3><ul class="docs">${a.docs.map((d) => `<li><span>${esc(d)}</span><span class="badge warn">Sample</span></li>`).join('')}</ul>
          </section>
        </div>
        <aside class="trade-box panel panel-pad" aria-label="Invest">
          ${g ? g.html : `
            <h2 class="sec">Buy at a fixed price</h2>
            <div class="field"><label for="rwa-amt">Amount</label><div class="input-row"><input class="input num" id="rwa-amt" inputmode="decimal" value="${prefillAmt(a)}" autocomplete="off"><span class="unit">USD</span></div></div>
            <div class="quote" id="rwa-quote"></div>
            <p class="hint">Your money can be lost. Read “What can go wrong” and the documents before buying.</p>
            <button class="btn btn-acc big-btn" id="rwa-buy">Buy ${esc(a.symbol)}</button>
            <div id="rwa-receipt"></div>
            ${pos ? `<p class="hint">You hold <span class="num">${num(pos, 4)}</span> ${esc(a.symbol)} (≈ ${usd(pos * a.price)}).</p>` : ''}`}
        </aside>
      </div>
      ${testNote}`;
    if (g) return g.bind(main);
    const amtEl = main.querySelector('#rwa-amt');
    const quote = () => {
      const v = Number(amtEl.value) || 0, fee = Math.max(0.02, v * 0.002), units = Math.max(0, (v - fee) / a.price);
      main.querySelector('#rwa-quote').innerHTML = `<div><span>You receive</span><span class="num">${num(units, 4)} ${esc(a.symbol)}</span></div><div><span>Fee (0.2%)</span><span class="num">${usd(fee)}</span></div><div><span>Settles in</span><span class="num">~0.5 s</span></div>`;
      return { v, fee, units };
    };
    amtEl.addEventListener('input', quote);
    quote();
    main.querySelector('#rwa-buy').addEventListener('click', () => {
      const { v, fee, units } = quote();
      if (v < a.min) return ctx.toast(`The minimum for ${a.symbol} is ${usd(a.min)}`, true);
      if (v > 100000) return ctx.toast('Test purchases are capped at $100,000', true);
      const left = a.cap - a.raised;
      if (left <= 0) return ctx.toast(`${a.symbol} is fully funded`, true);
      if (v > left) return ctx.toast(`Only ${usd(left)} is left in this raise`, true);
      if (!(state.positions[a.id] > 0)) a.holders += 1;
      a.raised += v;
      state.positions[a.id] = (state.positions[a.id] || 0) + units;
      const r = { kind: 'Bought', name: a.name, amount: v, units, fee, secs: 0.4 + Math.random() * 0.15, block: ctx.block() };
      state.receipts.unshift({ ...r, at: Date.now() });
      state.receipts = state.receipts.slice(0, 30);
      persist(state);
      main.querySelector('#rwa-receipt').innerHTML = receipt(r);
      ctx.toast(`Bought ${num(units, 2)} ${a.symbol} (test)`);
    });
  };
  draw();
}

export function renderPool(main, ctx, id) {
  const p = POOLS.find((x) => x.id === id);
  if (!p) { main.innerHTML = '<div class="empty">That pool does not exist. <a href="#/credit">See all pools</a>.</div>'; return; }
  document.title = `${p.name} | HALFSEC`;
  const draw = () => {
    const g = gate(ctx, draw);
    const mine = state.funded[p.id] || 0;
    const paid = p.schedule.filter((s) => s === 'paid').length, missed = p.schedule.filter((s) => s === 'missed').length;
    main.innerHTML = `
      <a class="back" href="#/credit">← Credit</a>
      <div class="token">
        <div class="stack">
          <section class="panel panel-pad pool-hero">
            <div class="ringbox">${repaymentRing(p.schedule, 200)}<div class="ringlabel"><b class="num">${paid}/${p.schedule.length}</b><span class="muted">payments made</span></div></div>
            <div><span class="badge">${esc(p.kind)}</span>${p.mine ? ' <span class="badge warn">Your test listing</span>' : ''}<h1>${esc(p.name)}</h1><p class="muted">${esc(p.borrower)}</p>
              <div class="token-stats three">
                <div><span class="stat-label">Target yield</span><span class="stat-value num up">${pctS(p.apy)}</span></div>
                <div><span class="stat-label">Term</span><span class="stat-value num">${p.termMonths} mo</span></div>
                <div><span class="stat-label">Missed</span><span class="stat-value num ${missed ? 'down' : ''}">${missed}</span></div>
              </div>
              <div class="raise"><span class="num">${usdC(p.funded)} funded of ${usdC(p.cap)}</span><div class="bar"><i style="width:${(p.funded / p.cap) * 100}%"></i></div></div>
            </div>
          </section>
          <section class="panel panel-pad prose"><h2 class="sec">Borrowers</h2><p>${esc(p.profile)}</p><h2 class="sec">What can go wrong</h2><ul class="risks">${(p.risks || ['Borrowers miss payments; recoveries can take months and may be partial.', 'Withdrawals wait for repayments if the pool is fully lent out.', 'Yield is a target, not a promise.']).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
            <h2 class="sec">Repayment schedule</h2><ol class="sched">${p.schedule.map((s, i) => `<li><span>Payment ${i + 1}</span><span class="${s === 'paid' ? 'up' : s === 'missed' ? 'down' : 'muted'}">${s === 'paid' ? 'Paid on time' : s === 'missed' ? 'Missed' : 'Due'}</span></li>`).join('')}</ol></section>
        </div>
        <aside class="trade-box panel panel-pad" aria-label="Fund">
          ${g ? g.html : `
            <h2 class="sec">Fund this pool</h2>
            <div class="field"><label for="pool-amt">Amount</label><div class="input-row"><input class="input num" id="pool-amt" inputmode="decimal" value="1000" autocomplete="off"><span class="unit">USD</span></div></div>
            <div class="quote"><div><span>Target yield</span><span class="num up">${pctS(p.apy)}</span></div><div><span>Paid</span><span>Monthly</span></div><div><span>Settles in</span><span class="num">~0.5 s</span></div></div>
            <p class="hint">Lending can lose money. Withdrawals depend on repayments.</p>
            <button class="btn btn-acc big-btn" id="pool-fund">Fund pool</button>
            ${mine ? `<button class="btn big-btn" id="pool-out">Withdraw ${usd(mine)}</button>` : ''}
            <div id="pool-receipt"></div>`}
        </aside>
      </div>
      ${testNote}`;
    if (g) return g.bind(main);
    main.querySelector('#pool-fund').addEventListener('click', () => {
      const v = Number(main.querySelector('#pool-amt').value) || 0;
      if (v < 10 || v > 100000) return ctx.toast('Enter between $10 and $100,000', true);
      const left = p.cap - p.funded;
      if (left <= 0) return ctx.toast('This pool is fully funded', true);
      if (v > left) return ctx.toast(`Only ${usd(left)} of room is left in this pool`, true);
      p.funded += v;
      state.funded[p.id] = (state.funded[p.id] || 0) + v;
      const r = { kind: 'Funded', name: p.name, amount: v, fee: 0.02, secs: 0.4 + Math.random() * 0.15, block: ctx.block() };
      state.receipts.unshift({ ...r, at: Date.now() });
      persist(state);
      ctx.toast(`Funded ${usd(v)} (test)`);
      draw();
      main.querySelector('#pool-receipt').innerHTML = receipt(r);
    });
    main.querySelector('#pool-out')?.addEventListener('click', () => { const v = state.funded[p.id]; delete state.funded[p.id]; p.funded = Math.max(0, p.funded - v); persist(state); ctx.toast(`Withdrew ${usd(v)} (test)`); draw(); });
  };
  draw();
}

// ── Portfolio section ──
export function portfolioSection() {
  const assets = ASSETS.filter((a) => state.positions[a.id] > 0);
  const pools = POOLS.filter((p) => state.funded[p.id] > 0);
  return `
    <div class="board two">
      <div class="col"><div class="col-head"><h2>Real assets and credit</h2></div><div class="col-list">
        ${assets.map((a) => `<div class="card"><span class="sigwrap s48">${signature(a.address, 48)}<span class="glyph">${esc(a.symbol.slice(0, 2))}</span></span><div class="card-main"><div class="card-title"><a class="card-link" href="#/asset/${a.id}"><b>${esc(a.name)}</b></a><span>${esc(a.symbol)}</span></div><div class="card-meta"><span class="num">${num(state.positions[a.id], 4)} units</span><span class="num">≈ ${usd(state.positions[a.id] * a.price)}</span></div></div><div class="card-side"><span class="num up">${pctS(a.yield)}</span></div></div>`).join('')}
        ${pools.map((p) => `<div class="card"><span class="sigwrap s48">${repaymentRing(p.schedule, 48)}</span><div class="card-main"><div class="card-title"><a class="card-link" href="#/pool/${p.id}"><b>${esc(p.name)}</b></a></div><div class="card-meta"><span class="num">${usd(state.funded[p.id])} lent</span></div></div><div class="card-side"><span class="num up">${pctS(p.apy)}</span></div></div>`).join('')}
        ${assets.length || pools.length ? '' : '<div class="empty">No real assets or loans yet. <a href="#/assets">Browse real assets</a>.</div>'}
      </div></div>
      <div class="col"><div class="col-head"><h2>Receipts</h2></div><div class="col-list">
        ${state.receipts.slice(0, 12).map((r) => `<div class="card nogrid"><div class="card-main"><div class="card-title"><b>${esc(r.kind)}</b><span>${esc(r.name)}</span></div><div class="card-meta">${r.secs ? `<span class="num up">Settled in ${r.secs.toFixed(2)} s</span>` : ''}${r.block ? `<span class="num">Block ${num(r.block, 0)}</span>` : ''}</div></div><div class="card-side"><span class="num">${usd(r.amount)}</span></div></div>`).join('') || '<div class="empty">Receipts for your real-asset and credit trades show here.</div>'}
      </div></div>
    </div>`;
}

// ── Live activity: investments by sample wallets, simulated in test mode ──
const activity = [];
const AMOUNTS = [100, 250, 500, 1000, 1500, 2400, 5000, 10000];
const fakeAddr = () => '0x' + Array.from({ length: 40 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

export function simulateInvestment(at = Date.now()) {
  const open = [
    ...ASSETS.filter((a) => a.raised < a.cap).map((x) => ({ pool: false, x })),
    ...POOLS.filter((p) => p.funded < p.cap).map((x) => ({ pool: true, x })),
  ];
  if (!open.length) return null;
  const { pool, x } = open[Math.floor(Math.random() * open.length)];
  const left = pool ? x.cap - x.funded : x.cap - x.raised;
  const amount = Math.min(left, Math.max(pool ? 10 : x.min, AMOUNTS[Math.floor(Math.random() * AMOUNTS.length)]));
  if (pool) x.funded += amount;
  else { x.raised += amount; if (Math.random() < 0.6) x.holders += 1; }
  const e = { id: x.id, pool, name: x.name, amount, who: fakeAddr(), at };
  activity.unshift(e);
  if (activity.length > 12) activity.pop();
  return e;
}
function seedActivity() {
  if (activity.length) return;
  const now = Date.now();
  for (let i = 6; i > 0; i--) simulateInvestment(now - i * 37_000);
}

// ── The Pulse: every offering and credit pool on one live board (home) ──
const PULSE_TYPES = [['all', 'All'], ['invoice', 'Invoices'], ['note', 'Private credit'], ['estate', 'Real estate'], ['royalty', 'Royalties'], ['pool', 'Credit pools']];
const PULSE_SORTS = [['closing', 'Closing soon'], ['yield', 'Highest yield'], ['raised', 'Most funded'], ['new', 'Newest']];
const pulse = { type: 'all', sort: 'closing', q: '' };
const SEARCH_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const ago = (t) => { const sec = Math.max(0, Math.round((Date.now() - t) / 1000)); return sec < 60 ? `${sec}s ago` : sec < 3600 ? `${Math.floor(sec / 60)}m ago` : `${Math.floor(sec / 3600)}h ago`; };

function pulseRows() {
  const items = [
    ...ASSETS.map((a) => ({ pool: false, id: a.id, href: `#/asset/${a.id}`, name: a.name, symbol: a.symbol, type: a.type, label: TYPES[a.type], who: a.issuer, yld: a.yield, term: a.term, raised: a.raised, cap: a.cap, closes: a.deadline, address: a.address, mine: !!a.mine, created: a.created || 0 })),
    ...POOLS.map((p) => ({ pool: true, id: p.id, href: `#/pool/${p.id}`, name: p.name, symbol: '', type: 'pool', label: p.kind, who: p.borrower, yld: p.apy, term: `${p.termMonths} months`, raised: p.funded, cap: p.cap, closes: Infinity, schedule: p.schedule, mine: !!p.mine, created: p.created || 0 })),
  ];
  const q = pulse.q.trim().toLowerCase();
  const by = {
    closing: (a, b) => (a.closes - b.closes) || (b.yld - a.yld),
    yield: (a, b) => b.yld - a.yld,
    raised: (a, b) => b.raised / b.cap - a.raised / a.cap,
    new: (a, b) => b.created - a.created,
  };
  return items
    .filter((r) => (pulse.type === 'all' || r.type === pulse.type) && (!q || `${r.name} ${r.symbol} ${r.who}`.toLowerCase().includes(q)))
    .sort(by[pulse.sort]);
}

function pulseRow(r, flashId) {
  const full = r.raised >= r.cap;
  const art = r.pool ? `<span class="sigwrap s48">${repaymentRing(r.schedule, 48)}</span>` : sigWrap(r.address, 48, `<span class="glyph">${esc(r.symbol.slice(0, 2))}</span>`);
  return `<div class="prow${r.id === flashId ? ' flash' : ''}">
    <div class="mname">${art}<div><a class="card-link" href="${r.href}"><b>${esc(r.name)}</b></a><span class="muted">${esc(r.who)}</span></div></div>
    <span class="ptype" data-l="Type"><span class="badge">${esc(r.label)}</span>${r.mine ? '<span class="badge warn">Your test listing</span>' : ''}</span>
    <span class="num up" data-l="Target yield">${pctS(r.yld)}</span>
    <span data-l="Term">${esc(r.term)}</span>
    <div data-l="Raised"><span class="num">${usdC(r.raised)} <span class="muted">of ${usdC(r.cap)}</span></span><div class="bar"><i style="width:${Math.min(100, (r.raised / r.cap) * 100)}%"></i></div></div>
    <span class="num" data-l="Closes">${full ? '<span class="up">Funded</span>' : r.pool ? 'Open' : `${r.closes} days`}</span>
    <a class="btn btn-sm" href="${r.href}">${full ? 'View' : r.pool ? 'Fund' : 'Invest'}</a>
  </div>`;
}

function pulseStats() {
  const raised = ASSETS.reduce((s, a) => s + a.raised, 0) + POOLS.reduce((s, p) => s + p.funded, 0);
  const open = ASSETS.filter((a) => a.raised < a.cap).length + POOLS.filter((p) => p.funded < p.cap).length;
  const holders = ASSETS.reduce((s, a) => s + a.holders, 0);
  const ys = [...ASSETS.map((a) => a.yield), ...POOLS.map((p) => p.apy)];
  return `<div><span class="stat-label">Raised on HALFSEC</span><span class="stat-value num">${usdC(raised)}</span></div>
    <div><span class="stat-label">Open offerings</span><span class="stat-value num">${open}</span></div>
    <div><span class="stat-label">Verified holders</span><span class="stat-value num">${num(holders, 0)}</span></div>
    <div><span class="stat-label">Average target yield</span><span class="stat-value num up">${pctS(ys.reduce((s, y) => s + y, 0) / ys.length)}</span></div>`;
}

function feedHtml() {
  return activity.slice(0, 8).map((e) => `<li><span class="addr">${e.who.slice(0, 6)}…${e.who.slice(-4)}</span> ${e.pool ? 'lent' : 'invested'} <b class="num">${usd(e.amount, 0)}</b> in <a href="#/${e.pool ? 'pool' : 'asset'}/${e.id}">${esc(e.name)}</a><span class="muted">${ago(e.at)}</span></li>`).join('') || '<li class="muted">No activity yet.</li>';
}

export function renderPulse(el, ctx) {
  seedActivity();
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
        <div class="phead"><span>Offering</span><span>Type</span><span>Target yield</span><span>Term</span><span>Raised</span><span>Closes</span><span></span></div>
        <div id="plist-body"></div>
      </section>
      <aside class="pside">
        <section class="panel feed" aria-labelledby="feed-h"><div class="feed-head"><h3 id="feed-h">Live activity</h3><span class="badge warn">Simulated</span></div><ul id="feed">${feedHtml()}</ul></section>
        <section class="panel panel-pad issuer-cta" aria-labelledby="cta-h"><h3 id="cta-h">Raising for your business?</h3><p class="muted">Tokenize invoices, a loan book, a property or royalties, or open a credit pool. Only verified investors can buy.</p><a class="btn btn-acc big-btn" href="#/launch">Launch an offering</a></section>
      </aside>
    </div>`;
  const draw = (flashId) => { el.querySelector('#plist-body').innerHTML = pulseRows().map((r) => pulseRow(r, flashId)).join('') || '<div class="empty">No offerings match.</div>'; };
  draw();
  el.querySelector('#search').addEventListener('input', (e) => { pulse.q = e.target.value; draw(); });
  el.querySelectorAll('[data-ptype]').forEach((b) => b.addEventListener('click', () => {
    pulse.type = b.dataset.ptype;
    el.querySelectorAll('[data-ptype]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  el.querySelector('#psort').addEventListener('change', (e) => { pulse.sort = e.target.value; draw(); });
  return {
    update(evt) {
      draw(evt?.id);
      el.querySelector('#pulse-stats').innerHTML = pulseStats();
      el.querySelector('#feed').innerHTML = feedHtml();
    },
  };
}

// ── Launch: a verified business lists an offering or opens a credit pool ──
const KINDS = [
  { id: 'invoice', label: 'Invoices or receivables', hint: 'Get paid now for invoices your customers owe you.', wrapper: 'Delaware series LLC', term: '60 days' },
  { id: 'note', label: 'Private credit note', hint: 'Bundle loans you made into one note investors can buy.', wrapper: 'Note issued by a special purpose vehicle', term: '12 months' },
  { id: 'estate', label: 'Real estate', hint: 'Split a property into units that share its rent.', wrapper: 'Property LLC, units as membership interests', term: 'Open-ended' },
  { id: 'royalty', label: 'Revenue or royalty share', hint: 'Sell a share of future revenue or royalties.', wrapper: 'Revenue or royalty participation agreement', term: '5 years' },
  { id: 'pool', label: 'Credit pool', hint: 'Let verified lenders fund loans to your borrowers.', wrapper: 'Lending pool agreement', term: '12 months' },
];
const DOCS = ['Offering memorandum', 'Legal opinion', 'Audit, appraisal or loan tape', 'Servicer or management agreement', 'Financial statements'];
const POOL_TERMS = [3, 6, 12, 24];
const draft = { kind: 'invoice', termMonths: '12', docs: [] };
const toNum = (v) => Number(String(v ?? '').replace(/[,$\s]/g, ''));
const toStr = (v) => String(v ?? '').trim();

export function validateOffering(d, existing = ASSETS) {
  const pool = d.kind === 'pool';
  const e = {};
  const name = toStr(d.name);
  if (name.length < 3 || name.length > 48) e.name = 'Use 3 to 48 characters.';
  if (!pool) {
    const sym = toStr(d.symbol).toUpperCase();
    if (!/^[A-Z]{2,5}$/.test(sym)) e.symbol = 'Use 2 to 5 letters.';
    else if (existing.some((a) => a.symbol === sym)) e.symbol = 'That ticker is already taken.';
  }
  if (toStr(d.issuer).length < 2) e.issuer = pool ? 'Say who borrows.' : 'Enter the issuer\u2019s legal name.';
  if (toStr(d.wrapper).length < 2) e.wrapper = 'Name the legal wrapper.';
  if (!pool && !(toNum(d.price) > 0 && toNum(d.price) <= 10000)) e.price = 'Enter a price above $0 and up to $10,000.';
  if (!(toNum(d.yield) > 0 && toNum(d.yield) <= 40)) e.yield = 'Enter a target yield above 0% and up to 40%.';
  if (!pool && toStr(d.term).length < 2) e.term = 'Say how long the term is.';
  if (pool && !POOL_TERMS.includes(toNum(d.termMonths))) e.termMonths = 'Pick a term.';
  if (!(toNum(d.cap) >= 1000 && toNum(d.cap) <= 50_000_000)) e.cap = 'Enter between $1,000 and $50,000,000.';
  if (!pool && !(toNum(d.min) > 0 && toNum(d.min) <= toNum(d.cap))) e.min = 'Enter a minimum above $0 and no more than the raise target.';
  if (!pool && !(Number.isInteger(toNum(d.deadline)) && toNum(d.deadline) >= 1 && toNum(d.deadline) <= 90)) e.deadline = 'Enter a whole number of days from 1 to 90.';
  if (toStr(d.about).length < 40) e.about = 'Write at least 40 characters.';
  if (!pool && toStr(d.earn).length < 20) e.earn = 'Write at least 20 characters.';
  if (toStr(d.risks).split('\n').map((r) => r.trim()).filter(Boolean).length < 2) e.risks = 'List at least two risks, one per line.';
  if (!(d.docs || []).length) e.docs = 'Pick at least one document.';
  return e;
}

export function buildOffering(d, now = Date.now()) {
  const pool = d.kind === 'pool';
  const risks = toStr(d.risks).split('\n').map((r) => r.trim()).filter(Boolean);
  const sym = toStr(d.symbol).toUpperCase();
  const id = `${(pool ? toStr(d.name) : sym).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'offer'}-${now.toString(36).slice(-5)}`;
  const common = { id, mine: true, created: now, name: toStr(d.name), wrapper: toStr(d.wrapper), risks, docs: [...(d.docs || [])], accredited: !!d.accredited };
  if (pool) {
    const months = toNum(d.termMonths);
    return { ...common, pool: true, borrower: toStr(d.issuer), kind: 'Lending pool', apy: toNum(d.yield), termMonths: months, funded: 0, cap: toNum(d.cap), schedule: Array(months).fill('due'), profile: toStr(d.about), address: hexOf(id + 'pool') };
  }
  return { ...common, symbol: sym, type: d.kind, issuer: toStr(d.issuer), price: toNum(d.price), yield: toNum(d.yield), term: toStr(d.term), raised: 0, cap: toNum(d.cap), holders: 0, min: toNum(d.min), deadline: toNum(d.deadline), about: toStr(d.about), earn: toStr(d.earn), address: hexOf(id + sym) };
}

const fv = (k) => esc(draft[k] ?? '');
const ferr = (k) => `<p class="ferr" id="e-${k}"></p>`;
const textField = (k, label, ph, cls = '', extra = '') => `<div class="field ${cls}"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" name="${k}" value="${fv(k)}" placeholder="${esc(ph)}" autocomplete="off" aria-describedby="e-${k}" ${extra}>${ferr(k)}</div>`;
const numField = (k, label, unit, ph) => `<div class="field"><label for="f-${k}">${label}</label><div class="input-row"><input class="input num" id="f-${k}" name="${k}" inputmode="decimal" value="${fv(k)}" placeholder="${esc(ph)}" autocomplete="off" aria-describedby="e-${k}"><span class="unit">${unit}</span></div>${ferr(k)}</div>`;
const areaField = (k, label, ph) => `<div class="field"><label for="f-${k}">${label}</label><textarea class="input" id="f-${k}" name="${k}" placeholder="${esc(ph)}" aria-describedby="e-${k}">${fv(k)}</textarea>${ferr(k)}</div>`;

function launchPreview(d = draft) {
  const pool = d.kind === 'pool';
  const k = KINDS.find((x) => x.id === d.kind);
  const name = toStr(d.name) || (pool ? 'Your credit pool' : 'Your offering');
  const sym = toStr(d.symbol).toUpperCase() || '??';
  const months = toNum(d.termMonths) || 12;
  const v = (key, fmt) => (toNum(d[key]) > 0 ? fmt(toNum(d[key])) : '<span class="muted">Not set</span>');
  return `<div class="lprev">${pool ? `<span class="sigwrap s64">${repaymentRing(Array(months).fill('due'), 64)}</span>` : sigWrap(hexOf(name + sym), 64, `<span class="glyph lg">${esc(sym.slice(0, 2))}</span>`)}<div><b>${esc(name)}</b><span class="muted">${esc(k.label)}${pool ? '' : ` · ${esc(sym)}`}</span></div></div>
    <dl class="kv"><dt>Target yield</dt><dd class="num up">${v('yield', pctS)}</dd><dt>${pool ? 'Pool size' : 'Raise target'}</dt><dd class="num">${v('cap', usdC)}</dd>${pool ? `<dt>Term</dt><dd class="num">${months} months</dd>` : `<dt>Price</dt><dd class="num">${v('price', (n) => usd(n))}</dd><dt>Minimum</dt><dd class="num">${v('min', (n) => usd(n))}</dd>`}<dt>Who can invest</dt><dd>Verified wallets${d.accredited ? ', accredited only' : ''}</dd></dl>`;
}

export function renderLaunch(main, ctx) {
  document.title = 'Launch an offering | HALFSEC';
  const draw = () => {
    const k = KINDS.find((x) => x.id === draft.kind);
    const pool = k.id === 'pool';
    const g = gate(ctx, draw, 'issuer');
    main.innerHTML = `
      <header class="page-head"><h1 class="page">Launch an offering<br><span>Raise from verified investors, settled in half a second.</span></h1></header>
      ${testNote}
      <div class="token launch">
        <form class="stack" id="lf" novalidate>
          <section class="panel panel-pad" aria-labelledby="l1"><h2 class="sec" id="l1">1. What are you raising against?</h2>
            <div class="kinds" role="radiogroup" aria-labelledby="l1">${KINDS.map((x) => `<label class="kind"><input type="radio" name="kind" value="${x.id}" ${x.id === k.id ? 'checked' : ''}><span><b>${x.label}</b><span class="muted">${x.hint}</span></span></label>`).join('')}</div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l2"><h2 class="sec" id="l2">2. The basics</h2>
            <div class="fgrid">
              ${textField('name', pool ? 'Pool name' : 'Offering name', pool ? 'e.g. Riverside Restaurant Loans' : 'e.g. Riverside Invoices Q1', pool ? 'span2' : '', 'maxlength="48"')}
              ${pool ? '' : textField('symbol', 'Ticker', '2 to 5 letters', '', 'maxlength="5" autocapitalize="characters" spellcheck="false"')}
              ${textField('issuer', pool ? 'Who borrows' : 'Issuer (legal name)', pool ? 'e.g. 40 local restaurants through your lending company' : 'e.g. Riverside Supply LLC', 'span2')}
              ${textField('wrapper', 'Legal wrapper', k.wrapper, 'span2')}
            </div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l3"><h2 class="sec" id="l3">3. Terms</h2>
            <div class="fgrid">
              ${pool ? '' : numField('price', 'Price per unit', 'USD', '1.00')}
              ${numField('yield', 'Target yield', '% a year', '9.5')}
              ${pool ? `<div class="field"><label for="f-termMonths">Term</label><select class="input" id="f-termMonths" name="termMonths" aria-describedby="e-termMonths">${POOL_TERMS.map((m) => `<option value="${m}" ${String(draft.termMonths) === String(m) ? 'selected' : ''}>${m} months</option>`).join('')}</select>${ferr('termMonths')}</div>` : textField('term', 'Term', k.term)}
              ${numField('cap', pool ? 'Pool size' : 'Raise target', 'USD', '250,000')}
              ${pool ? '' : numField('min', 'Minimum investment', 'USD', '100')}
              ${pool ? '' : numField('deadline', 'Raise closes in', 'days', '30')}
            </div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l4"><h2 class="sec" id="l4">4. What investors read</h2>
            <div class="stack tight">
              ${areaField('about', pool ? 'Who the borrowers are and how loans are made' : 'What it is', 'Plain words. Investors read this first.')}
              ${pool ? '' : areaField('earn', 'What investors earn', 'Where the return comes from and when it is paid.')}
              ${areaField('risks', 'What can go wrong', 'One risk per line. At least two.')}
              <fieldset class="docs-pick" aria-describedby="e-docs"><legend>Documents you will provide</legend>${DOCS.map((d, i) => `<label class="check"><input type="checkbox" name="docs" value="${esc(d)}" id="f-docs-${i}" ${(draft.docs || []).includes(d) ? 'checked' : ''}> ${esc(d)}</label>`).join('')}${ferr('docs')}</fieldset>
            </div>
          </section>
          <section class="panel panel-pad" aria-labelledby="l5"><h2 class="sec" id="l5">5. Who can invest</h2>
            <div class="stack tight">
              <label class="check"><input type="checkbox" checked disabled> Verified wallets only, enforced by Tempo\u2019s transfer allowlist (TIP-403)</label>
              <label class="check"><input type="checkbox" name="accredited" ${draft.accredited ? 'checked' : ''}> Accredited investors only</label>
            </div>
            <p class="hint">Every offering on HALFSEC is limited to verified wallets. An unverified wallet cannot receive its tokens.</p>
          </section>
        </form>
        <aside class="trade-box panel panel-pad" aria-label="Preview and launch">
          <h2 class="sec">Preview</h2>
          <div id="lpreview">${launchPreview()}</div>
          ${g ? g.html : `<button class="btn btn-acc big-btn" id="lgo" type="button">Launch ${pool ? 'pool' : 'offering'} (test)</button><p class="hint">In this test your listing goes on the Pulse right away. Live, HALFSEC checks your documents and your business first.</p>`}
          <p class="hint">Launch costs can be financed by <a href="#/pool/lnpl">Launch Now, Pay Later</a>.</p>
        </aside>
      </div>`;
    const form = main.querySelector('#lf');
    const preview = () => { main.querySelector('#lpreview').innerHTML = launchPreview(); };
    const sync = (el) => {
      if (el.name === 'docs') draft.docs = [...form.querySelectorAll('input[name="docs"]:checked')].map((c) => c.value);
      else if (el.type === 'checkbox') draft[el.name] = el.checked;
      else draft[el.name] = el.value;
    };
    form.addEventListener('input', (e) => {
      const n = e.target.name;
      if (!n || n === 'kind') return;
      sync(e.target);
      preview();
      const errEl = main.querySelector(`#e-${n}`);
      if (errEl) errEl.textContent = '';
      e.target.removeAttribute('aria-invalid');
    });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'kind') { draft.kind = e.target.value; draw(); main.querySelector(`input[name="kind"][value="${draft.kind}"]`)?.focus(); return; }
      if (e.target.name) { sync(e.target); preview(); }
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    if (g) { g.bind(main); return; }
    main.querySelector('#lgo').addEventListener('click', () => {
      const errs = validateOffering(draft);
      form.querySelectorAll('.ferr').forEach((p) => { p.textContent = ''; });
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      const keys = Object.keys(errs);
      if (keys.length) {
        keys.forEach((key) => {
          const p = main.querySelector(`#e-${key}`);
          if (p) p.textContent = errs[key];
          main.querySelector(`#f-${key}`)?.setAttribute('aria-invalid', 'true');
        });
        const first = main.querySelector(`#f-${keys[0]}`) || main.querySelector(`#f-${keys[0]}-0`);
        first?.focus({ preventScroll: true });
        first?.scrollIntoView({ block: 'center' });
        ctx.toast(`Fix ${keys.length} field${keys.length > 1 ? 's' : ''} to launch`, true);
        return;
      }
      const o = buildOffering(draft);
      (o.pool ? POOLS : ASSETS).push(o);
      state.offerings.push(o);
      persist(state);
      const shown = { ...draft };
      Object.keys(draft).forEach((key) => delete draft[key]);
      Object.assign(draft, { kind: 'invoice', termMonths: '12', docs: [] });
      ctx.toast(`${o.name} is listed on the Pulse (test)`);
      main.innerHTML = `
        <header class="page-head"><h1 class="page">Listed<br><span>${esc(o.name)} is on the Pulse as a test listing.</span></h1></header>
        ${testNote}
        <section class="panel panel-pad launched" role="status">
          ${launchPreview(shown)}
          <div class="links"><a class="btn btn-acc" href="#/${o.pool ? 'pool' : 'asset'}/${o.id}">View your ${o.pool ? 'pool' : 'offering'}</a><a class="btn" href="#/">See it on the Pulse</a><a class="btn" href="#/launch">Launch another</a></div>
          <p class="hint">Live, HALFSEC checks your documents and your business before a listing goes on the board.</p>
        </section>`;
      window.scrollTo(0, 0);
    });
  };
  draw();
}

// ── Portfolio ──
export function renderPortfolio(main, ctx) {
  document.title = 'Portfolio | HALFSEC';
  const w = ctx.wallet();
  const head = '<header class="page-head"><h1 class="page">Portfolio<br><span>Your real assets, loans and receipts.</span></h1>';
  if (!w) {
    main.innerHTML = `${head}</header>${testNote}<section class="panel panel-pad gate narrow"><h3>Sign in to see what you hold</h3><button class="btn btn-acc" type="button" id="me-in">Sign in</button></section>`;
    main.querySelector('#me-in').addEventListener('click', ctx.connect);
    return;
  }
  const held = ASSETS.reduce((s, a) => s + (state.positions[a.id] || 0) * a.price, 0);
  const lent = POOLS.reduce((s, p) => s + (state.funded[p.id] || 0), 0);
  const borrowed = state.receipts.filter((r) => r.kind === 'Loan').reduce((s, r) => s + r.amount, 0);
  main.innerHTML = `${head}
      <p class="sub"><span class="addr">${esc(w.address)}</span> ${w.preview ? '<span class="badge">Preview wallet</span>' : ''} ${isVerified(w.address) ? '<span class="badge grad">Verified</span>' : '<span class="badge">Not verified</span>'} <button class="btn btn-sm" type="button" id="me-out">Sign out</button></p>
      <div class="statrow">
        <div><span class="stat-label">Real assets</span><span class="stat-value num">${usd(held)}</span></div>
        <div><span class="stat-label">Lent to pools</span><span class="stat-value num">${usd(lent)}</span></div>
        <div><span class="stat-label">Borrowed</span><span class="stat-value num">${usd(borrowed)}</span></div>
        <div><span class="stat-label">Your listings</span><span class="stat-value num">${state.offerings.length}</span></div>
      </div>
    </header>
    ${testNote}
    ${portfolioSection()}
    ${state.offerings.length ? `<section class="col mine-list" aria-labelledby="mine-h"><div class="col-head"><h2 id="mine-h">Your test listings</h2></div><div class="col-list">${state.offerings.map((o) => `<div class="card nogrid"><div class="card-main"><div class="card-title"><a class="card-link" href="#/${o.pool ? 'pool' : 'asset'}/${o.id}"><b>${esc(o.name)}</b></a><span>${o.pool ? 'Credit pool' : esc(TYPES[o.type])}</span></div><div class="card-meta"><span class="num">${usdC(o.pool ? o.funded : o.raised)} of ${usdC(o.cap)}</span></div></div><div class="card-side"><button class="btn btn-sm" type="button" data-remove="${esc(o.id)}">Remove</button></div></div>`).join('')}</div></section>` : ''}`;
  main.querySelector('#me-out').addEventListener('click', ctx.signOut);
  main.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.remove;
    const o = state.offerings.find((x) => x.id === id);
    state.offerings = state.offerings.filter((x) => x.id !== id);
    const list = o?.pool ? POOLS : ASSETS;
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    persist(state);
    ctx.toast(`${o ? o.name : 'Listing'} removed`);
    renderPortfolio(main, ctx);
  }));
}

// ── Agents ──
export function renderAgents(main) {
  document.title = 'Agents | HALFSEC';
  main.innerHTML = `
    <header class="page-head"><h1 class="page">Agents<br><span>Invest and borrow for the people who verified them.</span></h1></header>
    ${testNote}
    <div class="steps3">
      <section class="panel panel-pad"><span class="step-n">1</span><h2 class="sec">Act for a verified owner</h2><p class="muted">An agent invests from a wallet its owner verified, so it can only buy what the owner could buy.</p></section>
      <section class="panel panel-pad"><span class="step-n">2</span><h2 class="sec">Work inside limits</h2><p class="muted">On Tempo the owner gives the agent an access key with a spending limit, an expiry and a list of allowed actions. Never the main key.</p></section>
      <section class="panel panel-pad"><span class="step-n">3</span><h2 class="sec">Build a credit score</h2><p class="muted">Every loan an agent repays on time raises its HALFSEC credit score, and a higher score unlocks a bigger credit line.</p></section>
    </div>
    <div class="split2">
      <section class="panel panel-pad" aria-labelledby="can-h"><h2 class="sec" id="can-h">What agents will be able to do</h2>
        <ul class="alist"><li>Read every offering and pool: terms, risks, documents and repayment records</li><li>Compare target yields across invoices, private credit, real estate and royalties</li><li>Buy offerings and fund pools within the owner\u2019s limits</li><li>Borrow against real-asset tokens they hold</li><li>Send money only to addresses the owner approved</li></ul>
        <p class="hint">Agent access opens with the live contracts on Tempo testnet. Until then agents can read <a href="llms.txt">llms.txt</a>, a plain description of HALFSEC.</p>
      </section>
      <section class="panel" aria-labelledby="ascore-h">
        <h2 id="ascore-h" class="sec panel-pad" style="padding-bottom:0">Agent credit scores</h2>
        <p class="muted panel-pad" style="padding-top:6px">Sample scores, built from each agent\u2019s repayment history.</p>
        <div class="tscroll"><table><thead><tr><th>Agent</th><th class="td-r">Score</th><th class="td-r">Loans repaid</th><th class="td-r">Limit</th></tr></thead><tbody>
          ${AGENT_SCORES.map((s) => `<tr><td class="addr">${esc(s.agent)}</td><td class="td-r num ${s.score >= 700 ? 'up' : ''}">${s.score}</td><td class="td-r num">${s.onTime} of ${s.loans}</td><td class="td-r num">${usd(s.limit, 0)}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
    </div>`;
}
