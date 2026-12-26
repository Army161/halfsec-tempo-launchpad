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
  { id: 'lnpl', name: 'Launch Now, Pay Later', borrower: 'Creators with a HALFSEC credit score above 640', kind: 'Creator credit', apy: 14.5, termMonths: 3, funded: 58_000, cap: 150_000,
    schedule: ['paid', 'missed', 'paid'], profile: 'Covers launch costs up to $500, repaid from the creator\u2019s fee share. Higher risk, higher yield.' },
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
const state = Object.assign({ verified: {}, positions: {}, funded: {}, receipts: [] }, load());

export const isVerified = (addr) => !!(addr && state.verified[addr.toLowerCase()]);

function sigWrap(addr, size, inner = '') {
  return `<span class="sigwrap s${size}">${signature(addr, size)}${inner}</span>`;
}
function badge(type) { return `<span class="badge">${esc(TYPES[type] || type)}</span>`; }
const testNote = '<p class="testnote"><span class="badge warn">Test</span> Sample assets and fake money on Tempo testnet. Real issuance needs licensed issuers, KYC and audited contracts.</p>';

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
function gate(ctx, onDone) {
  const w = ctx.wallet();
  if (!w) return { html: `<div class="gate"><h3>Connect to invest</h3><p class="muted">Real assets and credit pools are open to verified wallets only.</p><button class="btn btn-acc big-btn" data-gate="connect">Connect wallet</button></div>`, bind: (el) => el.querySelector('[data-gate]').addEventListener('click', ctx.connect) };
  if (!isVerified(w.address)) return { html: `<div class="gate"><h3>Verify to invest</h3><p class="muted">Only wallets that passed identity checks can hold real assets or lend to pools. Tempo enforces it with a transfer allowlist, so an unverified wallet cannot receive it.</p><ol class="steps"><li>Confirm your identity with the issuer\u2019s verification partner</li><li>Your wallet joins the allowlist</li><li>Buy, hold and trade with other verified holders</li></ol><button class="btn btn-acc big-btn" data-gate="verify">Verify wallet (test)</button><p class="hint">In this preview the check passes at once. Live, it opens a licensed verification provider.</p></div>`, bind: (el) => el.querySelector('[data-gate]').addEventListener('click', () => { state.verified[w.address.toLowerCase()] = true; persist(state); ctx.toast('Test verification passed: your wallet is on the allowlist'); onDone(); }) };
  return null;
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
            <div class="token-head">${sigWrap(a.address, 64, `<span class="glyph lg">${esc(a.symbol.slice(0, 2))}</span>`)}<div><h1>${esc(a.name)}</h1><span class="muted">${badge(a.type)} <span translate="no">${esc(a.symbol)}</span> · ${esc(a.issuer)}</span></div></div>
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
            <div><span class="badge">${esc(p.kind)}</span><h1>${esc(p.name)}</h1><p class="muted">${esc(p.borrower)}</p>
              <div class="token-stats three">
                <div><span class="stat-label">Target yield</span><span class="stat-value num up">${pctS(p.apy)}</span></div>
                <div><span class="stat-label">Term</span><span class="stat-value num">${p.termMonths} mo</span></div>
                <div><span class="stat-label">Missed</span><span class="stat-value num ${missed ? 'down' : ''}">${missed}</span></div>
              </div>
              <div class="raise"><span class="num">${usdC(p.funded)} funded of ${usdC(p.cap)}</span><div class="bar"><i style="width:${(p.funded / p.cap) * 100}%"></i></div></div>
            </div>
          </section>
          <section class="panel panel-pad prose"><h2 class="sec">Borrowers</h2><p>${esc(p.profile)}</p><h2 class="sec">What can go wrong</h2><ul class="risks"><li>Borrowers miss payments; recoveries can take months and may be partial.</li><li>Withdrawals wait for repayments if the pool is fully lent out.</li><li>Yield is a target, not a promise.</li></ul>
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
      state.funded[p.id] = (state.funded[p.id] || 0) + v;
      const r = { kind: 'Funded', name: p.name, amount: v, fee: 0.02, secs: 0.4 + Math.random() * 0.15, block: ctx.block() };
      state.receipts.unshift({ ...r, at: Date.now() });
      persist(state);
      ctx.toast(`Funded ${usd(v)} (test)`);
      draw();
      main.querySelector('#pool-receipt').innerHTML = receipt(r);
    });
    main.querySelector('#pool-out')?.addEventListener('click', () => { const v = state.funded[p.id]; delete state.funded[p.id]; persist(state); ctx.toast(`Withdrew ${usd(v)} (test)`); draw(); });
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
