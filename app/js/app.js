import { store } from './store.js';
import { ACTIVE, QUICK_BUYS, FEE_SHARES, TRADE_FEE_BPS } from './config.js';
import { createPreviewSource } from './sim.js';
import { CURVE_SUPPLY } from './curve.js';
import { AI_MODELS, squareImage, uploadLogo, generateLogo, sampleArt } from './logo.js';
import { blockRing, signature } from './ring.js';
import { renderAssets, renderAsset, renderCredit, renderPool, portfolioSection } from './rwa.js';
import { prefs, save, CATEGORIES, SORTS, RANGE_FILTERS, TOGGLE_FILTERS, metrics, passes, sorter, isWatched, toggleWatch, activeFilterCount, savePreset, applyPreset, deletePreset, resetFilters } from './board.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const U = 1_000_000;
const toUsd = (b) => Number(b) / U;
const usdUnits = (n) => BigInt(Math.round(Number(n) * U));
const LOCALE = navigator.languages?.[0] || 'en-US';
const usdCompact = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const usdFmt = (d) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
const tokCompact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 2 });
const fmtUsd = (n, d = 2) => { const v = typeof n === 'bigint' ? toUsd(n) : n; return v >= 1e4 ? usdCompact.format(v) : usdFmt(d).format(v); };
const fmtTok = (b) => tokCompact.format(toUsd(b));
const fmtPrice = (p) => (p < 0.0001 ? '$' + p.toExponential(3) : usdFmt(6).format(p));
const short = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');
const ago = (ts) => { const s = Math.max(0, Math.floor(Date.now() / 1000 - ts)); return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; };
const pctFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'always' });
const pct = (v) => `<span class="${v >= 0 ? 'up' : 'down'} num">${pctFmt.format(v)}%</span>`;
const mcap = (c) => (Number(c.curve.virtualUsd) / Number(c.curve.virtualTokens)) * 1e9;
const progress = (c) => Math.min(100, (Number(c.curve.tokensSold) / Number(CURVE_SUPPLY)) * 100);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function avatar(c, cls = '') {
  const size = cls === 'lg' ? 64 : cls === 'sm' ? 28 : 48;
  const inner = c.logoURI && (/^https:\/\//i.test(c.logoURI) || /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(c.logoURI))
    ? `<img class="avatar ${cls}" src="${esc(c.logoURI)}" alt="" width="${size}" height="${size}" loading="lazy">`
    : `<span class="avatar ${cls}" aria-hidden="true" style="--h:${c.hue ?? 230}">${esc(c.symbol.slice(0, 2))}</span>`;
  return `<span class="sigwrap s${size}">${signature(c.address, size)}${inner}</span>`;
}

function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.setAttribute('role', 'status');
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 4200);
}

// ── Source ──
let source;
async function boot() {
  if (ACTIVE.launchpad) {
    const { createChainSource } = await import('./chain.js');
    source = createChainSource(store, { onStatus: (msg, bad) => toast(msg, bad) });
  } else {
    source = createPreviewSource(store);
    $('#banner').hidden = false;
  }
  try { await source.start(); } catch (e) { toast('Could not reach Tempo: ' + (e.shortMessage || e.message), true); }
  store.subscribe(onEvents);
  window.addEventListener('hashchange', route);
  route();
}

// ── Wallet ──
async function connect() {
  try { await source.connect(); toast(store.wallet.preview ? 'Preview wallet connected with $1,000 of fake USD' : 'Wallet connected'); renderWallet(); route(); }
  catch (e) { toast(e.shortMessage || e.message, true); }
}
function renderWallet() {
  const w = store.wallet;
  $('#wallet-btn').textContent = w ? short(w.address) : 'Sign in';
}

const rwaCtx = { wallet: () => store.wallet, connect: () => connect(), toast: (m, b) => toast(m, b), block: () => store.block?.number || 0 };

// ── Router ──
let view = { name: '', token: null };
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  const navKey = { '': 'home', t: 'home', asset: 'assets', pool: 'credit' }[name] ?? name;
  document.querySelectorAll('[data-nav]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.nav === navKey));
  window.scrollTo(0, 0);
  document.body.classList.toggle('is-home', navKey === 'home' && name !== 't');
  document.querySelectorAll('[data-nav][aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
  if (name === 't' && arg) return renderToken(arg);
  if (name === 'create') return renderCreate();
  if (name === 'me') return renderMe();
  if (name === 'agents') return renderAgents();
  if (name === 'assets') { view = { name: 'assets', token: null }; return renderAssets($('#main'), rwaCtx); }
  if (name === 'asset' && arg) { view = { name: 'asset', token: null }; return renderAsset($('#main'), rwaCtx, arg); }
  if (name === 'credit') { view = { name: 'credit', token: null }; return renderCredit($('#main'), rwaCtx); }
  if (name === 'pool' && arg) { view = { name: 'pool', token: null }; return renderPool($('#main'), rwaCtx, arg); }
  return renderHome();
}

// ── Events → partial updates ──
function onEvents(evts) {
  for (const e of evts) {
    if (e.type === 'block') beat();
    if (e.type === 'trade') {
      pushTape(e.trade);
      if (view.name === 'home') flashCard(e.token, e.trade);
      if (view.name === 'token' && view.token === e.token) tokenLive(e.trade);
    }
    if (e.type === 'wallet') renderWallet();
  }
  if (view.name === 'home') scheduleHome();
}

let lastBeat = 0;
let heroRing = null;
const miniRing = document.getElementById('mini-ring') ? blockRing(document.getElementById('mini-ring'), { ticks: 40, trail: 10, long: 5 }) : null;
function beat() {
  const dot = $('#pulse-dot');
  $('#block-num').textContent = store.block.number.toLocaleString('en-US');
  if (reduced || Date.now() - lastBeat < 400) return;
  lastBeat = Date.now();
  dot.classList.remove('beat'); void dot.offsetWidth; dot.classList.add('beat');
  miniRing?.advance();
  if (view.name === 'home') heroRing?.advance();
}

const tapeItems = [];
function pushTape(t) {
  const c = store.token(t.token);
  if (!c) return;
  tapeItems.unshift(`<a class="tape-item" href="#/t/${c.address}"><span class="${t.isBuy ? 'up' : 'down'}">${t.isBuy ? '▲' : '▼'}</span> ${short(t.trader)} ${t.isBuy ? 'bought' : 'sold'} <b>${fmtUsd(t.usdAmount)}</b> of <b>$${esc(c.symbol)}</b></a>`);
  if (tapeItems.length > 24) tapeItems.pop();
  if (!tapeTimer) tapeTimer = setTimeout(() => { tapeTimer = null; const html = tapeItems.join(''); $('#tape-track').innerHTML = html + `<span aria-hidden="true" inert style="display:contents">${html}</span>`; }, 1500);
}
let tapeTimer = null;

// ── Home ──
const VIEWS = { all: 'All coins', hot: 'Moving now', watch: 'Watchlist', mine: 'My coins' };
let homeTimer = null;
function scheduleHome() { if (!homeTimer) homeTimer = setTimeout(() => { homeTimer = null; if (view.name === 'home') renderBoard(); }, 700); }

function renderHome() {
  view = { name: 'home', token: null };
  document.title = 'HALFSEC: memecoin launchpad on Tempo';
  $('#main').innerHTML = `
    <section class="hero" aria-labelledby="hero-h">
      <canvas class="ring" id="hero-ring" aria-hidden="true"></canvas>
      <div class="hero-copy">
        <h1 id="hero-h">Every half second,<br><span>a new market clears.</span></h1>
        <p>Tokens, credit pools and real assets on one live board. Built for people and their agents, settled on Tempo.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#board">Open the board</a>
          <a class="btn" href="#/agents">Connect an agent</a>
        </div>
      </div>
      <div class="tframe">
        <div class="tframe-main">
          <h3><a class="card-link" href="#/asset/kfr">Kingfisher Receivables</a></h3>
          <small>Invoices · 60 days · 9.8% APY · sample data</small>
          <div class="tchart" aria-hidden="true">${Array.from({ length: 48 }, (_, i) => { const h = 30 + Math.round(50 * Math.abs(Math.sin(i * 0.37)) + i * 1.1); return `<i class="${i % 7 === 3 ? 'd' : ''}" style="height:${Math.min(100, h)}%"></i>`; }).join('')}</div>
        </div>
        <div class="tframe-side">
          <small>Trade</small>
          <div class="tseg" role="group" aria-label="Buy or sell"><button type="button" data-side="buy" aria-pressed="true">Buy</button><button type="button" data-side="sell" aria-pressed="false">Sell</button></div>
          <label class="visually-hidden" for="t-amt">Amount in USD</label>
          <div class="tinp"><input id="t-amt" class="num" inputmode="decimal" value="2,400" autocomplete="off"><span>USD</span></div>
          <div class="tq" id="t-quote"></div>
          <button class="tgo" id="t-go">Buy KFR</button>
        </div>
      </div>
      <p class="hero-note" id="hero-note" hidden><span class="badge warn">Test</span> Coins and trades on this screen are simulated. Nothing is on-chain and the money is fake.</p>
    </section>
    <div class="board-head"><h2 class="sec">The Pulse</h2><span class="muted">Every coin on HALFSEC, live.</span><span class="spacer"></span>
      <div class="search"><label for="search" class="visually-hidden">Search coins</label><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="search" type="search" placeholder="Search name, ticker or address…" autocomplete="off" spellcheck="false"></div>
    </div>
    <div class="cats" role="toolbar" aria-label="Categories">
      ${CATEGORIES.map((k) => `<button class="chip" data-cat="${k.id}" aria-pressed="${prefs.category === k.id}">${k.label}</button>`).join('')}
    </div>
    <div class="filters" role="toolbar" aria-label="Board filters">
      ${Object.entries(VIEWS).map(([id, label]) => `<button class="chip" data-view="${id}" aria-pressed="${prefs.view === id}">${label}${id === 'watch' && prefs.watch.length ? ` <span class="num muted">${prefs.watch.length}</span>` : ''}</button>`).join('')}
      <span class="spacer"></span>
      <label class="visually-hidden" for="sort">Sort coins</label>
      <select class="input sort-select" id="sort">${SORTS.map((s) => `<option value="${s.id}" ${prefs.sort === s.id ? 'selected' : ''}>Sort: ${s.label}</option>`).join('')}</select>
      <button class="chip" id="adv-btn" aria-expanded="${prefs.advanced}" aria-controls="adv">Filters${activeFilterCount() ? ` <span class="pill num">${activeFilterCount()}</span>` : ''}</button>
      <button class="chip" id="disp-btn" aria-expanded="false" aria-controls="disp">Display</button>
    </div>
    <section class="adv panel" id="adv" ${prefs.advanced ? '' : 'hidden'} aria-label="Advanced filters">
      <div class="adv-grid">
        ${RANGE_FILTERS.map(([k, label, unit]) => `<div class="field"><label for="r-${k}">${label}${unit ? ` (${unit})` : ''}</label><input class="input num" id="r-${k}" data-range="${k}" inputmode="decimal" autocomplete="off" placeholder="Any" value="${esc(prefs.ranges[k] ?? '')}"></div>`).join('')}
      </div>
      <div class="adv-toggles">
        ${TOGGLE_FILTERS.map(([k, label]) => `<label class="check"><input type="checkbox" data-toggle="${k}" ${prefs.toggles[k] ? 'checked' : ''}> ${label}</label>`).join('')}
      </div>
      <div class="adv-foot">
        <div class="presets-row" id="presets">${presetChips()}</div>
        <span class="spacer"></span>
        <label class="visually-hidden" for="preset-name">Preset name</label>
        <input class="input preset-name" id="preset-name" maxlength="24" placeholder="Name this filter set…" autocomplete="off">
        <button class="btn btn-sm" id="preset-save">Save preset</button>
        <button class="btn btn-sm" id="adv-reset">Reset all</button>
      </div>
    </section>
    <section class="adv panel" id="disp" hidden aria-label="Display options">
      <div class="disp-grid">
        <div class="field"><span class="field-label">Card size</span>
          <div class="seg seg-2" role="group" aria-label="Card size">${[['comfy', 'Comfortable'], ['compact', 'Compact']].map(([v, l]) => `<button type="button" data-density="${v}" aria-pressed="${prefs.density === v}">${l}</button>`).join('')}</div></div>
        <div class="field"><span class="field-label" id="qb-label">Quick buy amount</span>
          <div class="qb-row" role="group" aria-labelledby="qb-label">${QUICK_BUYS.map((v) => `<button class="chip num" data-qb="${v}" aria-pressed="${prefs.quickBuy === v}">$${v}</button>`).join('')}
          <label class="visually-hidden" for="qb-custom">Custom quick buy in USD</label><input class="input num qb-custom" id="qb-custom" inputmode="decimal" placeholder="Custom $" value="${QUICK_BUYS.includes(prefs.quickBuy) ? '' : prefs.quickBuy}"></div></div>
        <label class="check"><input type="checkbox" id="motion" ${prefs.motion ? 'checked' : ''}> Flash cards on new trades</label>
      </div>
    </section>
    <section class="board ${prefs.density === 'compact' ? 'compact' : ''}" id="board" aria-label="Coin board"></section>`;
  bindHomeControls();
  bindHeroTrade();
  heroRing?.stop();
  heroRing = blockRing($('#hero-ring'));
  renderBoard();
}

// Hero trade panel (concept C): Kingfisher Receivables at its fixed price
function bindHeroTrade() {
  const KFR_PRICE = 1.0;
  let side = 'buy';
  const amt = $('#t-amt'), go = $('#t-go'), q = $('#t-quote');
  if (!ACTIVE.launchpad) $('#hero-note').hidden = false;
  const val = () => Number(String(amt.value).replace(/[^0-9.]/g, '')) || 0;
  const quote = () => {
    const v = val(), fee = v ? Math.max(0.02, v * 0.002) : 0;
    const out = side === 'buy' ? `${Math.max(0, (v - fee) / KFR_PRICE).toLocaleString('en-US', { maximumFractionDigits: 1 })} KFR` : `${fmtUsd(Math.max(0, v - fee))}`;
    q.innerHTML = `<div><span>${side === 'buy' ? 'You receive' : 'You get'}</span><span>${out}</span></div><div><span>Fee</span><span>${fmtUsd(fee)}</span></div><div><span>Settles in</span><span>~0.5 s</span></div>`;
    go.textContent = side === 'buy' ? 'Buy KFR' : 'Sell KFR';
  };
  $('#main').querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => {
    side = b.dataset.side;
    $('#main').querySelectorAll('[data-side]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    quote();
  }));
  amt.addEventListener('input', quote);
  amt.addEventListener('blur', () => { const v = val(); amt.value = v ? v.toLocaleString('en-US') : ''; });
  go.addEventListener('click', () => {
    if (side === 'sell') { location.hash = '#/me'; toast('Your real-asset positions are in your portfolio.'); return; }
    try { sessionStorage.setItem('halfsec.prefill', JSON.stringify({ id: 'kfr', amt: val() })); } catch {}
    location.hash = '#/asset/kfr';
  });
  quote();
}

function presetChips() {
  return prefs.presets.length
    ? prefs.presets.map((p) => `<span class="preset"><button class="chip" data-preset="${esc(p.name)}">${esc(p.name)}</button><button class="copy" data-del-preset="${esc(p.name)}" aria-label="Delete preset ${esc(p.name)}">×</button></span>`).join('')
    : '<span class="hint">Saved filter sets show here.</span>';
}

function bindHomeControls() {
  $('#search')?.addEventListener('input', () => renderBoard());
  const main = $('#main');
  const rerender = () => { save(); renderHome(); };
  main.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { prefs.category = b.dataset.cat; rerender(); }));
  main.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { prefs.view = b.dataset.view; rerender(); }));
  $('#sort').addEventListener('change', (e) => { prefs.sort = e.target.value; save(); renderBoard(); });
  $('#adv-btn').addEventListener('click', () => { prefs.advanced = !prefs.advanced; save(); $('#adv').hidden = !prefs.advanced; $('#adv-btn').setAttribute('aria-expanded', String(prefs.advanced)); });
  $('#disp-btn').addEventListener('click', () => { const open = $('#disp').hidden; $('#disp').hidden = !open; $('#disp-btn').setAttribute('aria-expanded', String(open)); });
  const filterBadge = () => { const n = activeFilterCount(); $('#adv-btn').innerHTML = `Filters${n ? ` <span class="pill num">${n}</span>` : ''}`; };
  main.querySelectorAll('[data-range]').forEach((i) => i.addEventListener('input', () => { prefs.ranges[i.dataset.range] = i.value.replace(/[^0-9.]/g, ''); save(); filterBadge(); renderBoard(); }));
  main.querySelectorAll('[data-toggle]').forEach((i) => i.addEventListener('change', () => { prefs.toggles[i.dataset.toggle] = i.checked; save(); filterBadge(); renderBoard(); }));
  $('#adv-reset').addEventListener('click', () => { resetFilters(); renderHome(); toast('Filters reset'); });
  $('#preset-save').addEventListener('click', () => { if (savePreset($('#preset-name').value)) { toast('Preset saved'); renderHome(); } else { toast('Name the preset first', true); $('#preset-name').focus(); } });
  $('#presets').addEventListener('click', (e) => {
    const use = e.target.closest('[data-preset]');
    const del = e.target.closest('[data-del-preset]');
    if (use && applyPreset(use.dataset.preset)) { toast(`Preset "${use.dataset.preset}" applied`); renderHome(); }
    if (del) { deletePreset(del.dataset.delPreset); renderHome(); }
  });
  main.querySelectorAll('[data-density]').forEach((b) => b.addEventListener('click', () => { prefs.density = b.dataset.density; save(); renderHome(); $('#disp').hidden = false; }));
  main.querySelectorAll('[data-qb]').forEach((b) => b.addEventListener('click', () => { prefs.quickBuy = Number(b.dataset.qb); save(); renderHome(); $('#disp').hidden = false; }));
  $('#qb-custom').addEventListener('change', (e) => { const v = Number(e.target.value); if (v >= 0.1 && v <= 10000) { prefs.quickBuy = Math.round(v * 100) / 100; save(); renderBoard(); } else if (e.target.value) toast('Quick buy must be between $0.10 and $10,000', true); });
  $('#motion').addEventListener('change', (e) => { prefs.motion = e.target.checked; save(); });
}

function renderBoard() {
  const now = Date.now() / 1000;
  const me = store.wallet?.address?.toLowerCase();
  let rows = store.tokens().map((c) => ({ c, m: metrics(c, store, now) }));
  if (prefs.view === 'hot') rows = rows.filter(({ c }) => now - c.lastTradeAt < 30);
  if (prefs.view === 'watch') rows = rows.filter(({ c }) => isWatched(c.address));
  if (prefs.view === 'mine') rows = rows.filter(({ c }) => me && (c.creator.toLowerCase() === me || store.holdersOf(c.address).has(me)));
  if (prefs.category !== 'all') rows = rows.filter(({ m }) => m.category === prefs.category);
  const q = ($('#search')?.value || '').trim().toLowerCase();
  if (q) rows = rows.filter(({ c }) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q) || c.address.toLowerCase() === q);
  rows = rows.filter(({ m }) => passes(m));

  const by = sorter(prefs.sort);
  const order = (list, fallback) => list.sort(by || fallback);
  const live = rows.filter(({ c }) => !c.curve.graduated);
  const fresh = order(live.filter(({ m }) => m.progress < 50), (a, b) => b.c.createdAt - a.c.createdAt);
  const near = order(live.filter(({ m }) => m.progress >= 50), (a, b) => b.m.progress - a.m.progress);
  const grad = prefs.toggles.hideGrad ? [] : order(rows.filter(({ c }) => c.curve.graduated), (a, b) => b.m.last - a.m.last);

  const col = (id, title, list, emptyText) => `
    <div class="col" id="col-${id}">
      <div class="col-head"><h2>${title}</h2><span class="count">${list.length}</span></div>
      <div class="col-list">${list.length ? list.slice(0, 40).map(card).join('') : `<div class="empty">${emptyText}</div>`}</div>
    </div>`;
  const filtered = activeFilterCount() || prefs.category !== 'all' || prefs.view !== 'all' || q;
  $('#board').innerHTML =
    col('new', '<span class="badge">New</span> Fresh launches', fresh, filtered ? 'No coins match these filters.' : 'No fresh coins yet. Be first.') +
    col('near', '<span class="badge hot">Hot</span> About to graduate', near, filtered ? 'No coins match these filters.' : 'Nothing past 50% yet.') +
    col('grad', '<span class="badge grad">Done</span> Graduated', grad, prefs.toggles.hideGrad ? 'Graduated coins are hidden by your filters.' : 'No coin has graduated yet.');
  $('#board').querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => doBuy(b.dataset.quick, usdUnits(prefs.quickBuy))));
  $('#board').querySelectorAll('[data-watch]').forEach((b) => b.addEventListener('click', () => { const on = toggleWatch(b.dataset.watch); b.setAttribute('aria-pressed', String(on)); toast(on ? 'Added to your watchlist' : 'Removed from your watchlist'); if (prefs.view === 'watch') renderBoard(); }));

}

const catLabel = (id) => CATEGORIES.find((k) => k.id === id)?.label || '';
function card({ c, m }) {
  const watched = isWatched(c.address);
  const flags = [m.devPct >= 10 ? `<span class="flag warn" title="The creator holds ${m.devPct.toFixed(1)}% of the supply">Dev ${m.devPct.toFixed(0)}%</span>` : '', m.top10Pct >= 40 ? `<span class="flag warn" title="The 10 biggest wallets hold ${m.top10Pct.toFixed(1)}%">Top 10 ${m.top10Pct.toFixed(0)}%</span>` : '', m.hasSocials ? '<span class="flag">Socials</span>' : ''].join('');
  return `<div class="card" data-card="${c.address.toLowerCase()}">
    ${avatar(c)}
    <div class="card-main">
      <div class="card-title"><a class="card-link" href="#/t/${c.address}"><b>${esc(c.name)}</b></a><span translate="no">$${esc(c.symbol)}</span>${m.category !== 'other' ? `<span class="cat">${catLabel(m.category)}</span>` : ''}</div>
      <div class="card-meta"><span class="num">MC ${fmtUsd(m.mcap, 0)}</span><span class="num">Vol ${fmtUsd(m.volume, 0)}</span><span>${ago(c.createdAt)}</span><span class="num">${m.trades} tx</span><span>${m.holders} holders</span></div>
      <div class="bar ${c.curve.graduated ? 'grad' : ''}"><i style="width:${m.progress}%"></i></div>
      ${flags ? `<div class="flags">${flags}</div>` : ''}
    </div>
    <div class="card-side">
      <button class="star" data-watch="${c.address}" aria-pressed="${watched}" aria-label="${watched ? 'Remove from' : 'Add to'} watchlist: ${esc(c.symbol)}">★</button>
      ${pct(m.change)}${c.curve.migrated ? '<span class="badge grad">Graduated</span>' : c.curve.graduated ? '<span class="badge grad">Sold out</span>' : `<button class="btn btn-sm btn-brand" data-quick="${c.address}" aria-label="Buy $${prefs.quickBuy} of ${esc(c.symbol)}">$${prefs.quickBuy}</button>`}</div>
  </div>`;
}

function flashCard(token, t) {
  const el = document.querySelector(`[data-card="${token}"]`);
  if (!el || reduced || !prefs.motion) return;
  const big = t.isBuy && toUsd(t.usdAmount) > 300;
  const cls = big ? 'jolt' : t.isBuy ? 'flash-up' : 'flash-down';
  el.classList.remove('jolt', 'flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(cls);
}

// ── Token page ──
let side = 'buy';
let tf = 15;
let slippage = 2; // percent; audit M-3: low default, warning above 5%
let chart = null;

function renderToken(address) {
  const c = store.token(address);
  view = { name: 'token', token: address.toLowerCase() };
  if (!c) { $('#main').innerHTML = '<div class="empty">This coin was not found on this launchpad.</div>'; return; }
  document.title = `$${c.symbol} · ${c.name} | HALFSEC`;
  const ref = new URLSearchParams(location.search).get('ref');
  $('#main').innerHTML = `
    <div class="token">
      <div style="display:flex;flex-direction:column;gap:16px;min-width:0">
        <section class="panel" aria-labelledby="tok-h">
          <div class="panel-pad">
            <div class="token-head">
              ${avatar(c, 'lg')}
              <div style="min-width:0">
                <h1 id="tok-h">${esc(c.name)} <span class="muted" style="font-size:18px">$${esc(c.symbol)}</span> <button class="star" id="tok-watch" aria-pressed="${isWatched(c.address)}" aria-label="Watchlist: ${esc(c.symbol)}">★</button></h1>
                <div class="links">
                  <span class="addr">${short(c.address)}</span><button class="copy" data-copy="${c.address}" aria-label="Copy coin address">Copy</button>
                  <span class="muted">by ${short(c.creator)} · ${ago(c.createdAt)} ago</span>
                  ${[['website', 'Site'], ['twitter', 'X'], ['telegram', 'Telegram']].filter(([k]) => /^https:\/\//.test(c[k] || '')).map(([k, l]) => `<a class="badge" href="${esc(c[k])}" target="_blank" rel="noopener noreferrer">${l}</a>`).join('')}
                </div>
              </div>
            </div>
            ${c.description ? `<p class="muted" style="margin:12px 0 0">${esc(c.description)}</p>` : ''}
            <div class="token-stats" id="tok-stats"></div>
          </div>
          <div class="chart-bar" role="toolbar" aria-label="Candle size">
            ${[[1, '1s'], [15, '15s'], [60, '1m'], [300, '5m']].map(([s, l]) => `<button class="tf" data-tf="${s}" aria-pressed="${tf === s}">${l}</button>`).join('')}
            <span class="spacer"></span><span class="hint" id="last-price"></span>
          </div>
          <div class="chart-wrap"><canvas id="chart" role="img" aria-label="Price chart for ${esc(c.symbol)}"></canvas></div>
        </section>
        <section class="panel" aria-label="Trades and holders">
          <div class="tabs" role="tablist">
            <button class="tab" role="tab" id="tab-trades" aria-selected="true" aria-controls="pane">Trades</button>
            <button class="tab" role="tab" id="tab-holders" aria-selected="false" aria-controls="pane">Holders</button>
          </div>
          <div id="pane" role="tabpanel" style="max-height:520px;overflow:auto"></div>
        </section>
      </div>
      <aside class="trade-box">
        <section class="panel panel-pad" aria-label="Trade ${esc(c.symbol)}" style="display:flex;flex-direction:column;gap:14px">
          <div class="seg" role="group" aria-label="Buy or sell">
            <button class="buy" data-side="buy" aria-pressed="${side === 'buy'}">Buy</button>
            <button class="sell" data-side="sell" aria-pressed="${side === 'sell'}">Sell</button>
          </div>
          <div class="field">
            <label for="amt">${side === 'buy' ? 'You pay (pathUSD)' : `You sell ($${esc(c.symbol)})`}</label>
            <div class="input-row"><input id="amt" class="input num" inputmode="decimal" autocomplete="off" placeholder="0.00…"><span class="unit">${side === 'buy' ? 'USD' : esc(c.symbol)}</span></div>
          </div>
          <div class="presets">${side === 'buy' ? QUICK_BUYS.map((v) => `<button class="btn btn-sm num" data-preset="${v}">$${v}</button>`).join('') : [25, 50, 75, 100].map((v) => `<button class="btn btn-sm num" data-pct="${v}">${v}%</button>`).join('')}</div>
          <div class="quote" id="quote" aria-live="polite"></div>
          <div class="field"><label for="slip">Max slippage</label>
            <select id="slip" class="input">${[1, 2, 3, 5, 10].map((v) => `<option value="${v}" ${v === slippage ? 'selected' : ''}>${v}%</option>`).join('')}</select>
            <p class="hint" id="slip-warn" ${slippage > 5 ? '' : 'hidden'}>High slippage: someone can trade just before and after you and take part of your trade. Keep it at 1% to 3% when you can.</p></div>
          <button class="btn big-btn ${side === 'buy' ? 'btn-up' : 'btn-down'}" id="go" ${c.curve.migrated || (c.curve.graduated && side === 'buy') ? 'disabled' : ''}>${c.curve.migrated ? 'Graduated: trades moved to the DEX' : c.curve.graduated && side === 'buy' ? 'Sold out: selling still works until the DEX listing' : side === 'buy' ? `Buy $${esc(c.symbol)}` : `Sell $${esc(c.symbol)}`}</button>
          <div class="err" id="trade-err" role="alert"></div>
          <div class="hint" id="bal"></div>
        </section>
        <section class="panel panel-pad" aria-label="Bonding curve">
          <div class="stat-label">Bonding curve progress</div>
          <div class="stat-value" id="prog-val"></div>
          <div class="bar ${c.curve.graduated ? 'grad' : ''}"><i id="prog-bar"></i></div>
          <p class="hint" id="prog-hint" style="margin:10px 0 0"></p>
        </section>
        <section class="panel panel-pad" aria-label="Trade with an agent">
          <div class="stat-label">Trade this coin with an agent</div>
          <pre class="addr" style="white-space:pre-wrap;margin:8px 0 0" translate="no">halfsec_build_trade { address: "${c.address}", side: "buy", amount: 20 }</pre>
          <a class="hint" href="#/agents">Set up an agent</a>
        </section>
        <section class="panel panel-pad" aria-label="Hold and earn">
          <div class="stat-label">Hold and earn: stake $${esc(c.symbol)} for ${FEE_SHARES.find((f) => f.key === 'holders').bps / 100}% of every trade fee</div>
          <div id="stake-box" style="margin-top:8px"></div>
        </section>
        <section class="panel panel-pad" aria-label="Share">
          <div class="stat-label">KOLs: share your link and earn 10% of the fee on every trade it brings</div>
          <div class="links" style="margin-top:8px"><button class="btn btn-sm" id="share">Copy my referral link</button></div>
          ${ref ? `<p class="hint">Referred by ${short(ref)}</p>` : ''}
        </section>
      </aside>
    </div>`;

  $('#main').querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => navigator.clipboard.writeText(b.dataset.copy).then(() => toast('Address copied'), () => toast('Copy failed. Select the address and copy it.', true))));
  $('#main').querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => { side = b.dataset.side; renderToken(address); }));
  $('#main').querySelectorAll('[data-tf]').forEach((b) => b.addEventListener('click', () => { tf = Number(b.dataset.tf); renderToken(address); }));
  $('#main').querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { $('#amt').value = b.dataset.preset; updateQuote(); }));
  $('#main').querySelectorAll('[data-pct]').forEach((b) => b.addEventListener('click', async () => {
    const { token } = await source.balances(c.address); $('#amt').value = (toUsd((token * BigInt(b.dataset.pct)) / 100n)).toFixed(6); updateQuote();
  }));
  $('#slip').addEventListener('change', (e) => { slippage = Number(e.target.value); $('#slip-warn').hidden = slippage <= 5; updateQuote(); });
  $('#amt').addEventListener('input', updateQuote);
  $('#go').addEventListener('click', () => (store.wallet ? (side === 'buy' ? doBuy(c.address, usdUnits($('#amt').value || 0)) : doSell(c.address, usdUnits($('#amt').value || 0))) : connect()));
  $('#share').addEventListener('click', () => {
    const me = store.wallet?.address;
    if (!me) return connect();
    const url = `${location.origin}${location.pathname}?ref=${me}#/t/${c.address}`;
    navigator.clipboard.writeText(url).then(() => toast('Referral link copied'), () => toast('Copy failed. Your link: ' + url, true));
  });
  const tabs = ['trades', 'holders'];
  tabs.forEach((t) => $('#tab-' + t).addEventListener('click', () => { tabs.forEach((x) => $('#tab-' + x).setAttribute('aria-selected', String(x === t))); renderPane(c, t); }));
  renderPane(c, 'trades');
  $('#tok-watch').addEventListener('click', (e) => { const on = toggleWatch(c.address); e.currentTarget.setAttribute('aria-pressed', String(on)); toast(on ? 'Added to your watchlist' : 'Removed from your watchlist'); });
  renderStake(c);
  tokenStats(c);
  updateQuote();
  chart = drawChart(c);
}

function tokenStats(c) {
  const list = store.trades(c.address);
  const vol24 = list.filter((t) => t.timestamp > Date.now() / 1000 - 86400).reduce((a, t) => a + toUsd(t.usdAmount), 0);
  $('#tok-stats').innerHTML = [
    ['Market cap', fmtUsd(mcap(c), 0)],
    ['Price', fmtPrice(mcap(c) / 1e9)],
    ['Curve holds', fmtUsd(c.curve.realUsd, 0)],
    ['24h volume', fmtUsd(vol24, 0)],
    ['5m', pct(store.change(c.address, 300))],
  ].map(([l, v]) => `<div><div class="stat-label">${l}</div><div class="stat-value num" style="font-size:16px">${v}</div></div>`).join('');
  const p = progress(c);
  $('#prog-val').textContent = p.toFixed(2) + '%';
  $('#prog-bar').style.width = p + '%';
  const left = Number(CURVE_SUPPLY - c.curve.tokensSold) / U;
  $('#prog-hint').textContent = c.curve.graduated
    ? 'This coin sold out its curve and graduated. Its liquidity moves to a DEX pool.'
    : `${(left / 1e6).toFixed(1)}M coins left on the curve. When they sell out, the coin graduates and 200M coins plus the USD raised seed a DEX pool.`;
  $('#last-price').textContent = list.length ? 'Last ' + fmtPrice(list[list.length - 1].price) : '';
}

let tradeFilter = { side: 'all', min: '' };
const tradeOk = (t) => {
  const me = store.wallet?.address?.toLowerCase();
  if (tradeFilter.side === 'buy' && !t.isBuy) return false;
  if (tradeFilter.side === 'sell' && t.isBuy) return false;
  if (tradeFilter.side === 'mine' && (!me || t.trader.toLowerCase() !== me)) return false;
  const min = Number(tradeFilter.min);
  return !(min > 0 && toUsd(t.usdAmount) < min);
};

function renderPane(c, which) {
  const pane = $('#pane');
  if (which === 'holders') {
    const all = [...store.holdersOf(c.address).entries()].sort((a, b) => (b[1] > a[1] ? 1 : -1));
    const h = all.slice(0, 25);
    const pctOf = (b) => Number(b) / 1e13;
    const top10 = all.slice(0, 10).reduce((a, [, b]) => a + pctOf(b), 0);
    const dev = pctOf(store.holdersOf(c.address).get(c.creator.toLowerCase()) || 0n);
    const me = store.wallet?.address?.toLowerCase();
    pane.innerHTML = `<div class="holder-sum">
        <div><span class="stat-label">Holders</span><span class="stat-value num">${all.length}</span></div>
        <div><span class="stat-label">Top 10 hold</span><span class="stat-value num ${top10 >= 40 ? 'down' : ''}">${top10.toFixed(1)}%</span></div>
        <div><span class="stat-label">Dev holds</span><span class="stat-value num ${dev >= 10 ? 'down' : ''}">${dev.toFixed(1)}%</span></div>
      </div>
      <table><thead><tr><th>#</th><th>Wallet</th><th class="td-r">Share of supply</th></tr></thead><tbody>
      ${h.map(([a, b], i) => `<tr><td class="num">${i + 1}</td><td class="addr">${short(a)}${a === c.creator.toLowerCase() ? ' <span class="badge">dev</span>' : ''}${a === me ? ' <span class="badge">you</span>' : ''}</td><td class="td-r num"><span class="share"><i style="width:${Math.min(100, pctOf(b) * 4)}%"></i></span>${pctOf(b).toFixed(2)}%</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No holders yet</td></tr>'}
      </tbody></table><p class="hint" style="padding:0 16px">Counted from launchpad trades. The curve itself holds the unsold coins.</p>`;
    return;
  }
  const list = store.trades(c.address).slice(-300).reverse().filter(tradeOk).slice(0, 60);
  pane.innerHTML = `<div class="trade-filters" role="toolbar" aria-label="Filter trades">
      ${[['all', 'All'], ['buy', 'Buys'], ['sell', 'Sells'], ['mine', 'Mine']].map(([v, l]) => `<button class="chip" data-tside="${v}" aria-pressed="${tradeFilter.side === v}">${l}</button>`).join('')}
      <label class="visually-hidden" for="tmin">Smallest trade in USD</label>
      <input class="input num tmin" id="tmin" inputmode="decimal" placeholder="Min $" value="${esc(tradeFilter.min)}">
    </div>
    <table><thead><tr><th>Side</th><th>USD</th><th class="hide-sm">Coins</th><th>Wallet</th><th class="td-r">Age</th></tr></thead><tbody id="trade-rows">
    ${list.map((t) => tradeRow(t)).join('') || '<tr><td colspan="5" class="empty">No trades match.</td></tr>'}</tbody></table>`;
  pane.querySelectorAll('[data-tside]').forEach((b) => b.addEventListener('click', () => { tradeFilter.side = b.dataset.tside; renderPane(c, 'trades'); }));
  $('#tmin').addEventListener('change', (e) => { tradeFilter.min = e.target.value.replace(/[^0-9.]/g, ''); renderPane(c, 'trades'); });
}
const tradeRow = (t, isNew) => `<tr class="${isNew ? 'new' : ''} ${t.isBuy ? '' : 'sell'}"><td class="${t.isBuy ? 'up' : 'down'}">${t.isBuy ? 'Buy' : 'Sell'}</td><td class="num">${fmtUsd(t.usdAmount)}</td><td class="num hide-sm">${fmtTok(t.tokenAmount)}</td><td class="addr">${short(t.trader)}</td><td class="td-r muted">${ago(t.timestamp)}</td></tr>`;

function tokenLive(t) {
  const c = store.token(view.token);
  const rows = $('#trade-rows');
  if (rows && $('#tab-trades').getAttribute('aria-selected') === 'true' && tradeOk(t)) {
    if (rows.querySelector('.empty')) rows.innerHTML = '';
    rows.insertAdjacentHTML('afterbegin', tradeRow(t, true));
    while (rows.children.length > 60) rows.lastElementChild.remove();
  }
  tokenStats(c);
  chart?.redraw();
  if (side === 'buy' || side === 'sell') updateQuoteSoon();
}

let qTimer = null;
function updateQuoteSoon() { clearTimeout(qTimer); qTimer = setTimeout(updateQuote, 250); }
async function updateQuote() {
  const c = store.token(view.token);
  if (!c) return;
  const raw = Number($('#amt')?.value || 0);
  const box = $('#quote');
  const bal = await source.balances(c.address).catch(() => null);
  if (bal && store.wallet) $('#bal').textContent = `Balance: ${fmtUsd(bal.usd)} · ${fmtTok(bal.token)} $${c.symbol}`;
  else $('#bal').textContent = store.wallet ? '' : 'Connect a wallet to trade.';
  if (!raw || raw <= 0) { box.innerHTML = '<div><span class="muted">Enter an amount to see the quote</span></div>'; return; }
  const amt = usdUnits(raw);
  try {
    if (side === 'buy') {
      const q = await source.quoteBuy(c.address, amt);
      box.innerHTML = `<div><span class="muted">You get</span><b class="num">${fmtTok(q.tokensOut)} $${esc(c.symbol)}</b></div>
        <div><span class="muted">Fee (2%)</span><span class="num">${fmtUsd(q.fee)}</span></div>
        ${q.usdUsed < amt ? `<div><span class="muted">Last coins on the curve</span><span class="num">only ${fmtUsd(q.usdUsed)} is used</span></div>` : ''}
        <div><span class="muted">Min received at ${slippage}% slippage</span><span class="num">${fmtTok((q.tokensOut * BigInt(100 - slippage)) / 100n)}</span></div>`;
    } else {
      const q = await source.quoteSell(c.address, amt);
      box.innerHTML = `<div><span class="muted">You get</span><b class="num">${fmtUsd(q.usdOut)}</b></div>
        <div><span class="muted">Fee (2%)</span><span class="num">${fmtUsd(q.fee)}</span></div>
        <div><span class="muted">Min received at ${slippage}% slippage</span><span class="num">${fmtUsd((q.usdOut * BigInt(100 - slippage)) / 100n)}</span></div>`;
    }
  } catch (e) { box.innerHTML = `<div class="err">${esc(e.shortMessage || e.message)}</div>`; }
}

async function doBuy(token, usdIn) {
  if (!store.wallet) return connect();
  if (usdIn <= 0n) return toast('Enter an amount first', true);
  try {
    const q = await source.quoteBuy(token, usdIn);
    const min = (q.tokensOut * BigInt(100 - slippage)) / 100n;
    toast(`Buying ${fmtUsd(usdIn)} of $${store.token(token).symbol}…`);
    await source.buy(token, usdIn, min, new URLSearchParams(location.search).get('ref'));
    toast(`Bought about ${fmtTok(q.tokensOut)} $${store.token(token).symbol}`);
    if (view.name === 'token') updateQuote();
  } catch (e) { toast(e.shortMessage || e.reason || e.message, true); }
}
async function doSell(token, tokensIn) {
  if (tokensIn <= 0n) return toast('Enter an amount first', true);
  try {
    const q = await source.quoteSell(token, tokensIn);
    const min = (q.usdOut * BigInt(100 - slippage)) / 100n;
    toast(`Selling ${fmtTok(tokensIn)} $${store.token(token).symbol}…`);
    await source.sell(token, tokensIn, min, new URLSearchParams(location.search).get('ref'));
    toast(`Sold for about ${fmtUsd(q.usdOut)}`);
    updateQuote();
  } catch (e) { toast(e.shortMessage || e.reason || e.message, true); }
}

// ── Fee split and holder staking ──
function feeSplitHtml() {
  return `<div class="fee-split" aria-label="Where the 2% trade fee goes">
    <div class="stat-label">Where the ${TRADE_FEE_BPS / 100}% trade fee goes</div>
    <ul class="fee-list">${FEE_SHARES.map((s) => `<li><span class="fee-bar" style="--w:${s.bps / 100}%"></span><b class="num">${s.bps / 100}%</b> ${s.label}<span class="muted"> · ${s.note}</span></li>`).join('')}</ul>
    <p class="hint" style="margin:6px 0 0">A share with nobody to take it (no KOL, no agent, nobody staking) goes to the platform.</p>
  </div>`;
}

async function renderStake(c) {
  const box = $('#stake-box');
  if (!box) return;
  if (!store.wallet) { box.innerHTML = `<button class="btn btn-sm" id="stake-connect">Connect to Stake</button>`; $('#stake-connect').addEventListener('click', connect); return; }
  if (!source.stakeInfo) { box.innerHTML = '<p class="hint">Staking is not available on this source.</p>'; return; }
  const [info, { token: bag }] = await Promise.all([source.stakeInfo(c.address), source.balances(c.address)]);
  box.innerHTML = `
    <div class="quote">
      <div><span class="muted">You staked</span><span class="num">${fmtTok(info.staked)}</span></div>
      <div><span class="muted">Earned, not yet collected</span><span class="num">${fmtUsd(info.pending)}</span></div>
      <div><span class="muted">Your share of holder rewards</span><span class="num">${info.total > 0n ? ((Number(info.staked) / Number(info.total)) * 100).toFixed(2) : '0.00'}%</span></div>
    </div>
    <div class="links" style="margin-top:8px">
      <button class="btn btn-sm" id="stake-all" ${bag > 0n ? '' : 'disabled'}>Stake all</button>
      <button class="btn btn-sm" id="unstake-all" ${info.staked > 0n ? '' : 'disabled'}>Unstake all</button>
      <button class="btn btn-sm" id="harvest" ${info.pending > 0n ? '' : 'disabled'}>Collect rewards</button>
    </div>
    <p class="hint" style="margin:8px 0 0">Staked coins stay yours and can be unstaked any time. Collected rewards join your fees on the Portfolio page.</p>`;
  const act = (id, fn, msg) => $(id).addEventListener('click', async () => { try { await fn(); toast(msg); renderStake(c); } catch (e) { toast(e.shortMessage || e.reason || e.message, true); } });
  act('#stake-all', () => source.stake(c.address, bag), `Staked your $${c.symbol}`);
  act('#unstake-all', () => source.unstake(c.address, info.staked), `Unstaked your $${c.symbol}`);
  act('#harvest', () => source.harvest(c.address), 'Rewards collected');
}

// ── Chart: candles built from curve trades ──
function drawChart(c) {
  const cv = $('#chart');
  const ctx = cv.getContext('2d');
  function candles() {
    const list = store.trades(c.address);
    const out = [];
    let cur = null;
    let prevClose = Number(4000) / 1.073e9;
    for (const t of list) {
      const b = Math.floor(t.timestamp / tf) * tf;
      if (!cur || cur.t !== b) { if (cur) { out.push(cur); prevClose = cur.c; } cur = { t: b, o: prevClose, h: Math.max(prevClose, t.price), l: Math.min(prevClose, t.price), c: t.price, v: toUsd(t.usdAmount) }; }
      else { cur.h = Math.max(cur.h, t.price); cur.l = Math.min(cur.l, t.price); cur.c = t.price; cur.v += toUsd(t.usdAmount); }
    }
    if (cur) out.push(cur);
    return out.slice(-90);
  }
  function redraw() {
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const data = candles();
    const css = getComputedStyle(document.documentElement);
    const up = css.getPropertyValue('--up').trim(), down = css.getPropertyValue('--down').trim(), line = css.getPropertyValue('--line').trim(), muted = css.getPropertyValue('--muted').trim();
    if (!data.length) { ctx.fillStyle = muted; ctx.font = '13px Inter, sans-serif'; ctx.fillText('No trades yet', 16, 28); return; }
    const padR = 70, volH = h * 0.18, top = 12, bottom = h - volH - 8;
    const hi = Math.max(...data.map((d) => d.h)), lo = Math.min(...data.map((d) => d.l));
    const span = hi - lo || hi * 0.01;
    const y = (p) => top + (1 - (p - lo) / span) * (bottom - top);
    const n = Math.max(data.length, 30);
    const cw = (w - padR - 12) / n;
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.fillStyle = muted; ctx.font = '11px Inter, system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
      const p = lo + (span * i) / 4, yy = y(p);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w - padR, yy); ctx.stroke();
      ctx.fillText(p < 0.0001 ? p.toExponential(2) : p.toFixed(6), w - padR + 6, yy + 4);
    }
    const vmax = Math.max(...data.map((d) => d.v)) || 1;
    data.forEach((d, i) => {
      const x = 8 + (i + (n - data.length)) * cw;
      const col = d.c >= d.o ? up : down;
      ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x + cw / 2, y(d.h)); ctx.lineTo(x + cw / 2, y(d.l)); ctx.stroke();
      const yo = y(d.o), yc = y(d.c);
      ctx.fillRect(x + cw * 0.15, Math.min(yo, yc), cw * 0.7, Math.max(1, Math.abs(yc - yo)));
      ctx.globalAlpha = 0.35; ctx.fillRect(x + cw * 0.15, h - (d.v / vmax) * volH, cw * 0.7, (d.v / vmax) * volH); ctx.globalAlpha = 1;
    });
    const last = data[data.length - 1];
    ctx.setLineDash([3, 3]); ctx.strokeStyle = last.c >= last.o ? up : down;
    ctx.beginPath(); ctx.moveTo(0, y(last.c)); ctx.lineTo(w - padR, y(last.c)); ctx.stroke(); ctx.setLineDash([]);
  }
  let raf = 0;
  const api = { redraw: () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); } };
  new ResizeObserver(api.redraw).observe(cv);
  redraw();
  return api;
}

// ── Create ──
function renderCreate() {
  view = { name: 'create', token: null };
  document.title = 'Launch a coin | HALFSEC';
  $('#main').innerHTML = `
    <h1 class="page">Launch a coin on Tempo</h1>
    <p class="sub">One transaction. Fixed 1B supply, nobody can mint more. $1 launch fee and a 2% trade fee, and a quarter of every trade fee on your coin is yours.</p>
    <div class="create">
      <form class="panel panel-pad form" id="create-form" novalidate>
        <div class="grid-2">
          <div class="field"><label for="f-name">Coin name</label><input class="input" id="f-name" name="name" maxlength="32" required autocomplete="off" placeholder="Half Second Hound…"></div>
          <div class="field"><label for="f-sym">Ticker</label><input class="input" id="f-sym" name="symbol" maxlength="10" required autocomplete="off" spellcheck="false" placeholder="HSH…"></div>
        </div>
        <fieldset class="logo-box">
          <legend>Coin image</legend>
          <div class="logo-row">
            <div class="logo-thumb" id="logo-thumb" aria-hidden="true"></div>
            <div class="logo-actions">
              <label class="btn" for="f-file">Upload Image</label>
              <input class="visually-hidden" id="f-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
              <button class="btn" type="button" id="logo-clear" hidden>Remove</button>
              <span class="hint">PNG, JPG, WebP or GIF, up to 8 MB. It's cropped to a square.</span>
            </div>
          </div>
          <div class="field"><label for="f-prompt">Or describe it and let AI make it</label>
            <textarea class="input" id="f-prompt" maxlength="300" placeholder="A grinning shiba in a racing helmet, neon green background…"></textarea></div>
          <div class="ai-row">
            <div class="seg ai-seg" role="group" aria-label="AI image maker">${AI_MODELS.map((m, i) => `<button type="button" data-model="${m.id}" aria-pressed="${i === 0}">${m.label}</button>`).join('')}</div>
            <button class="btn btn-acc" type="button" id="logo-gen">Make image</button>
          </div>
          <p class="hint" id="logo-status" role="status">${ACTIVE.launchpad ? 'Each AI image takes a few seconds.' : 'Preview: the AI button draws sample art here. On the live site it calls ChatGPT or Grok.'}</p>
          <div class="field"><label for="f-logo">Or paste an image link (https)</label><input class="input" id="f-logo" name="logoURI" type="url" maxlength="256" inputmode="url" placeholder="https://yoursite.com/coin.png…"></div>
        </fieldset>
        <div class="field"><label for="f-desc">Description</label><textarea class="input" id="f-desc" name="description" maxlength="280" placeholder="One line people will repeat."></textarea></div>
        <div class="grid-2">
          <div class="field"><label for="f-x">X link</label><input class="input" id="f-x" name="twitter" type="url" inputmode="url" placeholder="https://x.com/yourcoin…"></div>
          <div class="field"><label for="f-tg">Telegram link</label><input class="input" id="f-tg" name="telegram" type="url" inputmode="url" placeholder="https://t.me/yourcoin…"></div>
        </div>
        <div class="field"><label for="f-web">Website</label><input class="input" id="f-web" name="website" type="url" inputmode="url" placeholder="https://yoursite.com…"></div>
        <div class="field"><label for="f-dev">Your first buy (optional, USD)</label>
          <div class="input-row"><input class="input num" id="f-dev" name="devBuy" inputmode="decimal" placeholder="0…"><span class="unit">USD</span></div>
          <span class="hint">Lands in the same transaction as the launch, so you buy first at the starting price.</span></div>
        <div class="err" id="create-err" role="alert"></div>
        ${feeSplitHtml()}
        <button class="btn btn-acc big-btn" type="submit">${store.wallet ? 'Launch coin' : 'Connect wallet to launch'}</button>
      </form>
      <aside class="panel" aria-label="Preview of your coin">
        <div class="col-head"><h2>Preview</h2></div>
        <div id="create-preview"></div>
      </aside>
    </div>`;
  const form = $('#create-form');
  const live = Boolean(ACTIVE.launchpad);
  let logoData = ''; // preview only: a local image that never leaves the browser
  let model = AI_MODELS[0].id;
  const logoNow = () => logoData || $('#f-logo').value.trim();
  const status = (msg, bad = false) => { const el = $('#logo-status'); el.textContent = msg; el.classList.toggle('err', bad); };
  const setLogo = (src) => {
    if (live) { $('#f-logo').value = src; logoData = ''; } else { logoData = src; $('#f-logo').value = ''; }
    $('#logo-clear').hidden = !src;
    preview();
  };
  const busy = (on) => { for (const b of [$('#logo-gen'), $('#f-file')]) b.disabled = on; $('#logo-gen').textContent = on ? 'Making…' : 'Make Image'; };
  const preview = () => {
    const d = Object.fromEntries(new FormData(form));
    const logo = logoNow();
    const c = { address: '0x0', name: d.name || 'Your coin', symbol: (d.symbol || 'TICKER').toUpperCase(), logoURI: logo, creator: store.wallet?.address || '0x0000000000000000000000000000000000000000', createdAt: Date.now() / 1000, hue: 72, curve: { virtualUsd: 4000n * 1000000n, virtualTokens: 1073000000n * 1000000n, tokensSold: 0n, realUsd: 0n, graduated: false } };
    $('#create-preview').innerHTML = `<div class="card" style="border:0">${avatar(c)}<div class="card-main"><div class="card-title"><b>${esc(c.name)}</b><span>$${esc(c.symbol)}</span></div><div class="card-meta"><span class="num">MC ${fmtUsd(mcap(c), 0)}</span><span>now</span></div><div class="bar"><i style="width:0%"></i></div></div></div>
      <p class="hint" style="padding:0 14px 14px">${esc(d.description || 'Your description shows here.')}</p>`;
  };
  const paintThumb = () => {
    const logo = logoNow();
    $('#logo-thumb').innerHTML = logo && (/^https:\/\//i.test(logo) || logo.startsWith('data:image/')) ? `<img src="${esc(logo)}" alt="">` : '<span>No image yet</span>';
  };
  const basePreview = preview;
  const fullPreview = () => { basePreview(); paintThumb(); };
  form.addEventListener('input', fullPreview);
  $('#f-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    busy(true); status('Preparing your image…');
    try {
      const square = await squareImage(file);
      setLogo(live ? await uploadLogo(square) : square);
      status(live ? 'Image uploaded.' : 'Image added. In the preview it stays on this device.');
    } catch (err2) { status(err2.message, true); } finally { busy(false); paintThumb(); }
  });
  form.querySelector('.ai-seg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-model]');
    if (!b) return;
    model = b.dataset.model;
    for (const x of form.querySelectorAll('.ai-seg button')) x.setAttribute('aria-pressed', String(x === b));
  });
  $('#logo-gen').addEventListener('click', async () => {
    const prompt = $('#f-prompt').value.trim();
    if (prompt.length < 3) { status('Describe the image first.', true); $('#f-prompt').focus(); return; }
    const label = AI_MODELS.find((m) => m.id === model).label;
    busy(true); status(`${label} is making your image…`);
    try {
      if (live) setLogo(await generateLogo(model, prompt));
      else setLogo(sampleArt(prompt, $('#f-sym').value));
      status(live ? `${label} made this image. Make another or keep it.` : `Sample art for the preview. On the live site ${label} makes the real image.`);
    } catch (err2) { status(err2.message, true); } finally { busy(false); paintThumb(); }
  });
  $('#logo-clear').addEventListener('click', () => { setLogo(''); paintThumb(); status('Image removed.'); });
  fullPreview();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!store.wallet) return connect();
    const d = Object.fromEntries(new FormData(form));
    const err = $('#create-err');
    err.textContent = '';
    const sym = (d.symbol || '').trim().toUpperCase();
    if (!d.name.trim()) return (err.textContent = 'Give your coin a name.', $('#f-name').focus());
    if (!/^[A-Z0-9]{2,10}$/.test(sym)) return (err.textContent = 'Ticker: 2 to 10 letters or numbers.', $('#f-sym').focus());
    for (const k of ['logoURI', 'twitter', 'telegram', 'website']) if (d[k] && !/^https:\/\//i.test(d[k])) return (err.textContent = 'Links must start with https://', $(`[name="${k}"]`).focus());
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Launching…';
    try {
      const addr = await source.launch({ name: d.name.trim(), symbol: sym, logoURI: logoNow(), description: d.description || '', website: d.website || '', twitter: d.twitter || '', telegram: d.telegram || '', devBuyUsd: usdUnits(d.devBuy || 0), devBuyMinTokens: 0n });
      toast(`$${sym} is live`);
      location.hash = '#/t/' + addr;
    } catch (e2) { err.textContent = e2.shortMessage || e2.reason || e2.message; btn.disabled = false; btn.textContent = 'Launch coin'; }
  });
}

// ── Portfolio ──
async function renderMe() {
  view = { name: 'me', token: null };
  document.title = 'Portfolio | HALFSEC';
  const w = store.wallet;
  if (!w) {
    $('#main').innerHTML = `<h1 class="page">Your portfolio</h1><p class="sub">Connect a wallet to see your coins, your launches and the fees you've earned.</p><button class="btn btn-acc" id="me-connect">Connect wallet</button>`;
    $('#me-connect').addEventListener('click', connect);
    return;
  }
  const me = w.address.toLowerCase();
  const bags = store.tokens().map((c) => ({ c, bal: store.holdersOf(c.address).get(me) || 0n })).filter((x) => x.bal > 0n);
  const mine = store.tokens().filter((c) => c.creator.toLowerCase() === me);
  const { usd } = await source.balances(null).catch(() => ({ usd: 0n }));
  const fees = await source.claimable().catch(() => 0n);
  $('#main').innerHTML = `
    <h1 class="page">Your portfolio</h1>
    <p class="sub"><span class="addr">${w.address}</span>${w.preview ? ' <span class="badge">preview wallet</span>' : ''}</p>
    <div class="hero-stats" style="margin-bottom:16px">
      <div><div class="stat-label">pathUSD</div><div class="stat-value">${fmtUsd(usd)}</div></div>
      <div><div class="stat-label">Coins held</div><div class="stat-value">${bags.length}</div></div>
      <div><div class="stat-label">Fees to claim</div><div class="stat-value">${fmtUsd(fees)}</div></div>
    </div>
    <p class="hint" style="margin:-6px 0 16px">Fees to claim adds up your trade cashback, your creator share, your KOL and agent shares, and holder rewards you've collected.</p>
    <div class="hero-actions" style="margin-bottom:16px">
      <button class="btn btn-acc" id="claim" ${fees > 0n ? '' : 'disabled'}>Claim fees</button>
      ${ACTIVE.faucetRpc || w.preview ? '<button class="btn" id="fund">Get test USD</button>' : ''}
    </div>
    <div class="board two">
      <div class="col"><div class="col-head"><h2>Coins you hold</h2></div><div class="col-list">${bags.map(({ c, bal }) => `<div class="card">${avatar(c)}<div class="card-main"><div class="card-title"><a class="card-link" href="#/t/${c.address}"><b>${esc(c.name)}</b></a><span translate="no">$${esc(c.symbol)}</span></div><div class="card-meta"><span class="num">${fmtTok(bal)} coins</span><span class="num">≈ ${fmtUsd((toUsd(bal) * mcap(c)) / 1e9)}</span></div></div><div class="card-side">${pct(store.change(c.address, 300))}</div></div>`).join('') || '<div class="empty">No coins yet.</div>'}</div></div>
      <div class="col"><div class="col-head"><h2>Coins you launched</h2></div><div class="col-list">${mine.map(card).join('') || '<div class="empty">You haven\'t launched a coin yet.</div>'}</div></div>
    </div>
    ${portfolioSection()}`;
  $('#claim').addEventListener('click', async () => { try { await source.claim(); toast('Fees claimed'); renderMe(); } catch (e) { toast(e.shortMessage || e.message, true); } });
  $('#fund')?.addEventListener('click', async () => { try { await source.fund(); toast('Test USD requested'); setTimeout(renderMe, 2500); } catch (e) { toast(e.shortMessage || e.message, true); } });
}


// ── Agents ──
function renderAgents() {
  view = { name: 'agents', token: null };
  document.title = 'Agents | HALFSEC';
  const cfg = JSON.stringify({ mcpServers: { halfsec: { command: 'node', args: ['agent/mcp-server.mjs'], env: { HALFSEC_RPC: ACTIVE.rpc, HALFSEC_LAUNCHPAD: ACTIVE.launchpad || '0x… (after deploy)' } } } }, null, 2);
  $('#main').innerHTML = `
    <h1 class="page">Agents trade here too</h1>
    <p class="sub">Same coins, same curve, same app. An AI agent connects to HALFSEC, reads the market and launches or trades with its own wallet. People see every agent trade on the same board.</p>
    <div class="board" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:16px">
      ${[
        ['1. Connect', 'Add the HALFSEC server to Claude or any MCP-capable agent. It reads the launchpad and builds transactions. It never holds keys.'],
        ['2. Give it a leash', 'On Tempo, hand the agent an access key with a spending limit and an expiry, not your main key. Fees come out in dollars.'],
        ['3. Let it work and earn', 'Eight tools: list coins, read a coin, quote, build a trade or a launch, stake and claim, check fees and balances. Every trade an agent sends pays it ' + FEE_SHARES.find((f) => f.key === 'agent').bps / 100 + '% of the fee.'],
      ].map(([h, p]) => `<div class="col" style="min-height:0"><div class="col-head"><h2>${h}</h2></div><p class="muted" style="padding:14px;margin:0">${p}</p></div>`).join('')}
    </div>
    <section class="panel panel-pad" aria-labelledby="mcp-h">
      <h2 id="mcp-h" style="margin:0 0 8px;font:600 16px/1.2 var(--font-display)">MCP config</h2>
      <pre class="addr" style="white-space:pre-wrap;margin:0 0 12px;background:var(--surface-2);padding:12px;border-radius:var(--r-2)" translate="no">${esc(cfg)}</pre>
      <p class="hint" style="margin:0 0 12px">No local install? Point your agent at the remote MCP endpoint <span class="addr" translate="no">POST /api/mcp</span> or the REST API at <span class="addr" translate="no">/api/v1</span>. Agents pay the launch fee, buys and network fees in pathUSD.</p>
      <div class="links"><button class="btn btn-sm" id="copy-cfg">Copy config</button><a class="btn btn-sm" href="llms.txt">Read llms.txt</a></div>
    </section>
    <section class="panel panel-pad" style="margin-top:16px">${feeSplitHtml()}<p class="hint" style="margin:8px 0 0">Agents pass their own payout address as <span class="addr" translate="no">agent</span> on halfsec_build_trade and halfsec_build_launch.</p></section>`;
  $('#copy-cfg').addEventListener('click', () => navigator.clipboard.writeText(cfg).then(() => toast('Config copied'), () => toast('Copy failed. Select the config and copy it.', true)));
}

// ── Shell wiring ──
$('#wallet-btn').addEventListener('click', () => (store.wallet ? (location.hash = '#/me') : connect()));
$('#tape-pause').addEventListener('click', (e) => {
  const tr = $('#tape-track');
  const paused = tr.style.animationPlayState === 'paused';
  tr.style.animationPlayState = paused ? 'running' : 'paused';
  e.currentTarget.textContent = paused ? 'Pause' : 'Play';
  e.currentTarget.setAttribute('aria-label', paused ? 'Pause trade ticker' : 'Play trade ticker');
});
setInterval(() => { if (view.name === 'home') renderBoard(); }, 5000);
boot();
