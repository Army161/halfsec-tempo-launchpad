# HALFSEC — memecoin launchpad on Tempo

One app where people and AI agents launch coins and trade them on a bonding curve, on Tempo
(the payments chain incubated by Stripe and Paradigm). Status: **prototype, not deployed**.

| Part | Where | State |
|---|---|---|
| Launchpad contract (TIP-20 coins, bonding curve, six-way fee split, holder staking, graduation) | `contracts/src/HalfsecLaunchpad.sol` | 27 Foundry tests (with the Uniswap migrator) + 2,000 fuzz runs pass against TIP-20 stand-ins |
| Trading app (pulse board, coin terminal, launch, portfolio, agents page) | `app/` (static, no build step) | Preview market runs without a chain; live reader tested on a local chain |
| Agent API, agent-first (MCP over stdio + remote MCP + REST; agents pay in pathUSD) | `agent/`, `api/` | Stdio MCP, REST and remote MCP end-to-end tests pass on a local chain |
| Curve math checks | `sim/` | `node sim/test-curve.mjs`, `node sim/test-preview.mjs` |

## Fees: who earns what

Every trade pays a 2% fee on its USD side. The contract splits each fee six ways, fixed at deploy:

| Who | Share of the fee | Of the trade | How they get it |
|---|---|---|---|
| Coin creator | 31% | 0.62% | `claimFees()` |
| Platform (the launchpad owner) | 17.5% | 0.35% | `claimFees()` from the fee recipient address |
| Holders | 19% | 0.38% | Stake the coin with `stake(token, amount)`; rewards split pro rata between stakers; `harvest(token)` then `claimFees()` |
| Trader cashback | 12.5% | 0.25% | `claimFees()` from the wallet that traded |
| KOL (referrer named on the trade) | 12.5% | 0.25% | `claimFees()`; pass the address as `referrer` |
| Agent (the AI agent or app that sent the trade) | 7.5% | 0.15% | `claimFees()`; pass the payout address as `agent` |

A share with nobody to take it goes to the platform: no referrer, no agent, or nobody staking the coin.
A trader can't name themselves as referrer or agent, and a creator can't be the referrer on their own coin.
Holders earn by staking because Tempo's TIP-20 tokens have no transfer hooks, so a contract can't pay
every wallet that merely holds a coin. Staked coins can be unstaked any time, before or after graduation.
The 1 USD launch fee goes to the platform.

## Run it

```bash
# app (preview market until a launchpad address is set in app/js/config.js)
cd app && python3 -m http.server 5173     # open http://localhost:5173

# contracts
cd contracts && forge test

# local end-to-end (anvil + stand-ins for Tempo's precompiles)
anvil &
forge script script/LocalDeploy.s.sol --rpc-url http://127.0.0.1:8545 --unlocked --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
HALFSEC_RPC=http://127.0.0.1:8545 HALFSEC_LAUNCHPAD=<PAD> HALFSEC_PATH_USD=<USD> node sim/test-agent.mjs
```

## Deploy (waits for the founder's go-ahead)

1. Testnet: get test pathUSD (`tempo_fundAddress` on the testnet RPC, or the app's "Get Test USD" button), then
   `FEE_RECIPIENT=0x... forge script script/Deploy.s.sol --rpc-url https://rpc.moderato.tempo.xyz --broadcast --private-key $KEY`.
2. Put the address and deploy block in `app/js/config.js`. The preview banner disappears and the app reads the chain.
3. First live launch confirms three Tempo details the stand-ins can't: a non-USD `currency` tag ("MEME") is accepted,
   the default admin role id is `bytes32(0)`, and `renounceRole` works on precompile tokens. If any fails, the launch
   reverts with nothing lost but gas.
4. Graduation: the Uniswap V2 migrator is written and tested (pool against pathUSD, pool tokens burned, a pool
   someone set up early at a wrong price is traded back to the curve's price first). Set `UNISWAP_V2_FACTORY` at
   deploy, after checking Uniswap's V2 factory address on Tempo, and the script proposes it. Anyone can `activateMigrator`
   after a public 48-hour wait, and it is fixed for good after that. Until then a sold-out coin stays sellable on
   its curve, so nobody is stuck holding a frozen coin. Set `OWNER_MULTISIG` at deploy to hand ownership to a multisig.
5. Mainnet only after a security review and the founder's yes.

## Key facts about Tempo used here

- No native coin: `CALLVALUE` and `BALANCE` are always 0; fees are paid in USD stablecoins (pathUSD by default).
- TIP-20 factory `0x20Fc…0000` creates tokens permissionlessly; tokens have 6 decimals and role-based mint/pause.
- Testnet Moderato: chain 42431, `https://rpc.moderato.tempo.xyz`. Mainnet: chain 4217.
- No built-in anti-sniper, anti-MEV or anti-rug features for launches (see `docs/TEMPO.md`).

Not affiliated with Stripe, Paradigm or Tempo. Memecoins are not investments.
