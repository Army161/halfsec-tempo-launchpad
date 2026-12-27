# Quantum resistance plan

Status: proposal, Dec 20, 2026; Tempo facts rechecked Dec 27, 2026. Built on Tempo's own post-quantum roadmap instead of a custom chain-level scheme.

## Where the quantum risk is

A token has no key of its own. What a quantum computer could break is the **signature that authorizes a transfer**:
today a holder's secp256k1 (or P-256 passkey) key. So "quantum-resistant tokens" means: the accounts that can move
them are controlled by post-quantum keys, and every off-chain fact about them (launch metadata, RWA documents,
receipts) is signed with a post-quantum signature. Hashes (Keccak, SHA-256) are already considered quantum-safe.

## Tempo's roadmap (what we build on)

Checked Dec 27, 2026 against the Tempo node's own chain specifications (`crates/chainspec/src/genesis/moderato.json`
and `presto.json` in the Tempo repository) and the TIPs. Dates are scheduled and can still move.

| Upgrade | Moderato (testnet) | Mainnet | What it adds |
|---|---|---|---|
| T14 | live since Nov 24, 2026 | live since Dec 8, 2026 | Configurable accounts and access keys: an account's signers can change while its address stays the same |
| T15 | Jan 7, 2027, 15:00 UTC | Jan 12, 2027, 15:00 UTC | Post-quantum account keys (TIP-1158) |

T15's post-quantum keys:

- **TIP-1190, SLH-DSA-SHAKE-128s** (FIPS 205), signature type `0x06`.
- **TIP-1193, ML-DSA-65** (FIPS 204, NIST category 3), signature type `0x0a`. About four times faster to verify than
  SLH-DSA, with a 5,262-byte signature against 7,889.
- A post-quantum key derives its own 20-byte address and signs Tempo (`0x76`) transactions as a standalone account, as
  a scoped access key, or as the owner of a configurable account. An existing account keeps its address and can be set
  to require a post-quantum signature.

What this means for HALFSEC: **the contracts need no change.** They and the TIP-403 allowlists work with addresses,
and an address controlled by a post-quantum key looks the same to them. Until T15 is live, Tempo's signature verifier
and keychain accept only secp256k1, P-256 and WebAuthn keys.

Later, by Tempo's plan: post-quantum signatures by default, and TIP-1195 (draft) moving consensus to ML-DSA-65.

## HALFSEC layers

| # | Layer | What we build | When |
|---|---|---|---|
| 1 | Accounts | "Quantum-safe" status for every wallet: shows whether a PQ key (SLH-DSA or ML-DSA) is a signer and whether the old ECDSA key is removed. Guided upgrade flow | When T15 is live on testnet |
| 2 | Offerings and pools | Every real-asset token and credit pool is "quantum-guarded": the verifier adds a wallet to the TIP-403 allowlist only after checking that a post-quantum key controls it. No contract change: `HalfsecCompliance` already decides who is on the allowlist | After layer 1 |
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
