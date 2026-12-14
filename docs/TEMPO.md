# What Tempo gives a launchpad (checked 2026-12-14)

Sources: Tempo docs index (tempo.com/developers/llms.txt), TIP-20 spec, EVM compatibility page, payment lane spec,
Four Pillars research on Tempo, viem's Tempo ABIs.

## Built-in protections for token launches: none
- MEV: leaders are picked at random per view, which makes front-running harder, but the leader can still reorder
  transactions in its block. Validators are a permissioned set. Swaps and contract calls go in the general lane.
- Rugs: a TIP-20 token's admin can mint (issuer role), pause, freeze via transfer policies and burn from blocked
  wallets. HALFSEC renounces every role at launch, so its coins have none of these powers.
- Snipers: nothing chain-level. (Founder's call, 2026-12-14: report only, don't add our own.)

## Real features worth building on
- Fee sponsorship: an app can pay users' network fees → "trade without holding gas".
- Passkeys (Face ID / Windows Hello) and access keys with spending limits → one-tap onboarding; safe agent wallets.
- ~0.5 s blocks with deterministic finality (no reorgs) → 1-second candles are real.
- Fees in USD stablecoins, no gas token.
- Batched atomic calls → approve + buy in one signature.
- Stablecoin order-book DEX (USD stablecoins only, so not for memecoins), Fee AMM.
- Payment lanes, privacy zones, virtual deposit addresses, receive policies.
- MPP (machine payments over HTTP 402) → charge agents per call for premium data.
- Uniswap V3 and V4 are live on Tempo → graduation target.
