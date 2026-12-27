// HALFSEC app shell: tokenized real assets and credit pools on Tempo.
// The board, the hero and every page read the HALFSEC contracts through chain.js; the block counter reads Tempo.
import { ACTIVE } from './config.js';
import * as C from './chain.js';
import { blockRing } from './ring.js';
import { renderAssets, renderAsset, renderCredit, renderPool, renderPulse, renderLaunch, renderPortfolio, renderAgents, featured, raiseBars, isBusy } from './rwa.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOCALE = navigator.languages?.[0] || 'en-US';
const usd = (n) => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const usdC = (n) => (n >= 1e4 ? new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(n) : usd(n));

function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.setAttribute('role', bad ? 'alert' : 'status');
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), bad ? 7000 : 4200);
}

// ── Sign in with the browser's wallet ──
async function signIn() {
  try {
    await C.connect();
    renderWallet();
    toast(ACTIVE.testnet ? `Signed in on ${ACTIVE.label}. Money here is test money.` : 'Signed in.');
    route(true);
  } catch (e) {
    toast(C.friendly(e), true);
  }
}
function signOut() {
  C.disconnect();
  renderWallet();
  toast('Signed out');
  route(true);
}
function renderWallet() { $('#wallet-btn').textContent = C.me() ? C.short(C.me()) : 'Sign in'; }

const ctx = { wallet: C.me, connect: signIn, signOut, toast, block: () => clock.number };

// ── Block clock: the latest Tempo block, polled every second ──
const clock = { number: 0 };
let heroRing = null;
let view = '';
let lastBeat = 0;
function onBlock(n) {
  clock.number = n;
  $('#block-num').textContent = n.toLocaleString('en-US');
  if (reduced || Date.now() - lastBeat < 300) return;
  lastBeat = Date.now();
  const dot = $('#pulse-dot');
  dot.classList.remove('beat'); void dot.offsetWidth; dot.classList.add('beat');
  if (view === 'home') heroRing?.advance();
}
async function startClock() {
  const blk = $('.blk');
  let last = 0, busy = false, misses = 0;
  const tick = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const n = Number(await C.client.request({ method: 'eth_blockNumber' }));
      misses = 0;
      blk.title = `Latest ${ACTIVE.label} block`;
      if (n > last) {
        const steps = last ? Math.min(n - last, 4) : 1;
        for (let i = 1; i <= steps; i++) setTimeout(() => onBlock(n - steps + i), ((i - 1) * 1000) / steps);
        last = n;
      }
    } catch {
      if (++misses >= 3) { blk.title = `Cannot reach ${ACTIVE.label} right now`; $('#block-num').textContent = 'offline'; }
    }
    busy = false;
  };
  await tick();
  setInterval(tick, 1000);
}

// ── Home: the Signal hero (the featured live offering), then the Pulse board ──
let board = null;
function renderHome(main) {
  document.title = 'HALFSEC: real assets and credit on Tempo';
  main.innerHTML = `
    <section class="hero" aria-labelledby="hero-h">
      <canvas class="ring" id="hero-ring" aria-hidden="true"></canvas>
      <div class="hero-copy">
        <h1 id="hero-h">Every half second,<br><span>a new market clears.</span></h1>
        <p>Invoices, private credit, real estate and credit pools on one live board. Built for people and their agents, settled on Tempo.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#/" id="open-board">Open the board</a>
          <a class="btn" href="#/agents">Connect an agent</a>
        </div>
      </div>
      <div class="tframe" id="tframe"></div>
      <p class="hero-note" id="hero-note"></p>
    </section>
    <div id="pulse"></div>`;
  $('#open-board').addEventListener('click', (e) => { e.preventDefault(); $('#board')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); });
  drawHero();
  heroRing?.stop();
  heroRing = blockRing($('#hero-ring'));
  board = renderPulse($('#pulse'), ctx);
}

let heroAmt = '2,400';
function drawHero() {
  const frame = $('#tframe');
  if (!frame) return;
  const note = $('#hero-note');
  const m = C.state.mode;
  note.innerHTML = m === 'live' ? `<span class="badge hot">Live</span> Read from the HALFSEC contracts on ${esc(ACTIVE.label)}.${ACTIVE.testnet ? ' Test money only.' : ''}`
    : m === 'preview' ? '<span class="badge warn">Preview</span> Sample offerings: the contracts are not deployed on this network yet.'
      : m === 'error' ? `<span class="badge warn">Offline</span> ${esc(C.state.error)}` : '<span class="badge">Loading</span> Reading the chain…';
  const o = featured();
  if (!o) {
    frame.classList.add('empty-frame');
    frame.innerHTML = `<div class="tframe-main"><h3>${m === 'loading' ? 'Reading the chain…' : 'No open offerings yet'}</h3><small>${m === 'loading' ? '' : 'The first business to launch appears here.'}</small>${m === 'loading' ? '' : '<p><a class="btn btn-acc" href="#/launch">Launch an offering</a></p>'}</div>`;
    return;
  }
  frame.classList.remove('empty-frame');
  const prev = $('#t-amt');
  if (prev) heroAmt = prev.value;
  const bars = raiseBars(o);
  const term = o.maturity ? `matures ${new Date(o.maturity * 1000).toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' })}` : 'open-ended';
  frame.innerHTML = `
    <div class="tframe-main">
      <h3><a class="card-link" href="${o.href}">${esc(o.name)}</a></h3>
      <small>${esc(o.classLabel)} · ${term} · ${new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(o.yieldPct)}% target · ${o.sample ? 'sample data' : `${usdC(o.raised)} committed of ${usdC(o.cap)}`}</small>
      <div class="tchart" role="img" aria-label="Money committed to ${esc(o.name)} over time, as a share of its raise target">${o.cap && !o.sample ? `<span class="tsoft" style="bottom:${Math.min(100, (o.softCap / o.cap) * 100).toFixed(1)}%"></span>` : ''}${bars.map((x) => `<i class="${x.drop ? 'd' : ''}" style="height:${Math.max(1.5, Math.min(100, x.h * 100)).toFixed(1)}%"></i>`).join('')}</div>
      <small class="tcap">${o.sample ? 'Sample curve' : `Committed over time, from each investment on chain · dashed line: succeeds at ${usdC(o.softCap)} · top: ${usdC(o.cap)}`}</small>
    </div>
    <div class="tframe-side">
      <small>Invest</small>
      <div class="tseg" role="group" aria-label="Invest or see your position"><button type="button" data-side="buy" aria-pressed="true">Invest</button><button type="button" data-side="me" aria-pressed="false">Your position</button></div>
      <label class="visually-hidden" for="t-amt">Amount in pathUSD</label>
      <div class="tinp"><input id="t-amt" class="num" inputmode="decimal" value="${esc(heroAmt)}" autocomplete="off"><span>USD</span></div>
      <div class="tq" id="t-quote"></div>
      <button class="tgo" type="button" id="t-go">Invest in ${esc(o.symbol.replace(/^DEMO-/, ''))}</button>
    </div>`;
  const amt = $('#t-amt'), q = $('#t-quote');
  const val = () => Number(String(amt.value).replace(/[^0-9.]/g, '')) || 0;
  const quote = () => {
    const v = val();
    const units = o.sample ? v / o.price : C.usdOf(v > 0 ? C.tokensFor(o, v) : 0n);
    q.innerHTML = `<div><span>You receive</span><span>${units.toLocaleString(LOCALE, { maximumFractionDigits: 2 })} ${esc(o.symbol.replace(/^DEMO-/, ''))}</span></div><div><span>Price</span><span>${usd(o.price)}</span></div><div><span>Settles in</span><span>~0.5 s</span></div>`;
  };
  amt.addEventListener('input', () => { heroAmt = amt.value; quote(); });
  amt.addEventListener('blur', () => { const v = val(); amt.value = v ? v.toLocaleString('en-US') : ''; /* the parser above reads en-US grouping */ heroAmt = amt.value; });
  frame.querySelector('[data-side="me"]').addEventListener('click', () => { location.hash = '#/me'; });
  $('#t-go').addEventListener('click', () => {
    try { sessionStorage.setItem('halfsec.prefill', JSON.stringify({ id: o.id, amt: val() })); } catch { /* the asset page starts at its default amount */ }
    location.hash = o.href;
  });
  quote();
}

// ── Router ──
let current = null;
function route(keepScroll = false) {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 't' || name === 'create') { location.replace(name === 'create' ? '#/launch' : '#/'); return; } // old links
  const navKey = { '': 'home', asset: 'assets', pool: 'credit' }[name] ?? name;
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (!keepScroll) window.scrollTo(0, 0);
  const main = $('#main');
  board = null;
  current = null;
  view = navKey;
  if (name === 'assets') current = renderAssets(main, ctx);
  else if (name === 'asset' && arg) current = renderAsset(main, ctx, arg);
  else if (name === 'credit') current = renderCredit(main, ctx);
  else if (name === 'pool' && arg) current = renderPool(main, ctx, arg);
  else if (name === 'launch') current = renderLaunch(main, ctx);
  else if (name === 'me') current = renderPortfolio(main, ctx);
  else if (name === 'agents') current = renderAgents(main, ctx);
  else { view = 'home'; renderHome(main); }
}

// Chain updates: new events, the user's own transactions, or the first load.
C.onUpdate(() => {
  renderWallet();
  if (view === 'home') { if (!isBusy() && document.activeElement?.id !== 't-amt') drawHero(); board?.update(); }
  else current?.update?.();
});

// ── Shell wiring ──
$('#wallet-btn').addEventListener('click', () => (C.me() ? (location.hash = '#/me') : signIn()));
$('.skip').addEventListener('click', (e) => { e.preventDefault(); $('#main').focus(); });
window.addEventListener('hashchange', () => route());
await C.restore();
renderWallet();
route();
startClock();
C.start();
