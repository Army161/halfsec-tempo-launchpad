# HALFSEC redesign plan

> **Decision, Dec 26, 2026:** memecoins are removed. HALFSEC is business only: tokenized real assets and credit
> pools. Where this plan mentions the memecoin board, read the Pulse as the board of offerings and pools.

## Goal

Make HALFSEC look and feel like a million-dollar product: concept-led, calm, precise, trusted enough for real assets
and credit, and still fast enough for the memecoin board. The bar is the IOTA LaunchPad: one owned idea carried
through words, pictures, artifacts and pacing.

## What we know

- **Product:** one app for people and agents on Tempo. Memecoin board stays; a new Real assets and Credit hub is added
  (invoices, credit notes, real estate, royalty shares; lending pools, borrow against assets, agent credit scores,
  launch-now-pay-later; KYC'd buyers via TIP-403). Details: [rwa-credit-ux.md](rwa-credit-ux.md).
- **Reference:** IOTA LaunchPad, studied from source and the running build ([ui-ux-research.md](ui-ux-research.md)).
- **Peers:** Superstate, Ondo, Maple live; Stripe, Mercury, Coinbase, Revolut, Linear, Apple from their design
  systems. Shared traits: one owned visual idea, one accent, alternating tones, light display weights, real imagery,
  product shown early, specific copy.

## The decision

Three directions were built as real screens ([concepts.md](concepts.md)). **Army chose C, Signal** (Dec 20, 2026):
product-first trading at night, a live block ring as the brand's picture and every market's signature, one
periwinkle accent. The system is in [DESIGN.md](DESIGN.md); the work order in [BUILD.md](BUILD.md).

## The system in brief

See [DESIGN.md](DESIGN.md): black canvas `#050608`, periwinkle `#8b9cff`, mint and rose for up and down, Geist and
Geist Mono, block and signature rings, receipts and certificates, one dark theme.

## How it gets built

1. **DESIGN.md:** tokens, tones, type scale, components and screen specs for the chosen concept.
2. **BUILD.md:** the order of work, the files each step touches and its checks.
3. **Rebuild** in the existing vanilla JS app (no framework change): tokens first, then shell, landing, board and token
   page, launch, the new real-asset and credit screens, portfolio and agents.
4. **Prove it:** Playwright at 390/720/1440 in both tones, no console errors, guidelines audit, then update the preview
   and push the branch. Merging to main is your call.

Tooling and method: [tools-used.md](tools-used.md), [connectors-used.md](connectors-used.md),
[skills-used.md](skills-used.md), [craft-anything.md](craft-anything.md), [rea.md](rea.md). Progress:
[tasks.md](tasks.md).

## Open items

- Mobbin: connect its MCP or sign in if you want flow research ([mobbin.md](mobbin.md)).
