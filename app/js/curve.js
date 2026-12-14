// Bonding-curve math, mirrored 1:1 from HalfsecLaunchpad.sol (BigInt, 6-decimal units).
// Used by the app for quotes in preview mode and by sim/test-curve.mjs.
export const BPS = 10_000n;
export const TOTAL_SUPPLY = 1_000_000_000n * 1_000_000n;
export const CURVE_SUPPLY = 800_000_000n * 1_000_000n;
export const LP_SUPPLY = TOTAL_SUPPLY - CURVE_SUPPLY;

export const DEFAULTS = {
  virtualUsd0: 4_000n * 1_000_000n,
  virtualTokens0: 1_073_000_000n * 1_000_000n,
  tradeFeeBps: 200n,
  minTradeUsd: 100_000n, // 0.10 USD
};

const ceilDiv = (a, b) => (a === 0n ? 0n : (a - 1n) / b + 1n);

export function newCurve(cfg = DEFAULTS) {
  return { virtualUsd: cfg.virtualUsd0, virtualTokens: cfg.virtualTokens0, realUsd: 0n, tokensSold: 0n, graduated: false };
}

export function quoteBuy(c, usdIn, cfg = DEFAULTS) {
  if (c.graduated) return { tokensOut: 0n, usdUsed: 0n, fee: 0n, net: 0n };
  let fee = ceilDiv(usdIn * cfg.tradeFeeBps, BPS);
  let net = usdIn - fee;
  let tokensOut = (c.virtualTokens * net) / (c.virtualUsd + net);
  let usdUsed = usdIn;
  const remaining = CURVE_SUPPLY - c.tokensSold;
  if (tokensOut >= remaining) {
    tokensOut = remaining;
    net = ceilDiv(c.virtualUsd * tokensOut, c.virtualTokens - tokensOut);
    let needed = ceilDiv(net * BPS, BPS - cfg.tradeFeeBps);
    if (needed > usdIn) needed = usdIn;
    usdUsed = needed;
    if (net > usdUsed) net = usdUsed;
    fee = usdUsed - net;
  }
  return { tokensOut, usdUsed, fee, net };
}

export function quoteSell(c, tokensIn, cfg = DEFAULTS) {
  // Audit M-2: sold out but not yet migrated, the coin can still be sold back to the curve.
  if (c.migrated || tokensIn > c.tokensSold) return { usdOut: 0n, fee: 0n, gross: 0n };
  let gross = (c.virtualUsd * tokensIn) / (c.virtualTokens + tokensIn);
  if (gross > c.realUsd) gross = c.realUsd;
  const fee = ceilDiv(gross * cfg.tradeFeeBps, BPS);
  return { usdOut: gross - fee, fee, gross };
}

export function applyBuy(c, usdIn, cfg = DEFAULTS) {
  if (usdIn < cfg.minTradeUsd) throw new Error('TradeTooSmall');
  const q = quoteBuy(c, usdIn, cfg);
  if (q.tokensOut === 0n) throw new Error('TradeTooSmall');
  c.virtualUsd += q.net; c.virtualTokens -= q.tokensOut; c.realUsd += q.net; c.tokensSold += q.tokensOut;
  if (c.tokensSold === CURVE_SUPPLY) c.graduated = true;
  return q;
}

export function applySell(c, tokensIn, cfg = DEFAULTS) {
  if (tokensIn === 0n || tokensIn > c.tokensSold) throw new Error('BadParams');
  const q = quoteSell(c, tokensIn, cfg);
  if (q.gross === 0n) throw new Error('TradeTooSmall');
  c.virtualUsd -= q.gross; c.virtualTokens += tokensIn; c.realUsd -= q.gross; c.tokensSold -= tokensIn;
  if (c.graduated) c.graduated = false; // selling reopens a sold-out curve
  return q;
}

// Price of one whole coin in USD (float, for display).
export const priceOf = (c) => Number(c.virtualUsd) / Number(c.virtualTokens);
export const mcapOf = (c) => priceOf(c) * 1e9;
export const progressOf = (c) => Number((c.tokensSold * 10_000n) / CURVE_SUPPLY) / 100;
