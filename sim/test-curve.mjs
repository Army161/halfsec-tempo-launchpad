// Checks the curve math (same formulas as the contract) with plain Node: node sim/test-curve.mjs
import assert from 'node:assert/strict';
import { newCurve, applyBuy, applySell, quoteBuy, priceOf, mcapOf, CURVE_SUPPLY, DEFAULTS } from '../app/js/curve.js';

const usd = (n) => BigInt(Math.round(n * 1e6));
let pass = 0; const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };

t('launch price and market cap', () => {
  const c = newCurve();
  assert.ok(Math.abs(priceOf(c) - 4000 / 1.073e9) < 1e-12);
  assert.ok(Math.abs(mcapOf(c) - 3727.86) < 1);
});

t('round trip loses about two 2% fees', () => {
  const c = newCurve();
  const b = applyBuy(c, usd(1000));
  const s = applySell(c, b.tokensOut);
  const lost = 1000 - Number(s.usdOut) / 1e6;
  assert.ok(lost > 39 && lost < 41, `lost ${lost}`);
});

t('graduation: curve sells exactly 800M and raises about $11.7k', () => {
  const c = newCurve();
  const q = applyBuy(c, usd(50_000));
  assert.equal(c.tokensSold, CURVE_SUPPLY);
  assert.equal(c.graduated, true);
  const raised = Number(c.realUsd) / 1e6;
  assert.ok(Math.abs(raised - 11_721) < 120, `raised ${raised}`);
  assert.ok(Number(q.usdUsed) / 1e6 < 12_000);
  console.log(`   graduation: raised $${raised.toFixed(0)}, end price $${priceOf(c).toExponential(3)}, end mcap $${mcapOf(c).toFixed(0)}`);
});

t('solvency over 10,000 random trades', () => {
  let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const c = newCurve(); const bags = [0n, 0n, 0n, 0n, 0n]; let held = 0n; let fees = 0n;
  for (let i = 0; i < 10_000 && !c.graduated; i++) {
    const u = Math.floor(rnd() * 5);
    if (rnd() < 0.6 || bags[u] === 0n) {
      const q = applyBuy(c, usd(0.1 + rnd() * 300)); bags[u] += q.tokensOut; held += q.usdUsed; fees += q.fee;
    } else {
      const amt = bags[u] / 2n || bags[u];
      try { const q = applySell(c, amt); bags[u] -= amt; held -= q.usdOut; fees += q.fee; } catch (e) { if (e.message !== 'TradeTooSmall') throw e; }
    }
    assert.ok(held >= c.realUsd + fees - 1n, `insolvent at ${i}`);
  }
});

t('quote never takes more than offered', () => {
  const c = newCurve();
  for (const x of [0.1, 1, 999.99, 11_999, 12_000, 1e6]) { const q = quoteBuy(c, usd(x)); assert.ok(q.usdUsed <= usd(x)); }
});

console.log(`\n${pass} passed (fee ${DEFAULTS.tradeFeeBps} bps)`);
