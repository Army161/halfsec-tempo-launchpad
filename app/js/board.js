// Board settings for the Pulse page: categories, basic and advanced filters, sorting, watchlist and
// display options. Everything stays in this browser (localStorage) and never reaches a server.
import { CURVE_SUPPLY } from './curve.js';

const KEY = 'halfsec.board.v1';
const SUPPLY_UNITS = 1_000_000_000 * 1_000_000; // 1B coins, 6 decimals

export const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'animals', label: 'Animals', words: ['dog', 'doge', 'shib', 'inu', 'cat', 'kitty', 'frog', 'pepe', 'bear', 'bull', 'ape', 'monkey', 'hound', 'pup', 'wolf', 'fox', 'bird', 'duck', 'goat', 'hamster', 'fish', 'whale', 'shark'] },
  { id: 'ai', label: 'AI and agents', words: ['ai', 'agent', 'bot', 'gpt', 'grok', 'robot', 'neural', 'llm', 'claude'] },
  { id: 'money', label: 'Money and payments', words: ['cash', 'pay', 'dollar', 'usd', 'stripe', 'tempo', 'money', 'bank', 'payroll', 'coin', 'gold', 'rich', 'stack'] },
  { id: 'speed', label: 'Speed', words: ['fast', 'speed', 'half', 'second', 'sec', 'turbo', 'rocket', 'zoom', 'flash', 'race', 'nitro'] },
  { id: 'food', label: 'Food', words: ['pizza', 'burger', 'taco', 'banana', 'cookie', 'cake', 'coffee', 'donut', 'sushi', 'fries', 'pickle'] },
  { id: 'culture', label: 'Culture', words: ['meme', 'chad', 'wojak', 'based', 'degen', 'gm', 'wagmi', 'moon', 'lol', 'vibe', 'king', 'queen'] },
  { id: 'other', label: 'Other' },
];

export const SORTS = [
  { id: 'smart', label: 'Default' },
  { id: 'new', label: 'Newest' },
  { id: 'mcap', label: 'Market cap' },
  { id: 'change', label: '5m change' },
  { id: 'volume', label: 'Volume' },
  { id: 'holders', label: 'Holders' },
  { id: 'trades', label: 'Trades' },
  { id: 'last', label: 'Last trade' },
  { id: 'progress', label: 'Curve progress' },
];

// Advanced filters: [key, label, unit]. Empty means "no limit".
export const RANGE_FILTERS = [
  ['mcapMin', 'Market cap at least', 'USD'],
  ['mcapMax', 'Market cap at most', 'USD'],
  ['progMin', 'Curve progress at least', '%'],
  ['progMax', 'Curve progress at most', '%'],
  ['ageMax', 'Launched within the last', 'min'],
  ['volMin', 'Volume at least', 'USD'],
  ['holdersMin', 'Holders at least', ''],
  ['tradesMin', 'Trades at least', ''],
  ['devMax', 'Dev holds at most', '%'],
  ['top10Max', 'Top 10 wallets hold at most', '%'],
];
export const TOGGLE_FILTERS = [
  ['hasImage', 'Has an image'],
  ['hasSocials', 'Has X, Telegram or a website'],
  ['hideGrad', 'Hide graduated coins'],
];

const DEFAULTS = {
  category: 'all', view: 'all', sort: 'smart', density: 'comfy', motion: true, advanced: false,
  quickBuy: 20, watch: [], ranges: {}, toggles: {}, presets: [],
};

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export const prefs = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage may be blocked */ } }

export const isWatched = (addr) => prefs.watch.includes(addr.toLowerCase());
export function toggleWatch(addr) {
  const a = addr.toLowerCase();
  prefs.watch = isWatched(a) ? prefs.watch.filter((x) => x !== a) : [...prefs.watch, a];
  save();
  return isWatched(a);
}

export function categoryOf(c) {
  const text = `${c.name} ${c.symbol} ${c.description || ''}`.toLowerCase();
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  for (const cat of CATEGORIES) if (cat.words && cat.words.some((w) => words.includes(w) || words.some((x) => x.length > 3 && x.includes(w) && w.length > 3))) return cat.id;
  return 'other';
}

/** Numbers every filter and sort uses, computed once per coin per render. */
export function metrics(c, store, now = Date.now() / 1000) {
  const holders = store.holdersOf(c.address);
  const bals = [...holders.values()].sort((a, b) => (b > a ? 1 : -1));
  const top10 = bals.slice(0, 10).reduce((a, b) => a + b, 0n);
  const dev = holders.get(c.creator.toLowerCase()) || 0n;
  const price = Number(c.curve.virtualUsd) / Number(c.curve.virtualTokens);
  return {
    mcap: price * 1e9,
    progress: Math.min(100, (Number(c.curve.tokensSold) / Number(CURVE_SUPPLY)) * 100),
    ageMin: (now - c.createdAt) / 60,
    volume: Number(c.volume || 0n) / 1e6,
    holders: holders.size,
    trades: store.trades(c.address).length,
    devPct: (Number(dev) / SUPPLY_UNITS) * 100,
    top10Pct: (Number(top10) / SUPPLY_UNITS) * 100,
    change: store.change(c.address, 300),
    last: c.lastTradeAt || c.createdAt,
    hasImage: Boolean(c.logoURI),
    hasSocials: Boolean(c.twitter || c.telegram || c.website),
    category: categoryOf(c),
  };
}

const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** How many advanced filters are switched on, for the badge on the Filters button. */
export function activeFilterCount() {
  return Object.values(prefs.ranges).filter((v) => num(v) !== null).length + Object.values(prefs.toggles).filter(Boolean).length;
}

export function passes(m) {
  const r = prefs.ranges;
  const checks = [
    ['mcapMin', (v) => m.mcap >= v], ['mcapMax', (v) => m.mcap <= v],
    ['progMin', (v) => m.progress >= v], ['progMax', (v) => m.progress <= v],
    ['ageMax', (v) => m.ageMin <= v], ['volMin', (v) => m.volume >= v],
    ['holdersMin', (v) => m.holders >= v], ['tradesMin', (v) => m.trades >= v],
    ['devMax', (v) => m.devPct <= v], ['top10Max', (v) => m.top10Pct <= v],
  ];
  for (const [k, ok] of checks) { const v = num(r[k]); if (v !== null && !ok(v)) return false; }
  const t = prefs.toggles;
  if (t.hasImage && !m.hasImage) return false;
  if (t.hasSocials && !m.hasSocials) return false;
  return true;
}

export function sorter(id) {
  const by = {
    new: (a, b) => b.c.createdAt - a.c.createdAt,
    mcap: (a, b) => b.m.mcap - a.m.mcap,
    change: (a, b) => b.m.change - a.m.change,
    volume: (a, b) => b.m.volume - a.m.volume,
    holders: (a, b) => b.m.holders - a.m.holders,
    trades: (a, b) => b.m.trades - a.m.trades,
    last: (a, b) => b.m.last - a.m.last,
    progress: (a, b) => b.m.progress - a.m.progress,
  };
  return by[id] || null;
}

export function savePreset(name) {
  const n = String(name || '').trim().slice(0, 24);
  if (!n) return false;
  prefs.presets = [...prefs.presets.filter((p) => p.name !== n), { name: n, ranges: { ...prefs.ranges }, toggles: { ...prefs.toggles }, sort: prefs.sort, category: prefs.category }].slice(-8);
  save();
  return true;
}
export function applyPreset(name) {
  const p = prefs.presets.find((x) => x.name === name);
  if (!p) return false;
  Object.assign(prefs, { ranges: { ...p.ranges }, toggles: { ...p.toggles }, sort: p.sort, category: p.category });
  save();
  return true;
}
export function deletePreset(name) { prefs.presets = prefs.presets.filter((p) => p.name !== name); save(); }
export function resetFilters() { prefs.ranges = {}; prefs.toggles = {}; prefs.category = 'all'; prefs.sort = 'smart'; save(); }
