# HALFSEC design system

Adapted from the awesome-design-md exchange system (dark trading canvas, one loud accent, green/red price signals),
re-branded for HALFSEC. No third-party logos, names or wordmarks.

- **Idea:** "half a second". Tempo settles in about 0.5 s, so the interface beats: a pulse dot fires on every block,
  the logo mark flips each beat, trades flash on the board, a ticker tape scrolls live trades, big buys jolt their card.
- **Voice:** provocative but true. Hero: "They built it for payroll. We built it for degens." Risk line in the footer.
- **Canvas:** near-black `#07080a`, surfaces `#0e1014 / #151920 / #1c212a`, hairlines `#222833`.
- **Accent:** acid lime `#d7ff3b` for primary actions and the king-of-the-hill frame. Never violet.
- **Signals:** up `#20e3a2`, down `#ff4d6d`, graduated `#3bc8ff`, warning `#ffb547`.
- **Type:** Space Grotesk (display), Inter (UI), JetBrains Mono with tabular numbers for every figure.
- **Radius:** sharp (4 / 8 / 12 px), fintech-grade.
- **Layout:** terminal first. Home = hero strip + king of the hill + three live columns (fresh, about to graduate,
  graduated) with one-click quick buys. Coin page = chart with 1s/15s/1m/5m candles, trades and holders, sticky trade box.
- **Motion:** compositor-only (transform/opacity), everything stops under reduced motion, the ticker has a pause button.
