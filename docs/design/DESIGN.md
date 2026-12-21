# HALFSEC design system: Signal

Chosen Dec 20, 2026 from three boards ([concepts.md](concepts.md)). Signal is product-first trading at night: a deep
black instrument where every Tempo block lights one tick of a ring, the real app is the picture, and one periwinkle
accent marks what you can act on. Built from the research in [ui-ux-research.md](ui-ux-research.md); the plan that
led here is [PLAN.md](PLAN.md); the order of work is [BUILD.md](BUILD.md).

## 1. Idea

**Every half second, a new market clears.** Time is the material. The block ring (120 ticks, one lit per block) is the
brand's picture, its loader, its live pulse and, seeded by address, every market's signature.

| Element | What it is |
|---|---|
| Block ring | 120 ticks; the newest lit tick in periwinkle, fading over 24 ticks. Hero, top bar (mini), trade confirmation |
| Signature ring | 36 ticks around a market's logo, tick lengths drawn from its address. Every market has its own |
| Receipt | Every trade ends in a receipt: amount, asset, settle time, fee, block |
| Floating product | The landing shows the live app framed as an object (Coinbase pattern), not illustrations |

## 2. Tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#050608` | Canvas |
| `--s1` | `#0b0d11` | Raised panels |
| `--s2` | `#111419` | Inputs, rows on hover |
| `--s3` | `#171b22` | Pressed, chips |
| `--line` | `#1e222b` | Hairlines |
| `--line-2` | `#2a303b` | Strong hairlines, borders on controls |
| `--ink` | `#eef1f6` | Text (17.9:1) |
| `--ink-2` | `#a3aab8` | Secondary text (8.69:1) |
| `--ink-3` | `#7d8595` | Labels, captions (5.46:1, 4.88:1 on panels) |
| `--acc` | `#8b9cff` | The one accent: primary actions, focus, lit ticks, links (8.01:1) |
| `--acc-ink` | `#080b24` | Text on accent (7.66:1) |
| `--up` | `#5ee0b0` | Buys, gains, repaid (12.32:1) |
| `--down` | `#ff7d8a` | Sells, losses, missed (8.26:1) |
| `--warn` | `#f5c26b` | Risk flags, test-mode notice (12.37:1) |
| Radius | 6 / 10 / 14 px | Controls / panels / feature panels |
| Shadow | `0 40px 120px -20px rgba(139,156,255,.22)` | Only the floating product and dialogs |

One dark theme for every viewer setting: Signal is a night instrument, and the RWA and credit screens use the same
canvas with calmer density.

## 3. Type

| Role | Face | Size / weight / tracking |
|---|---|---|
| Display | Geist 300 | clamp(44px, 7vw, 104px), line-height .98, -0.05em; second line in `--ink-2` |
| Page title | Geist 300 | 36-48 px, -0.035em |
| Section title | Geist 500 | 16-18 px |
| Body | Geist 400 | 15-16 px, 1.55 |
| Labels | Geist 500 | 13 px, `--ink-3`, sentence case |
| Figures | Geist Mono 400-500, tabular | Every price, size, time, block, percent |

No uppercase tracked eyebrows. Mono only for numbers and code.

## 4. Layout

- Top bar 60 px: mark, nav (Pulse, Real assets, Credit, Launch, Portfolio, Agents), search, live block with mini
  ring, wallet. Hairline below, glass `rgba(5,6,8,.8)` with blur.
- Content max 1480 px, gutters `max(4vw,16px)`; landing hero centered.
- Panels sit on `--s1` with a 1 px `--line` border, never shadows (except the floating product).
- Phone: bottom bar with Pulse, Assets, Credit, Launch, Portfolio; tables collapse to rows.

## 5. Components

| Component | Spec |
|---|---|
| Button | 40 px (44 on touch), radius 8. Primary: `--ink` fill, `--bg` text. Accent: `--acc` fill, `--acc-ink` text for the one key action per view. Secondary: `--s1`, `--line-2` border |
| Chip | 32 px pill, `--line` border; pressed = `--ink` fill |
| Input | 44 px, `--s2`, `--line-2` border, focus ring `--acc` 2 px |
| Market row | Signature ring 48 px, name + ticker, figures in mono, progress bar 3 px (`--acc` to `--up`), quick action |
| Trade box | Buy/sell segment (buy = `--up` fill, sell = `--down` fill), amount with unit, quote list in mono, risk line, accent action |
| Receipt | `--s1` panel, mono figures, "Settled in 0.48 s" in `--up` |
| Certificate | Issuer, wrapper, documents, audit, risks; each row label `--ink-3`, value `--ink` |
| Repayment ring | Each tick a scheduled payment: `--up` paid, `--line-2` due, `--down` missed |
| KYC gate | Replaces the trade box for unverified wallets: what is needed, "Verify wallet" accent action, why |
| Toast | `--s2` panel, colored dot |
| Badges | 11 px pills: New `--s3`, Hot `--acc` tint, Done `--up` tint, Test `--warn` tint |

## 6. Motion

- The block ring advances one tick per block (~0.5 s). Nothing else moves continuously.
- Trade rows flash `--up`/`--down` once for 900 ms. Receipts rise 8 px over 320 ms.
- Easing `cubic-bezier(.22,.61,.36,1)`. Transform and opacity only.
- Reduced motion: the ring freezes with 24 lit ticks, flashes and the ticker stop.

## 7. Copy

Plain and numeric (see [voice-and-copy.md](voice-and-copy.md)). Headline pattern: a plain first line and a quieter
second line in `--ink-2`. Every test-data screen says so.

## 8. Independence

Footer on every screen: "HALFSEC runs on Tempo. Not affiliated with Stripe, Paradigm or Tempo."
