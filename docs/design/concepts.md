# Concept directions

**Decision (Dec 20, 2026): C, Signal.** A was the recommendation; Army picked Signal. The system is in
[DESIGN.md](DESIGN.md).

Three directions, each built as a real screen in [concepts/](concepts/) and captured in
[screenshots/](screenshots/). Pick one; DESIGN.md is written for the winner.

## A. Split second (recommended)

**Idea:** HALFSEC is a precision instrument. "Half a second" becomes a split-seconds chronograph: two hands that run
together and split at the moment of settlement.

- **Picture:** a guilloché dial, engine-turned in code from each token's address, so every token gets its own dial the
  way every IOTA token gets its own rosette. The hero dial ticks; the red split hand jumps every 0.5 s.
- **Tones:** Night (blued-steel midnight `#0a0f1a`) for the hero and trading screens, Enamel (warm dial white
  `#f3f1ea`) for the register, real assets and reading pages. Sections alternate tone.
- **Type:** Instrument Serif for display (a high-contrast serif, italic second line in steel blue), Geist for UI,
  Geist Mono for figures.
- **Accent:** heat-blued steel `#2c4fa3` (light `#8fb0ff` at night); ruby `#a3102f` only for the split hand, the mark's
  jewel and sells.
- **Vocabulary:** Calibre (a token's spec), Dial (its seal), Register (all markets), Movement (live trades),
  Escapement (the bonding curve), Certificate (asset documents).
- **Why it wins:** it is ownable (no launchpad looks like a watch), it explains the product's one real advantage
  (speed) in a single picture, it scales from memecoins to real assets without changing costume, and it reaches the
  depth of the IOTA reference without copying its mint metaphor or gold palette.
- **Risk:** a serif-led luxury look can drift into IOTA's territory. Guardrails: steel and enamel, never gold or paper
  grain; dials and hands, never seals and engraving plates.

## B. Clearing house

**Idea:** the institutional payments look. White canvas, navy ink, one cobalt accent, a soft light band and a stack of
floating glass settlement receipts.

- Closest to the Stripe-style system already on `redesign/light-premium`, taken further with glass objects and a dark
  product band.
- Strength: instantly credible to issuers, lenders and KYC'd buyers. Weakness: polished but familiar; nothing a
  competitor could not also ship.

## C. Signal

**Idea:** product-first trading at night. Deep black, a live ring of 120 ticks that lights one tick per Tempo block,
and the real trade panel floating under the headline.

- Strength: shows the app working in the first second; great for agents and active traders.
- Weakness: dark trading UIs are the category default (Axiom, GMGN, Hyperliquid); it says "fast" but not "trusted",
  which the RWA and credit side needs.

## Recommendation

**A, with B's product discipline.** Use A's concept, tones, dial art and serif display for identity, landing,
asset and credit pages; use B's rules (one accent, pill actions, tabular figures, receipt cards, quiet tables) inside
the working app. C's block ring survives as the live "pulse" inside the trading screens.
