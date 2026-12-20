# HALFSEC redesign plan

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

Three directions are built as real screens ([concepts.md](concepts.md)). **Recommended: A, Split second**: a
split-seconds chronograph as the governing idea, with a generated guilloché dial for every market, Night and Enamel
tones, Instrument Serif with Geist, blued steel with a ruby split hand.

## The system in brief (for A)

| Area | Decision | Detail |
|---|---|---|
| Tones | Night `#0a0f1a` and Enamel `#f3f1ea` on shared roles | [themes.md](themes.md) |
| Color | Blued steel accent, ruby jewel, verdigris up; measured AA | [colors.md](colors.md) |
| Type | Instrument Serif display, Geist UI, Geist Mono figures | [typography.md](typography.md) |
| Identity | Split dial mark, "Settled in a split second", watchmaker vocabulary, not-affiliated line | [branding.md](branding.md) |
| Art | Generated dials, hands, block ring; optional photo plates with your OK | [art.md](art.md) |
| Graphics | Dials, receipts, certificates, charts, repayment jewels | [graphics.md](graphics.md) |
| Motion | Split hand every 0.5 s, silk easing, compositor only | [motion.md](motion.md) |
| Copy | Plain, numeric, risks beside actions | [voice-and-copy.md](voice-and-copy.md) |
| Structure | Pulse, Real assets, Credit, Launch, Portfolio, Agents, Standards | [information-architecture.md](information-architecture.md) |
| Components | Dial, market row, receipt, certificate, trade box, pool card, KYC gate | [components.md](components.md) |
| Access | AA, 44 px targets, no color-only signals, reduced motion | [accessibility.md](accessibility.md) |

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

- Concept choice (A recommended).
- Photographic plates: generate with your image credits, or stay with generated art only.
- Mobbin: connect its MCP or sign in if you want flow research ([mobbin.md](mobbin.md)).
