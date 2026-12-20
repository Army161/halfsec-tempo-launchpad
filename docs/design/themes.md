# Themes

Two tones share one set of color roles, so any band, card or whole page can switch tone (the IOTA pattern, applied
to HALFSEC's own palette). Concept A values; see [colors.md](colors.md).

| Role | Night (blued steel) | Enamel (dial white) |
|---|---|---|
| `--bg` | `#0a0f1a` | `#f3f1ea` |
| `--bg-raised` | `#111827` | `#faf8f3` |
| `--bg-sunk` | `#070b14` | `#e9e5da` |
| `--ink` | `#e8ecf4` | `#121722` |
| `--ink-2` | `#b9c2d3` | `#4a5160` |
| `--ink-3` (large/decorative only) | `#8c97ab` | `#6b7385` |
| `--rule` | `rgba(220,228,245,.12)` | `rgba(18,23,34,.12)` |
| `--accent` | `#8fb0ff` | `#2c4fa3` |
| `--jewel` | `#e05a6e` | `#a3102f` |
| `--up` | `#4fc99a` | `#1f6b4f` |
| `--down` | `#e05a6e` | `#a3102f` |

## Where each tone is used

| Surface | Tone |
|---|---|
| Landing hero, Pulse board, token trading page | Night |
| Register (all markets) on landing, real-asset and credit pages, docs, standards, forms | Enamel |
| Launch form | Enamel form, Night live preview |
| Agents | Night |

The viewer's system setting picks the default for app screens; `data-theme="night"` or `"enamel"` on the root
overrides it, and `.tone-night` / `.tone-enamel` scope a section.
