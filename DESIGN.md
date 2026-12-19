# HALFSEC design system

Adapted from the payments-infrastructure system in awesome-design-md (light canvas, navy ink, thin display type,
atmospheric color band, tabular money figures), re-branded for HALFSEC. No third-party logos, names, wordmarks or
signature brand colors. The footer keeps the "Not affiliated with Stripe, Paradigm or Tempo" line.

- **Idea:** "half a second". The pulse dot beats on every Tempo block, the logo mark is a half-filled disc, trades flash
  softly on the board and a ticker tape scrolls live trades (with a pause button).
- **Canvas:** white `#ffffff`, soft bands `#f6f8fb`, surfaces `#f4f6fa / #e9edf3`, hairlines `#e4e8ef / #d3d9e3`.
- **Ink:** navy `#0b1a2e`, secondary `#3a4a60`, muted `#677489`. Never pure black.
- **Accent:** cobalt `#3341f0` (press `#2531c9`, soft tint `#eceefe`). One filled pill per area.
- **Atmosphere:** a skewed band of cobalt, teal `#14c3c9`, apricot `#ff9b66` and periwinkle `#a9b5ff` across the top
  right, fading to white on the left so text stays on clean canvas. Static, no animation.
- **Signals:** up `#0a9d6a`, down `#e0464e`, graduated `#0e8fb3`, warning amber on `#fff7e8`.
- **Type:** Inter Tight 300 for display with tight negative tracking, Inter 400/500/600 for UI, `ss01` on, tabular
  figures (`tnum`) for every price, count and table. No monospace except code.
- **Shape:** pill buttons, chips and tabs; 10 to 18 px radius on panels; soft navy-tinted shadows.
- **Dark theme:** the same system at night: `#08111f` canvas, `#0e1a2c` panels, periwinkle accent `#7480ff`, band at
  lower opacity. Follows the system setting or `data-theme`.
- **Motion:** only the pulse, trade flashes and ticker; everything stops under reduced motion.
