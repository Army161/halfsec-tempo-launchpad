// Preview market: a simulated order flow on the real curve math, so the app can be seen
// moving before the launchpad contract is deployed. Every screen shows a "Preview" banner
// while this source is active. Nothing here touches a chain.
import { newCurve, applyBuy, applySell, quoteBuy, quoteSell, DEFAULTS } from './curve.js';
import { FEE_SHARES } from './config.js';

const SHARE = Object.fromEntries(FEE_SHARES.map((s) => [s.key, BigInt(s.bps)]));

const NAMES = [
  ['Half Second Hound', 'HSH'], ['Payroll Pepe', 'PAYPEPE'], ['Stablecat', 'SCAT'], ['Agent Smithers', 'SMTH'],
  ['Basis Point Bandit', 'BPS'], ['Settlement Sloth', 'SLOTH'], ['Memo Field', 'MEMO'], ['Fee AMM Frog', 'FROG'],
  ['Merchant Moon', 'MMOON'], ['Swipe Right', 'SWIPE'], ['Invoice Inu', 'INVU'], ['Ledger Llama', 'LLAMA'],
  ['Chargeback Chad', 'CHAD'], ['Passkey Panda', 'PANDA'], ['Tempo Turbo', 'TURBO'], ['Zero Gas Ghost', 'GHOST'],
  ['Micro Tip', 'TIP'], ['Machine Money', 'MMONEY'], ['Batch Bull', 'BATCH'], ['Rail Rat', 'RAIL'],
];
const HUES = [72, 160, 190, 20, 340, 45, 210, 120, 10, 280, 95, 230];

const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const addr = () => '0x' + Array.from({ length: 40 }, () => '0123456789abcdef'[Math.floor(rnd() * 16)]).join('');
const usd = (n) => BigInt(Math.round(n * 1e6));

export function createPreviewSource(store) {
  const traders = Array.from({ length: 60 }, addr);
  let nameIdx = 0;
  let block = 4_812_000 + Math.floor(rnd() * 1000);
  let t0 = Date.now();
  // The preview wallet: fake money, so the full buy, sell, launch, stake and claim flow can be tried.
  const me = { address: '0x' + 'ab'.repeat(20), usd: usd(1000), claim: 0n, staked: new Map(), pending: new Map() };

  function launchCoin(ageSec, creator = pick(traders), meta) {
    const [name, symbol] = meta ? [meta.name, meta.symbol] : NAMES[nameIdx++ % NAMES.length];
    const token = addr();
    const coin = {
      address: token,
      name,
      symbol,
      logoURI: meta?.logoURI || '',
      description: meta?.description || '',
      website: meta?.website || '', twitter: meta?.twitter || '', telegram: meta?.telegram || '',
      creator,
      createdAt: Math.floor((Date.now() - ageSec * 1000) / 1000),
      hue: pick(HUES),
      curve: newCurve(),
      momentum: 0.4 + rnd() * 1.2,
    };
    store.addToken(coin);
    return coin;
  }

  // Preview fee accrual for the preview wallet, using the same six-way split as the contract.
  // Other stakers are simulated as a fixed 100M coins, so a preview holder earns a realistic slice.
  const SIM_OTHER_STAKED = 100_000_000n * 1_000_000n;
  function accrue(coin, trader, fee) {
    const cut = (k) => (fee * SHARE[k]) / 10000n;
    if (trader === me.address) me.claim += cut('trader');
    if (coin.creator === me.address) me.claim += cut('creator');
    const mine = me.staked.get(coin.address) || 0n;
    if (mine > 0n) me.pending.set(coin.address, (me.pending.get(coin.address) || 0n) + (cut('holders') * mine) / (mine + SIM_OTHER_STAKED));
  }

  function trade(coin, trader, isBuy, amount, ts = Date.now() / 1000) {
    if (coin.curve.migrated || (isBuy && coin.curve.graduated)) return null;
    try {
      if (isBuy) {
        const q = applyBuy(coin.curve, amount);
        accrue(coin, trader, q.fee);
        store.addTrade(coin.address, { trader, isBuy: true, usdAmount: q.usdUsed, tokenAmount: q.tokensOut, fee: q.fee, curve: { ...coin.curve }, timestamp: ts });
        if (coin.curve.graduated) store.markGraduated(coin.address);
        return q;
      }
      const q = applySell(coin.curve, amount);
      accrue(coin, trader, q.fee);
      store.addTrade(coin.address, { trader, isBuy: false, usdAmount: q.usdOut, tokenAmount: amount, fee: q.fee, curve: { ...coin.curve }, timestamp: ts });
      return q;
    } catch { return null; }
  }

  // Seed a market with history so charts and boards have shape.
  for (let i = 0; i < 16; i++) {
    const age = 60 * (5 + rnd() * 240);
    const coin = launchCoin(age);
    const steps = 20 + Math.floor(rnd() * 140) * (i < 3 ? 3 : 1);
    for (let s = 0; s < steps; s++) {
      const ts = coin.createdAt + (age * s) / steps;
      const holders = store.holdersOf(coin.address);
      const sellers = [...holders.entries()].filter(([, b]) => b > 0n);
      if (sellers.length && rnd() < 0.33) {
        const [who, bal] = pick(sellers);
        trade(coin, who, false, bal / BigInt(1 + Math.floor(rnd() * 3)), ts);
      } else {
        trade(coin, pick(traders), true, usd((2 + rnd() * 90) * coin.momentum * (i < 3 ? 2.2 : 1)), ts);
      }
    }
  }

  // Give the board shape: one graduated coin and a few racing for it.
  const seeded = store.tokens();
  const targets = [100, 92, 78, 63];
  targets.forEach((target, i) => {
    const coin = seeded[i];
    if (!coin) return;
    const hist = store.trades(coin.address);
    let ts = hist.length ? hist[hist.length - 1].timestamp : coin.createdAt;
    const now = Date.now() / 1000;
    const step = () => (ts = Math.min(now, ts + 0.5 + rnd() * 1.5));
    while (!coin.curve.graduated && Number(coin.curve.tokensSold) / 8e14 * 100 < target) {
      trade(coin, pick(traders), true, usd(40 + rnd() * 260), step());
      if (rnd() < 0.25) {
        const hs = [...store.holdersOf(coin.address).entries()].filter(([, b]) => b > 0n);
        if (hs.length) { const [who, bal] = pick(hs); trade(coin, who, false, bal / 3n, step()); }
      }
    }
  });

  function tick() {
    block++;
    store.setBlock(block, Date.now());
    const live = store.tokens().filter((c) => !c.curve.graduated);
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n && live.length; k++) {
      const weights = live.map((c) => c.momentum * (1 + Number(c.curve.tokensSold) / 2e14));
      let r = rnd() * weights.reduce((a, b) => a + b, 0);
      let coin = live[0];
      for (let j = 0; j < live.length; j++) { r -= weights[j]; if (r <= 0) { coin = live[j]; break; } }
      const holders = [...store.holdersOf(coin.address).entries()].filter(([, b]) => b > 0n);
      if (holders.length && rnd() < 0.36) {
        const [who, bal] = pick(holders);
        trade(coin, who, false, bal / BigInt(1 + Math.floor(rnd() * 4)));
      } else {
        const whale = rnd() < 0.04;
        trade(coin, pick(traders), true, usd((whale ? 400 + rnd() * 1500 : 1 + rnd() * 70) * coin.momentum));
      }
      coin.momentum = Math.max(0.15, Math.min(3, coin.momentum + (rnd() - 0.48) * 0.08));
    }
    if (rnd() < 0.018) launchCoin(0);
  }

  // A preview wallet so the full buy, sell and launch flow can be tried with fake money.
  const free = (token) => (store.holdersOf(token).get(me.address) || 0n) - (me.staked.get(token) || 0n);

  const api = {
    kind: 'preview',
    start() { store.setBlock(block, Date.now()); setInterval(tick, 550); },
    async connect() { store.setWallet({ address: me.address, preview: true }); return me.address; },
    async balances(token) {
      const bag = token ? free(token) : 0n;
      return { usd: me.usd, token: bag };
    },
    async quoteBuy(token, usdIn) { const c = store.token(token); return quoteBuy(c.curve, usdIn); },
    async quoteSell(token, tokensIn) { const c = store.token(token); return quoteSell(c.curve, tokensIn); },
    async buy(token, usdIn) {
      if (usdIn > me.usd) throw new Error('Not enough preview USD');
      const q = trade(store.token(token), me.address, true, usdIn);
      if (!q) throw new Error('Trade did not go through');
      me.usd -= q.usdUsed; return q;
    },
    async sell(token, tokensIn) {
      if (tokensIn > free(token)) throw new Error('You can only sell coins you hold and have not staked');
      const q = trade(store.token(token), me.address, false, tokensIn);
      if (!q) throw new Error('Trade did not go through');
      me.usd += q.usdOut; return q;
    },
    async launch(meta) {
      const fee = usd(1);
      const total = fee + (meta.devBuyUsd || 0n);
      if (total > me.usd) throw new Error('Not enough preview USD');
      me.usd -= fee;
      const coin = launchCoin(0, me.address, meta);
      if (meta.devBuyUsd > 0n) await api.buy(coin.address, meta.devBuyUsd);
      return coin.address;
    },
    async claimable() { return me.claim; },
    async claim() { if (me.claim === 0n) throw new Error('Nothing to claim yet'); me.usd += me.claim; me.claim = 0n; return true; },
    async stakeInfo(token) {
      const mine = me.staked.get(token) || 0n;
      return { staked: mine, pending: me.pending.get(token) || 0n, total: mine + SIM_OTHER_STAKED };
    },
    async stake(token, amount) {
      if (amount <= 0n || amount > free(token)) throw new Error('You can stake up to the coins you hold');
      me.staked.set(token, (me.staked.get(token) || 0n) + amount); return true;
    },
    async unstake(token, amount) {
      const mine = me.staked.get(token) || 0n;
      if (amount <= 0n || amount > mine) throw new Error('You can unstake up to what you staked');
      await api.harvest(token);
      me.staked.set(token, mine - amount); return true;
    },
    async harvest(token) { me.claim += me.pending.get(token) || 0n; me.pending.set(token, 0n); return true; },
    async feeShares() { return Object.fromEntries(Object.entries(SHARE)); },
    async fund() { me.usd += usd(1000); return true; },
    config: DEFAULTS,
  };
  return api;
}
