# Quantum resistance plan

Status: proposal, Dec 20, 2026. Built on Tempo's own post-quantum roadmap instead of a custom chain-level scheme.

## Where the quantum risk is

A token has no key of its own. What a quantum computer could break is the **signature that authorizes a transfer**:
today a holder's secp256k1 (or P-256 passkey) key. So "quantum-resistant tokens" means: the accounts that can move
them are controlled by post-quantum keys, and every off-chain fact about them (launch metadata, RWA documents,
receipts) is signed with a post-quantum signature. Hashes (Keccak, SHA-256) are already considered quantum-safe.

## Tempo's roadmap (what we build on)

- Configurable accounts: an account's signers can change without changing its address.
- T15 upgrade (targeting mainnet Jan 12, 2027; scope may change): SLH-DSA-SHAKE-128s (TIP-1190) and ML-DSA-65
  (TIP-1193, draft) account keys that holders can add as signers.
- Post-quantum signatures as the default by end of Q1 2027; TIP-1195 (draft) moves consensus to ML-DSA-65.

Sources: tempo.xyz blog and docs (T15 network upgrade), TIPs 1190/1191/1193/1195/1200.

## HALFSEC layers

| # | Layer | What we build | When |
|---|---|---|---|
| 1 | Accounts | "Quantum-safe" status for every wallet: shows whether a PQ key (SLH-DSA or ML-DSA) is a signer and whether the old ECDSA key is removed. Guided upgrade flow | When T15 is live on testnet |
| 2 | Tokens | Optional "Quantum-guarded" mode at launch: a TIP-403 allowlist of PQ-only accounts, so only PQ-controlled accounts can receive the token. Mandatory for real assets and credit (combined with the KYC allowlist) | After layer 1 |
| 3 | Admin keys | Launchpad owner and fee recipient behind a multisig; add PQ signers and drop ECDSA at T15 | At mainnet |
| 4 | Signed facts | Every launch's metadata, every RWA certificate and document, and every receipt signed with ML-DSA-65 (FIPS 204) by HALFSEC's key; the hash goes on chain at launch; anyone can verify in the browser | Now (no chain change needed) |
| 5 | Agent API | ML-DSA-signed responses and receipts for agents | Now |
| 6 | Vaults (optional) | For large RWA positions: an on-chain ML-DSA verifier contract (ZKNOX / Fireblocks implementations, about 1.2M gas per check) as a second factor | Only if native keys slip |

## Free resources

| Resource | Use |
|---|---|
| `@noble/post-quantum` (MIT) | ML-DSA, SLH-DSA, ML-KEM in the app and Vercel functions |
| Open Quantum Safe `liboqs` / `oqs-provider` | Server-side reference and testing |
| PQClean | Reference C implementations |
| NIST FIPS 203 / 204 / 205 | ML-KEM, ML-DSA, SLH-DSA specs and test vectors |
| ZKNOX ETHDILITHIUM / ETHFALCON, Fireblocks ML-DSA verifier | On-chain verifiers (layer 6 only) |
| Tempo TIPs and SDK | Native PQ account keys (layers 1-3) |

## Wording

Say "post-quantum ready" and "quantum-guarded", never "quantum-proof": no chain is fully post-quantum until its
consensus moves, and Tempo's consensus migration is still a draft.
