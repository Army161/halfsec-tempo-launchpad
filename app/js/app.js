// HALFSEC app shell: tokenized real assets and credit pools on Tempo.
// Test mode: sample offerings and fake money; nothing is on-chain yet. The block counter reads Tempo when it can.
import { ACTIVE } from './config.js';
import { blockRing } from './ring.js';
import { ASSETS, renderAssets, renderAsset, renderCredit, renderPool, renderPulse, renderLaunch, renderPortfolio, renderAgents, simulateInvestment } from './rwa.js';

const $ = (s, el = document) => el.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const short = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');
const usd = (n) => new Intl.NumberFormat(navigator.languages?.[0] || 'en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

function toast(msg, bad = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : '');
  el.setAttribute('role', 'status');
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 4200);
}

// ── Sign in: the browser's wallet when there is one, otherwise a preview wallet kept in this browser ──
const WALLET_KEY = 'halfsec.wallet.v1';
const SESSION_KEY = 'halfsec.session.v1';
let wallet = null;
const remember = (mode) => { try { if (mode) localStorage.setItem(SESSION_KEY, mode); else localStorage.removeItem(SESSION_KEY); } catch { /* sign-in lasts this visit only */ } };
// Restore a sign-in from an earlier visit without prompting.
async function restore() {
  let mode = null;
  try { mode = localStorage.getItem(SESSION_KEY); } catch { /* storage may be blocked */ }
  try {
    if (mode === 'preview') { const address = localStorage.getItem(WALLET_KEY); if (address) wallet = { address, preview: true }; }
    if (mode === 'wallet' && window.ethereum?.request) { const [address] = await window.ethereum.request({ method: 'eth_accounts' }); if (address) wallet = { address, preview: false }; }
  } catch { /* stay signed out */ }
}
function signOut() {
  wallet = null;
  remember(null);
  renderWallet();
  toast('Signed out');
  route(true);
}
async function signIn() {
  try {
    if (window.ethereum?.request) {
      const [address] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (!address) throw new Error('The wallet shared no account.');
      wallet = { address, preview: false };
    } else {
      let address = null;
      try { address = localStorage.getItem(WALLET_KEY); } catch { /* storage may be blocked */ }
      if (!address) {
        address = '0x' + [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, '0')).join('');
        try { localStorage.setItem(WALLET_KEY, address); } catch { /* the wallet lasts this visit only */ }
      }
      wallet = { address, preview: true };
    }
    remember(wallet.preview ? 'preview' : 'wallet');
    renderWallet();
    toast(wallet.preview ? 'Signed in with a preview wallet. Money here is fake.' : 'Wallet connected. Money here is still fake while HALFSEC is in test.');
    route(true);
  } catch (e) {
    toast(e?.message || 'Sign in was cancelled.', true);
  }
}
function renderWallet() { $('#wallet-btn').textContent = wallet ? short(wallet.address) : 'Sign in'; }

const ctx = { wallet: () => wallet, connect: signIn, signOut, toast, block: () => clock.number };

// ── Block clock ──
const clock = { number: 0, live: false };
let heroRing = null;
let board = null;
let view = '';
let lastBeat = 0;
function onBlock(n) {
  clock.number = n;
  $('#block-num').textContent = n.toLocaleString('en-US');
  if (n % 7 === 0) { const e = simulateInvestment(); if (e && view === 'home') board?.update(e); }
  if (reduced || Date.now() - lastBeat < 300) return;
  lastBeat = Date.now();
  const dot = $('#pulse-dot');
  dot.classList.remove('beat'); void dot.offsetWidth; dot.classList.add('beat');
  if (view === 'home') heroRing?.advance();
}
async function rpcBlock(signal) {
  const r = await fetch(ACTIVE.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}', signal });
  const n = parseInt((await r.json()).result, 16);
  if (!Number.isFinite(n) || n <= 0) throw new Error('No block number');
  return n;
}
async function startClock() {
  const blk = $('.blk');
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    let last = await rpcBlock(ctl.signal);
    clearTimeout(timer);
    clock.live = true;
    blk.title = `Latest ${ACTIVE.label} block`;
    onBlock(last);
    let busy = false;
    setInterval(async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const n = await rpcBlock();
        if (n > last) {
          const steps = Math.min(n - last, 4);
          for (let i = 1; i <= steps; i++) setTimeout(() => onBlock(n - steps + i), ((i - 1) * 1000) / steps);
          last = n;
        }
      } catch { /* keep the last block; the next poll tries again */ }
      busy = false;
    }, 1000);
  } catch {
    blk.title = 'Simulated block clock: this page could not reach Tempo';
    let n = 4_812_000 + Math.floor(Math.random() * 1000);
    onBlock(n);
    setInterval(() => { if (!document.hidden) onBlock(++n); }, 500);
  }
}

// ── Home: the Signal hero, then the Pulse board ──
function renderHome(main) {
  document.title = 'HALFSEC: real assets and credit on Tempo';
  main.innerHTML = `
    <section class="hero" aria-labelledby="hero-h">
      <canvas class="ring" id="hero-ring" aria-hidden="true"></canvas>
      <div class="hero-copy">
        <h1 id="hero-h">Every half second,<br><span>a new market clears.</span></h1>
        <p>Tokens, credit pools and real assets on one live board. Built for people and their agents, settled on Tempo.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#/" id="open-board">Open the board</a>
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
          <button class="tgo" type="button" id="t-go">Buy KFR</button>
        </div>
      </div>
      <p class="hero-note"><span class="badge warn">Test</span> Sample offerings and fake money. Nothing on this screen is on-chain yet.</p>
    </section>
    <div id="pulse"></div>`;
  $('#open-board').addEventListener('click', (e) => { e.preventDefault(); $('#board')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); });
  bindHeroTrade(main);
  heroRing?.stop();
  heroRing = blockRing($('#hero-ring'));
  board = renderPulse($('#pulse'), ctx);
}

// The hero's trade panel: Kingfisher Receivables at its fixed price, 0.2% fee (minimum $0.02).
function bindHeroTrade(main) {
  const price = ASSETS.find((a) => a.id === 'kfr')?.price || 1;
  let side = 'buy';
  const amt = $('#t-amt', main), go = $('#t-go', main), q = $('#t-quote', main);
  const val = () => Number(String(amt.value).replace(/[^0-9.]/g, '')) || 0;
  const quote = () => {
    const v = val(), fee = v ? Math.max(0.02, v * 0.002) : 0;
    const out = side === 'buy' ? `${Math.max(0, (v - fee) / price).toLocaleString('en-US', { maximumFractionDigits: 1 })} KFR` : usd(Math.max(0, v - fee));
    q.innerHTML = `<div><span>${side === 'buy' ? 'You receive' : 'You get'}</span><span>${out}</span></div><div><span>Fee</span><span>${usd(fee)}</span></div><div><span>Settles in</span><span>~0.5 s</span></div>`;
    go.textContent = side === 'buy' ? 'Buy KFR' : 'Sell KFR';
  };
  main.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => {
    side = b.dataset.side;
    main.querySelectorAll('[data-side]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    quote();
  }));
  amt.addEventListener('input', quote);
  amt.addEventListener('blur', () => { const v = val(); amt.value = v ? v.toLocaleString('en-US') : ''; });
  go.addEventListener('click', () => {
    if (side === 'sell') { location.hash = '#/me'; toast('Your real-asset positions are in your portfolio.'); return; }
    try { sessionStorage.setItem('halfsec.prefill', JSON.stringify({ id: 'kfr', amt: val() })); } catch { /* the asset page starts at its default amount */ }
    location.hash = '#/asset/kfr';
  });
  quote();
}

// ── Router ──
function route(keepScroll = false) {
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 't' || name === 'create') { location.replace(name === 'create' ? '#/launch' : '#/'); return; } // old links
  const navKey = { '': 'home', asset: 'assets', pool: 'credit' }[name] ?? name;
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === navKey ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (!keepScroll) window.scrollTo(0, 0);
  const main = $('#main');
  board = null;
  view = navKey;
  if (name === 'assets') return renderAssets(main, ctx);
  if (name === 'asset' && arg) return renderAsset(main, ctx, arg);
  if (name === 'credit') return renderCredit(main, ctx);
  if (name === 'pool' && arg) return renderPool(main, ctx, arg);
  if (name === 'launch') return renderLaunch(main, ctx);
  if (name === 'me') return renderPortfolio(main, ctx);
  if (name === 'agents') return renderAgents(main, ctx);
  view = 'home';
  return renderHome(main);
}

// ── Shell wiring ──
$('#wallet-btn').addEventListener('click', () => (wallet ? (location.hash = '#/me') : signIn()));
$('.skip').addEventListener('click', (e) => { e.preventDefault(); $('#main').focus(); });
window.addEventListener('hashchange', () => route());
await restore();
renderWallet();
route();
startClock();
