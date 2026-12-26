# Next steps (ordered by impact)

1. Contracts for real-asset offerings (TIP-20 tokens behind a TIP-403 verified-wallet allowlist, fixed-price sale in
   pathUSD, distributions) and credit pools (deposits, loans, repayments), deployed to Tempo testnet.
2. Wire the app to those contracts in place of the sample data.
3. Post-quantum protection, per `docs/design/QUANTUM.md`: ML-DSA-signed listings and receipts, then quantum-safe
   account keys when Tempo's T15 upgrade ships.
4. Licensed identity checks (KYC for investors, KYB for issuers) in place of the test buttons.
5. Agent access: read offerings, invest and lend within an owner's limits, agent credit lines.
6. Legal setup before any real money: lawyer, an SPV per asset, audited contracts.
