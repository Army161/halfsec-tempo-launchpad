# Build plan: Signal

The app stays vanilla JS modules with one stylesheet (no framework change). Each step lists files and its check.

| # | Step | Files | Check |
|---|---|---|---|
| 1 | Tokens, base, components in Signal | `app/css/app.css` | No old tokens left; contrast per DESIGN.md |
| 2 | Shell: fonts, top bar with mini block ring, nav with Real assets and Credit, phone bar, footer | `app/index.html` | Nav works at 390/720/1440 |
| 3 | Rings: block ring canvas and per-market signature ring | `app/js/ring.js` | Same address draws the same ring; reduced motion freezes |
| 4 | Landing: centered headline over the block ring, floating live market (top coin + trade preview), stats row | `app/js/app.js` | Hero fits one screen at 1440x900 and 390x844 |
| 5 | Pulse board and coin page restyled; avatars wear signature rings | `app/js/app.js`, `app/css/app.css` | Trades flash, chart draws in Signal colors |
| 6 | Real assets hub and asset page: certificate, terms, risks, documents, verified holders, KYC gate, fixed-price buy | `app/js/rwa.js` | Unverified wallet sees the gate; verified test wallet can buy |
| 7 | Credit hub and pool page: terms, repayment ring, fund and withdraw | `app/js/rwa.js` | Repayment ring matches the schedule |
| 8 | Portfolio adds real-asset and credit positions | `app/js/app.js`, `app/js/rwa.js` | Purchases appear after buying |
| 9 | Verify | Playwright at 390/720/1440; console errors; sideways scroll; guidelines audit | All green |
| 10 | Ship | Preview artifact, push `design-program` | Merge to main is Army's call |

Test data only: every RWA and credit figure is a labelled sample until issuers, KYC and contracts exist.
