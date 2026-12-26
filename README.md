# HALFSEC: real assets and credit on Tempo

A launchpad where businesses raise money by tokenizing invoices, private credit, real estate and royalties, and by
opening credit pools. Only verified wallets can invest. Built on Tempo, the payments chain incubated by Stripe and
Paradigm. Status: **test mode**. The offerings are samples, the money is fake and nothing is on-chain yet.

| Part | Where | State |
|---|---|---|
| App: the Pulse board, real assets, credit pools, launch an offering, portfolio, agents | `app/` (static, no build step) | Runs in test mode with sample data. The block counter reads the live Tempo testnet. |
| Business logic checks | `sim/test-rwa.mjs` | `npm test` |
| Design system and plans | `DESIGN.md`, `docs/design/` | Signal (concept C) |
| Contracts | private repo `army161/halfsec-contracts` | Holds the earlier memecoin contracts, which this app no longer uses. Contracts for real-asset offerings and credit pools are the next step. |

## Pages

- **The Pulse** (`#/`): every offering and credit pool with target yield, term, how much is raised and when the raise
  closes, plus a feed of simulated investments.
- **Real assets** (`#/assets`, `#/asset/<id>`): invoices, private credit, real estate and royalties, each with its
  terms, risks, documents and certificate. Buying needs a verified wallet.
- **Credit** (`#/credit`, `#/pool/<id>`): lending pools, borrowing against real-asset tokens, Launch Now Pay Later for
  issuers, and agent credit scores.
- **Launch** (`#/launch`): a verified business lists an offering or opens a credit pool. In test mode it goes on the
  Pulse at once.
- **Portfolio** (`#/me`) and **Agents** (`#/agents`).

## Run it

    npm run dev      # serves app/ on http://localhost:5173
    npm test

## Deploy

Vercel serves `app/` as static files (`vercel.json`). Import the repo at vercel.com/new; no settings to change.

## Before real money

Tokenized real assets are usually securities and the pools are loans. Going live needs a securities and lending lawyer,
a legal entity (SPV) for each asset, licensed identity checks, and audited contracts. Until then HALFSEC stays on the
testnet with fake money.
