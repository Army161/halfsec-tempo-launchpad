// One in-memory market model fed by either the live chain source or the preview source.
const listeners = new Set();
let scheduled = false;
const emit = (evt) => {
  pendingEvents.push(evt);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const evts = pendingEvents.splice(0);
    listeners.forEach((fn) => fn(evts));
  });
};
const pendingEvents = [];

const tokens = new Map(); // address -> coin
const trades = new Map(); // address -> trade[]
const holders = new Map(); // address -> Map(trader -> bigint)
const recent = []; // newest-first global trades
let wallet = null;
let block = { number: 0, at: 0 };

export const store = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  addToken(coin) {
    const key = coin.address.toLowerCase();
    if (tokens.has(key)) return;
    coin.volume = 0n; coin.lastTradeAt = coin.createdAt; coin.change5m = 0;
    tokens.set(key, coin); trades.set(key, []); holders.set(key, new Map());
    emit({ type: 'launch', token: key });
  },
  addTrade(address, t) {
    const key = address.toLowerCase();
    const coin = tokens.get(key);
    if (!coin) return;
    const list = trades.get(key);
    t.token = key; t.id = t.id || `${t.timestamp}-${list.length}-${Math.random()}`;
    t.price = Number(t.curve.virtualUsd) / Number(t.curve.virtualTokens);
    list.push(t);
    coin.curve = { ...coin.curve, ...t.curve };
    coin.volume += t.usdAmount;
    coin.lastTradeAt = t.timestamp;
    const h = holders.get(key);
    const who = t.trader.toLowerCase();
    h.set(who, (h.get(who) || 0n) + (t.isBuy ? t.tokenAmount : -t.tokenAmount));
    if (h.get(who) <= 0n) h.delete(who);
    recent.unshift(t); if (recent.length > 120) recent.pop();
    emit({ type: 'trade', token: key, trade: t });
  },
  markGraduated(address) { const c = tokens.get(address.toLowerCase()); if (c) { c.curve.graduated = true; emit({ type: 'graduated', token: c.address }); } },
  setBlock(number, at) { block = { number, at }; emit({ type: 'block' }); },
  setWallet(w) { wallet = w; emit({ type: 'wallet' }); },
  get wallet() { return wallet; },
  get block() { return block; },
  token(address) { return tokens.get(String(address).toLowerCase()); },
  tokens() { return [...tokens.values()]; },
  trades(address) { return trades.get(String(address).toLowerCase()) || []; },
  holdersOf(address) { return holders.get(String(address).toLowerCase()) || new Map(); },
  recent() { return recent; },
  // % change of price over the last `sec` seconds
  change(address, sec) {
    const list = this.trades(address);
    if (!list.length) return 0;
    const now = list[list.length - 1];
    const cutoff = now.timestamp - sec;
    let base = list[0];
    for (let i = list.length - 1; i >= 0; i--) { if (list[i].timestamp <= cutoff) { base = list[i]; break; } }
    return ((now.price - base.price) / base.price) * 100;
  },
};
