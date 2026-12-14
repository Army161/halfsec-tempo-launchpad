import { store } from './store.js';
import { ACTIVE, QUICK_BUYS, FEE_SHARES, TRADE_FEE_BPS } from './config.js';
import { createPreviewSource } from './sim.js';
import { CURVE_SUPPLY } from './curve.js';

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
  if (c.logoURI && /^https:\/\//i.test(c.logoURI)) return `<img class="avatar ${cls}" src="${esc(c.logoURI)}" alt="" width="52" height="52" loading="lazy">`;
  const h = c.hue ?? 72;
  return `<span class="avatar ${cls}" aria-hidden="true" style="background:linear-gradient(135deg,hsl(${h} 95% 62%),hsl(${(h + 50) % 360} 90% 45%))">${esc(c.symbol.slice(0, 2))}</span>`;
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
  $('#wallet-btn').textContent = w ? short(w.address) : 'Connect Wallet';
}

// ── Router ──
let view = { name: '', token: null };
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  document.querySelectorAll('[data-nav]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.nav === (name || 'home')));
  document.querySelectorAll('[data-nav][aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
  if (name === 't' && arg) return renderToken(arg);
  if (name === 'create') return renderCreate();
  if (name === 'me') return renderMe();
  if (name === 'agents') return renderAgents();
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
function beat() {
  const dot = $('#pulse-dot');
  $('#block-num').textContent = '#' + store.block.number.toLocaleString('en-US');
  if (reduced || Date.now() - lastBeat < 400) return;
  lastBeat = Date.now();
  dot.classList.remove('beat'); void dot.offsetWidth; dot.classList.add('beat');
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
let homeFilter = 'all';
let quickBuy = 20;
let homeTimer = null;
function scheduleHome() { if (!homeTimer) homeTimer = setTimeout(() => { homeTimer = null; if (view.name === 'home') renderBoard(); }, 700); }

function renderHome() {
  view = { name: 'home', token: null };
  document.title = 'HALFSEC: memecoin launchpad on Tempo';
  $('#main').innerHTML = `
    <section class="hero" aria-labelledby="hero-h">
      <div class="hero-copy" data-enter>
        <div>
          <div class="kicker">Built on Tempo, the payments chain from Stripe and Paradigm</div>
          <h1 id="hero-h">They built it for payroll.<br><em>We built it for degens.</em></h1>
          <p>Launch a coin for $1 and trade it on a bonding curve that settles in about half a second, with 1-second candles and fees in dollars. No gas token, no waiting.</p>
        </div>
        <div class="hero-actions">
          <a class="btn btn-brand" href="#/create">Launch a Coin</a>
          <a class="btn" href="#board">Scan the Pulse</a>
        </div>
        <div class="hero-stats" id="hero-stats"></div>
      </div>
      <div id="koth"></div>
    </section>
    <div class="filters" role="toolbar" aria-label="Board filters">
      ${['all', 'hot', 'mine'].map((f) => `<button class="chip" data-filter="${f}" aria-pressed="${homeFilter === f}">${{ all: 'All coins', hot: 'Moving now', mine: 'My coins' }[f]}</button>`).join('')}
      <span class="spacer"></span>
      <span class="qb-label" id="qb-label">Quick buy</span>
      <div role="group" aria-labelledby="qb-label" style="display:flex;gap:6px">
        ${QUICK_BUYS.map((v) => `<button class="chip num" data-qb="${v}" aria-pressed="${quickBuy === v}">$${v}</button>`).join('')}
      </div>
    </div>
    <section class="board" id="board" aria-label="Coin board"></section>`;
  $('#main').querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { homeFilter = b.dataset.filter; renderHome(); }));
  $('#main').querySelectorAll('[data-qb]').forEach((b) => b.addEventListener('click', () => { quickBuy = Number(b.dataset.qb); renderHome(); }));
  renderBoard();
}

function renderBoard() {
  let all = store.tokens();
  const me = store.wallet?.address?.toLowerCase();
  if (homeFilter === 'hot') all = all.filter((c) => Date.now() / 1000 - c.lastTradeAt < 30);
  if (homeFilter === 'mine') all = all.filter((c) => me && (c.creator.toLowerCase() === me || store.holdersOf(c.address).has(me)));
  const q = $('#search').value.trim().toLowerCase();
  if (q) all = all.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q) || c.address.toLowerCase() === q);

  const live = all.filter((c) => !c.curve.graduated);
  const fresh = [...live].filter((c) => progress(c) < 50).sort((a, b) => b.createdAt - a.createdAt);
  const near = [...live].filter((c) => progress(c) >= 50).sort((a, b) => progress(b) - progress(a));
  const grad = all.filter((c) => c.curve.graduated).sort((a, b) => b.lastTradeAt - a.lastTradeAt);

  const col = (id, title, list, emptyText) => `
    <div class="col" id="col-${id}">
      <div class="col-head"><h2>${title}</h2><span class="count">${list.length}</span></div>
      <div class="col-list">${list.length ? list.slice(0, 40).map(card).join('') : `<div class="empty">${emptyText}</div>`}</div>
    </div>`;
  $('#board').innerHTML =
    col('new', '<span class="badge">New</span> Fresh launches', fresh, 'No fresh coins yet. Be first.') +
    col('near', '<span class="badge hot">Hot</span> About to graduate', near, 'Nothing past 50% yet.') +
    col('grad', '<span class="badge grad">Done</span> Graduated', grad, 'No coin has graduated yet.');
  $('#board').querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => doBuy(b.dataset.quick, usdUnits(quickBuy))));

  // King of the hill: highest progress still on the curve
  const king = [...live].sort((a, b) => progress(b) - progress(a))[0];
  $('#koth').innerHTML = king ? `
    <a class="koth" href="#/t/${king.address}" aria-label="King of the hill: ${esc(king.name)}">
      <span class="crown">King of the hill</span>
      <div class="koth-top">${avatar(king, 'lg')}<div><h2>${esc(king.name)}</h2><span class="muted">$${esc(king.symbol)} · by ${short(king.creator)}</span></div></div>
      <div class="hero-stats">
        <div><div class="stat-label">Market cap</div><div class="stat-value">${fmtUsd(mcap(king), 0)}</div></div>
        <div><div class="stat-label">5m</div><div class="stat-value">${pct(store.change(king.address, 300))}</div></div>
        <div><div class="stat-label">Holders</div><div class="stat-value">${store.holdersOf(king.address).size}</div></div>
      </div>
      <div><div class="stat-label">Bonding curve ${progress(king).toFixed(1)}%</div><div class="bar"><i style="width:${progress(king)}%"></i></div></div>
    </a>` : '<div class="koth"><span class="crown">King of the hill</span><h2>The throne is empty</h2><p class="muted">Launch the first coin and take it.</p></div>';

  const vol = store.tokens().reduce((a, c) => a + toUsd(c.volume), 0);
  $('#hero-stats').innerHTML = `
    <div><div class="stat-label">Coins launched</div><div class="stat-value">${store.tokens().length}</div></div>
    <div><div class="stat-label">Volume</div><div class="stat-value">${fmtUsd(vol, 0)}</div></div>
    <div><div class="stat-label">Settles in</div><div class="stat-value">~0.5s</div></div>`;
}

function card(c) {
  const p = progress(c);
  const ch = store.change(c.address, 300);
  return `<div class="card" data-card="${c.address.toLowerCase()}">
    ${avatar(c)}
    <div class="card-main">
      <div class="card-title"><a class="card-link" href="#/t/${c.address}"><b>${esc(c.name)}</b></a><span translate="no">$${esc(c.symbol)}</span></div>
      <div class="card-meta"><span class="num">MC ${fmtUsd(mcap(c), 0)}</span><span>${ago(c.createdAt)}</span><span class="num">${store.trades(c.address).length} tx</span><span>${store.holdersOf(c.address).size} holders</span></div>
      <div class="bar ${c.curve.graduated ? 'grad' : ''}"><i style="width:${p}%"></i></div>
    </div>
    <div class="card-side">${pct(ch)}${c.curve.graduated ? '<span class="badge grad">Graduated</span>' : `<button class="btn btn-sm btn-brand" data-quick="${c.address}" aria-label="Buy $${quickBuy} of ${esc(c.symbol)}">$${quickBuy}</button>`}</div>
  </div>`;
}

function flashCard(token, t) {
  const el = document.querySelector(`[data-card="${token}"]`);
  if (!el || reduced) return;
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
                <h1 id="tok-h">${esc(c.name)} <span class="muted" style="font-size:18px">$${esc(c.symbol)}</span></h1>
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
          <div class="stat-label">Hold and earn: stake $${esc(c.symbol)} for 15% of every trade fee</div>
          <div id="stake-box" style="margin-top:8px"></div>
        </section>
        <section class="panel panel-pad" aria-label="Share">
          <div class="stat-label">KOLs: share your link and earn 10% of the fee on every trade it brings</div>
          <div class="links" style="margin-top:8px"><button class="btn btn-sm" id="share">Copy My Referral Link</button></div>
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

function renderPane(c, which) {
  const pane = $('#pane');
  if (which === 'holders') {
    const h = [...store.holdersOf(c.address).entries()].sort((a, b) => (b[1] > a[1] ? 1 : -1)).slice(0, 25);
    pane.innerHTML = `<table><thead><tr><th>#</th><th>Wallet</th><th class="td-r">Share of supply</th></tr></thead><tbody>
      ${h.map(([a, b], i) => `<tr><td class="num">${i + 1}</td><td class="addr">${short(a)}${a === c.creator.toLowerCase() ? ' <span class="badge">dev</span>' : ''}</td><td class="td-r num">${(Number(b) / 1e13).toFixed(2)}%</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No holders yet</td></tr>'}
      </tbody></table><p class="hint" style="padding:0 16px">Counted from launchpad trades. The curve itself holds the unsold coins.</p>`;
    return;
  }
  const list = store.trades(c.address).slice(-60).reverse();
  pane.innerHTML = `<table><thead><tr><th>Side</th><th>USD</th><th class="hide-sm">Coins</th><th>Wallet</th><th class="td-r">Age</th></tr></thead><tbody id="trade-rows">
    ${list.map(tradeRow).join('') || '<tr><td colspan="5" class="empty">No trades yet. The first buy sets the tone.</td></tr>'}</tbody></table>`;
}
const tradeRow = (t, isNew) => `<tr class="${isNew ? 'new' : ''} ${t.isBuy ? '' : 'sell'}"><td class="${t.isBuy ? 'up' : 'down'}">${t.isBuy ? 'Buy' : 'Sell'}</td><td class="num">${fmtUsd(t.usdAmount)}</td><td class="num hide-sm">${fmtTok(t.tokenAmount)}</td><td class="addr">${short(t.trader)}</td><td class="td-r muted">${ago(t.timestamp)}</td></tr>`;

function tokenLive(t) {
  const c = store.token(view.token);
  const rows = $('#trade-rows');
  if (rows && $('#tab-trades').getAttribute('aria-selected') === 'true') {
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
      <button class="btn btn-sm" id="stake-all" ${bag > 0n ? '' : 'disabled'}>Stake All</button>
      <button class="btn btn-sm" id="unstake-all" ${info.staked > 0n ? '' : 'disabled'}>Unstake All</button>
      <button class="btn btn-sm" id="harvest" ${info.pending > 0n ? '' : 'disabled'}>Collect Rewards</button>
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
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.fillStyle = muted; ctx.font = '11px "JetBrains Mono", monospace';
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
        <div class="field"><label for="f-logo">Image link (https)</label><input class="input" id="f-logo" name="logoURI" type="url" maxlength="256" inputmode="url" placeholder="https://yoursite.com/coin.png…"></div>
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
        <button class="btn btn-brand big-btn" type="submit">${store.wallet ? 'Launch Coin' : 'Connect Wallet to Launch'}</button>
      </form>
      <aside class="panel" aria-label="Preview of your coin">
        <div class="col-head"><h2>Preview</h2></div>
        <div id="create-preview"></div>
      </aside>
    </div>`;
  const form = $('#create-form');
  const preview = () => {
    const d = Object.fromEntries(new FormData(form));
    const c = { address: '0x0', name: d.name || 'Your coin', symbol: (d.symbol || 'TICKER').toUpperCase(), logoURI: d.logoURI, creator: store.wallet?.address || '0x0000000000000000000000000000000000000000', createdAt: Date.now() / 1000, hue: 72, curve: { virtualUsd: 4000n * 1000000n, virtualTokens: 1073000000n * 1000000n, tokensSold: 0n, realUsd: 0n, graduated: false } };
    $('#create-preview').innerHTML = `<div class="card" style="border:0">${avatar(c)}<div class="card-main"><div class="card-title"><b>${esc(c.name)}</b><span>$${esc(c.symbol)}</span></div><div class="card-meta"><span class="num">MC ${fmtUsd(mcap(c), 0)}</span><span>now</span></div><div class="bar"><i style="width:0%"></i></div></div></div>
      <p class="hint" style="padding:0 14px 14px">${esc(d.description || 'Your description shows here.')}</p>`;
  };
  form.addEventListener('input', preview);
  preview();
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
      const addr = await source.launch({ name: d.name.trim(), symbol: sym, logoURI: d.logoURI || '', description: d.description || '', website: d.website || '', twitter: d.twitter || '', telegram: d.telegram || '', devBuyUsd: usdUnits(d.devBuy || 0), devBuyMinTokens: 0n });
      toast(`$${sym} is live`);
      location.hash = '#/t/' + addr;
    } catch (e2) { err.textContent = e2.shortMessage || e2.reason || e2.message; btn.disabled = false; btn.textContent = 'Launch Coin'; }
  });
}

// ── Portfolio ──
async function renderMe() {
  view = { name: 'me', token: null };
  document.title = 'Portfolio | HALFSEC';
  const w = store.wallet;
  if (!w) {
    $('#main').innerHTML = `<h1 class="page">Your portfolio</h1><p class="sub">Connect a wallet to see your coins, your launches and the fees you've earned.</p><button class="btn btn-brand" id="me-connect">Connect Wallet</button>`;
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
      <button class="btn btn-brand" id="claim" ${fees > 0n ? '' : 'disabled'}>Claim Fees</button>
      ${ACTIVE.faucetRpc || w.preview ? '<button class="btn" id="fund">Get Test USD</button>' : ''}
    </div>
    <div class="board" style="grid-template-columns:1fr 1fr">
      <div class="col"><div class="col-head"><h2>Coins you hold</h2></div><div class="col-list">${bags.map(({ c, bal }) => `<div class="card">${avatar(c)}<div class="card-main"><div class="card-title"><a class="card-link" href="#/t/${c.address}"><b>${esc(c.name)}</b></a><span translate="no">$${esc(c.symbol)}</span></div><div class="card-meta"><span class="num">${fmtTok(bal)} coins</span><span class="num">≈ ${fmtUsd((toUsd(bal) * mcap(c)) / 1e9)}</span></div></div><div class="card-side">${pct(store.change(c.address, 300))}</div></div>`).join('') || '<div class="empty">No coins yet.</div>'}</div></div>
      <div class="col"><div class="col-head"><h2>Coins you launched</h2></div><div class="col-list">${mine.map(card).join('') || '<div class="empty">You haven\'t launched a coin yet.</div>'}</div></div>
    </div>`;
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
        ['3. Let it work and earn', 'Eight tools: list coins, read a coin, quote, build a trade or a launch, stake and claim, check fees and balances. Every trade an agent sends pays it 5% of the fee.'],
      ].map(([h, p]) => `<div class="col" style="min-height:0"><div class="col-head"><h2>${h}</h2></div><p class="muted" style="padding:14px;margin:0">${p}</p></div>`).join('')}
    </div>
    <section class="panel panel-pad" aria-labelledby="mcp-h">
      <h2 id="mcp-h" style="margin:0 0 8px;font:600 16px/1.2 var(--font-display)">MCP config</h2>
      <pre class="addr" style="white-space:pre-wrap;margin:0 0 12px;background:var(--surface-2);padding:12px;border-radius:var(--r-2)" translate="no">${esc(cfg)}</pre>
      <p class="hint" style="margin:0 0 12px">No local install? Point your agent at the remote MCP endpoint <span class="addr" translate="no">POST /api/mcp</span> or the REST API at <span class="addr" translate="no">/api/v1</span>. Agents pay the launch fee, buys and network fees in pathUSD.</p>
      <div class="links"><button class="btn btn-sm" id="copy-cfg">Copy Config</button><a class="btn btn-sm" href="llms.txt">Read llms.txt</a></div>
    </section>
    <section class="panel panel-pad" style="margin-top:16px">${feeSplitHtml()}<p class="hint" style="margin:8px 0 0">Agents pass their own payout address as <span class="addr" translate="no">agent</span> on halfsec_build_trade and halfsec_build_launch.</p></section>`;
  $('#copy-cfg').addEventListener('click', () => navigator.clipboard.writeText(cfg).then(() => toast('Config copied'), () => toast('Copy failed. Select the config and copy it.', true)));
}

// ── Shell wiring ──
$('#wallet-btn').addEventListener('click', connect);
$('#search').addEventListener('input', () => { if (view.name !== 'home') location.hash = '#/'; else renderBoard(); });
$('#tape-pause').addEventListener('click', (e) => {
  const tr = $('#tape-track');
  const paused = tr.style.animationPlayState === 'paused';
  tr.style.animationPlayState = paused ? 'running' : 'paused';
  e.currentTarget.textContent = paused ? 'Pause' : 'Play';
  e.currentTarget.setAttribute('aria-label', paused ? 'Pause trade ticker' : 'Play trade ticker');
});
setInterval(() => { if (view.name === 'home') renderBoard(); }, 5000);
boot();
