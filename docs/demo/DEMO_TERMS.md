# HALFSEC demo listings on Tempo testnet (Moderato)

These offerings, credit pools and loans exist to show how HALFSEC works, using its real smart contracts on
Tempo's public testnet (chain ID 42431). They were created by one testnet wallet registered on-chain as
"HALFSEC Testnet Demo Issuer (not a real company)".

- No real company, asset, invoice, property, revenue stream, loan or investment is behind any of them.
- Every payment uses testnet pathUSD from Tempo's faucet, which has no monetary value.
- The demo wallet attested to its own status through the contract's testnet-only self-attestation, which is
  recorded on-chain with the SELF_ATTESTATION marker. It did not pass a real identity or business check.
- Target yields below are illustrative numbers chosen for the demo. They are not offers, forecasts or promises.

Anyone can check that a listing points to this exact text: each demo listing stores the keccak-256 hash of
this file as its documents hash.

## Demo offerings

| Listing | Symbol | Asset class | Holders | Price per token | Minimum raise | Maximum raise | Minimum ticket | Window | Maturity | Illustrative target yield |
|---|---|---|---|---|---|---|---|---|---|---|
| DEMO Receivables Note A | DEMO-RCV-A | Receivables | Verified | 1.00 pathUSD | 5,000 | 50,000 | 100 | 21 days | 120 days | 9.00% |
| DEMO Private Credit Note B | DEMO-PCN-B | Private credit | Accredited | 1.00 pathUSD | 10,000 | 100,000 | 1,000 | 28 days | 365 days | 11.00% |
| DEMO Real Estate Share C | DEMO-RES-C | Real estate | Verified | 10.00 pathUSD | 20,000 | 250,000 | 100 | 30 days | none | 7.50% |
| DEMO Revenue Share D | DEMO-REV-D | Revenue share | Verified | 1.00 pathUSD | 5,000 | 40,000 | 50 | 25 days | 540 days | 14.00% |

Amounts are in pathUSD. Windows and maturities run from the moment each listing was created.

## Demo credit pools

| Pool | Share symbol | Kind | Holders | Size cap | Minimum borrower score | Manager fee | Late fee | Grace period | Default period |
|---|---|---|---|---|---|---|---|---|---|
| DEMO SMB Credit Pool | DEMO-hSMB | SMB lending | Verified | 500,000 | none | 10% of interest | 2% of a late installment | 5 days | 30 days |
| DEMO Launch Credit Pool | DEMO-hLNPL | Launch now, pay later | Verified | 200,000 | 640 | 10% of interest | 2% of a late installment | 5 days | 30 days |
| DEMO RWA-Backed Credit Pool | DEMO-hRWA | RWA-backed lending | Accredited | 300,000 | none | 10% of interest | 2% of a late installment | 5 days | 30 days |

HALFSEC's platform fee on every pool is the share of interest set in the pool factory when the pool opened.

## Demo loans

| Pool | Borrower | Principal | APR | Schedule | Notes |
|---|---|---|---|---|---|
| DEMO SMB Credit Pool | the demo wallet | 25,000 | 12.00% | 12 weekly installments, equal principal | The first installment is paid when the loan is drawn, so the repayment record starts at 1 of 12. |
| DEMO Launch Credit Pool | the demo wallet | 8,000 | 10.00% | one payment after 45 days, bullet | Linked to DEMO Revenue Share D: if D reaches its minimum raise, the loan is paid off out of its proceeds. |

Interest is simple interest on the outstanding principal with an actual/365 fixed day count. The demo wallet both
manages the pools and borrows from them; a real pool would not lend to its own manager.
