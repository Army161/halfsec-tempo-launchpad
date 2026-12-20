# UI and UX research

## 1. The reference: IOTA LaunchPad ("The Private Mint")

Studied from source (`Army161/iota-launchpad`, `app/src/styles/tokens.css`, views and components) and from the
built app running locally, at desktop and phone width.

| What it does | Evidence | Lesson for HALFSEC |
|---|---|---|
| One governing metaphor, applied everywhere | Mint vocabulary: strike, pour, assay, register, bourse, hallmark | Pick one idea and let it name sections, actions and artifacts |
| Every token gets a generated artifact | Engraved rosette seal from the coin package ID; a certificate of issue that fills in as you create | Give each HALFSEC market its own generated dial and a receipt/certificate |
| One huge photograph per major screen | Hero rosette plate, loupe, vault door, molten pour, bourse hall | One picture per screen, full bleed, 35-55% of the first view |
| Two tones that alternate by section | `ivory` and `vault` roles, scoped with `.tone-*` | Day and night tones on the same roles, switched per band |
| Editorial type pairing | Fraunces display, italic gold second line; Geist UI; Geist Mono labels | A high-contrast display face with an italic accent line, a clean UI sans, mono for numbers |
| Captioned plates | "PL. I · Engine-turned rosette..." | Number and caption the hero art; it reads as curated, not decorative |
| A pinned "life of a launch" story | Roman numerals I-V, certificate updating beside each step | Tell the launch and the credit lifecycle as a pinned sequence |
| Honest, specific copy | "Struck to a standard", five guarantees with exact numbers | Every claim is a checkable fact; risks stated beside the action |
| Slow, silky motion | `--ease-silk`, 900-1300 ms reveals | Motion is rare and expensive-feeling, never bouncy |
| Low radius, hairline rules | 2-4 px radius, rules at 14% ink | Precision over softness |

What not to take: gold leaf, paper grain, serif-everything, the mint vocabulary. Those are IOTA's.

## 2. Peer products (captured live in the built-in browser)

| Product | What the first screen does | Takeaway |
|---|---|---|
| Superstate (tokenized funds) | Dark full-bleed 3D render of steel tubes and a ring, short bold headline centered | A sculptural material object as the brand picture |
| Ondo Finance (tokenized assets) | Full-bleed city photograph, large centered sans headline, partner logos below | Real-world imagery to say "real assets" |
| Maple (onchain credit) | White page, one glossy orange glass orb with a serif headline inside it | One confident object and lots of white space reads expensive |
| Securitize | Page loaded; screenshot failed | Not used |
| Mercury, Hyperliquid | Not opened: financial sites need a per-site approval in your browser | Used their DESIGN.md systems instead |

## 3. Design systems on file (awesome-design-md)

- **Stripe:** gradient mesh hero, thin 300-weight display with negative tracking, tabular figures for money, one
  indigo CTA per band.
- **Mercury:** "a private bank that happens to be software"; night homepage, light product pages, one saturated
  action color, light variable weights, no shadows.
- **Coinbase:** white editorial canvas, display at weight 400, full-bleed dark heroes with floating product UI cards,
  up/down colors as text only.
- **Revolut:** black and white bands that slam together like magazine spreads.
- **Linear:** near-black canvas, four-step surface ladder, product screenshots do the selling.
- **Apple:** product photography first, alternating light and dark tiles, one blue accent, one shadow in the system.

## 4. What the best of them share

1. One owned visual idea carries the brand.
2. One accent color, used sparingly.
3. Light and dark bands alternate; the color change is the section divider.
4. Display type is light or regular weight, tightly tracked, never shouty.
5. Real material imagery or generated art, not icon grids or emoji.
6. The product itself appears early, framed like an object.
7. Numbers are tabular and the copy is specific.
