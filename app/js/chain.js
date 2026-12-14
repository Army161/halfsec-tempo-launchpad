// Live source: reads the HalfsecLaunchpad contract on Tempo and sends transactions through
// the user's browser wallet. Tempo has no native coin; fees are paid in pathUSD.
import { ACTIVE, LAUNCHPAD_ABI, TIP20_ABI } from './config.js';

const { ethers } = window;
const DEADLINE_SEC = 120;

export function createChainSource(store, { onStatus = () => {} } = {}) {
  const rpc = new ethers.JsonRpcProvider(ACTIVE.rpc, ACTIVE.chainId, { staticNetwork: true });
  const pad = new ethers.Contract(ACTIVE.launchpad, LAUNCHPAD_ABI, rpc);
  const iface = pad.interface;
  const topicLaunch = iface.getEvent('TokenLaunched').topicHash;
  const topicTrade = iface.getEvent('Trade').topicHash;
  const topicGrad = iface.getEvent('Graduated').topicHash;
  let fromBlock = ACTIVE.deployBlock;
  let signer = null;
  let account = null;

  function handle(log) {
    const parsed = iface.parseLog(log);
    if (!parsed) return;
    const a = parsed.args;
    if (parsed.name === 'TokenLaunched') {
      store.addToken({
        address: a.token, creator: a.creator, name: a.name, symbol: a.symbol, logoURI: a.logoURI,
        description: a.description, website: a.website, twitter: a.twitter, telegram: a.telegram,
        createdAt: Number(a.timestamp), hue: parseInt(a.token.slice(2, 6), 16) % 360,
        curve: { virtualUsd: 4000n * 1000000n, virtualTokens: 1073000000n * 1000000n, realUsd: 0n, tokensSold: 0n, graduated: false },
      });
    } else if (parsed.name === 'Trade') {
      store.addTrade(a.token, {
        id: `${log.transactionHash}-${log.index}`, trader: a.trader, isBuy: a.isBuy, usdAmount: a.usdAmount,
        tokenAmount: a.tokenAmount, fee: a.fee, timestamp: Number(a.timestamp), txHash: log.transactionHash,
        curve: { virtualUsd: a.virtualUsd, virtualTokens: a.virtualTokens, realUsd: a.realUsd, tokensSold: a.tokensSold },
      });
    } else if (parsed.name === 'Graduated') {
      store.markGraduated(a.token);
    }
  }

  async function sync() {
    const latest = await rpc.getBlockNumber();
    if (latest < fromBlock) return;
    const step = 20_000;
    for (let start = fromBlock; start <= latest; start += step + 1) {
      const end = Math.min(latest, start + step);
      const logs = await rpc.getLogs({ address: ACTIVE.launchpad, fromBlock: start, toBlock: end, topics: [[topicLaunch, topicTrade, topicGrad]] });
      logs.sort((x, y) => x.blockNumber - y.blockNumber || x.index - y.index).forEach(handle);
    }
    fromBlock = latest + 1;
    store.setBlock(latest, Date.now());
  }

  async function ensureChain(eth) {
    const hex = '0x' + ACTIVE.chainId.toString(16);
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] });
    } catch (e) {
      if (e.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: hex, chainName: ACTIVE.label, rpcUrls: [ACTIVE.rpc], blockExplorerUrls: [ACTIVE.explorer],
          // Tempo has no native coin; wallets require a placeholder. Balances that matter are pathUSD.
          nativeCurrency: { name: 'USD', symbol: 'USD', decimals: 18 },
        }],
      });
    }
  }

  async function wallet() {
    if (!signer) throw new Error('Connect a wallet first');
    return signer;
  }

  async function approveIfNeeded(tokenAddr, amount) {
    const s = await wallet();
    const t = new ethers.Contract(tokenAddr, TIP20_ABI, s);
    const allowance = await t.allowance(account, ACTIVE.launchpad);
    if (allowance >= amount) return;
    const tx = await t.approve(ACTIVE.launchpad, amount); // exact amount, never unlimited
    await tx.wait();
  }

  const deadline = () => BigInt(Math.floor(Date.now() / 1000) + DEADLINE_SEC);

  return {
    kind: 'live',
    async start() {
      await sync();
      let failures = 0;
      setInterval(async () => {
        try {
          await sync();
          if (failures >= 3) onStatus('Reconnected to Tempo', false);
          failures = 0;
        } catch (e) {
          failures++;
          console.warn('sync', e);
          if (failures === 3) onStatus('Lost connection to Tempo. Retrying every second…', true);
        }
      }, 1000);
    },
    async connect() {
      const eth = window.ethereum;
      if (!eth) throw new Error('No browser wallet found. Install MetaMask, Rabby or another EVM wallet.');
      await eth.request({ method: 'eth_requestAccounts' });
      await ensureChain(eth);
      const bp = new ethers.BrowserProvider(eth);
      signer = await bp.getSigner();
      account = await signer.getAddress();
      store.setWallet({ address: account, preview: false });
      eth.on?.('accountsChanged', () => location.reload());
      eth.on?.('chainChanged', () => location.reload());
      return account;
    },
    async balances(token) {
      if (!account) return { usd: 0n, token: 0n };
      const usd = new ethers.Contract(ACTIVE.pathUsd, TIP20_ABI, rpc);
      const [u, t] = await Promise.all([
        usd.balanceOf(account),
        token ? new ethers.Contract(token, TIP20_ABI, rpc).balanceOf(account) : 0n,
      ]);
      return { usd: u, token: t };
    },
    async quoteBuy(token, usdIn) { const [tokensOut, usdUsed, fee] = await pad.quoteBuy(token, usdIn); return { tokensOut, usdUsed, fee }; },
    async quoteSell(token, tokensIn) { const [usdOut, fee] = await pad.quoteSell(token, tokensIn); return { usdOut, fee }; },
    async buy(token, usdIn, minOut, referrer) {
      await approveIfNeeded(ACTIVE.pathUsd, usdIn);
      const tx = await pad.connect(await wallet()).buy(token, usdIn, minOut, referrer || ethers.ZeroAddress, ethers.ZeroAddress, deadline());
      return tx.wait();
    },
    async sell(token, tokensIn, minOut, referrer) {
      await approveIfNeeded(token, tokensIn);
      const tx = await pad.connect(await wallet()).sell(token, tokensIn, minOut, referrer || ethers.ZeroAddress, ethers.ZeroAddress, deadline());
      return tx.wait();
    },
    async stakeInfo(token) {
      if (!account) return { staked: 0n, pending: 0n, total: await pad.totalStaked(token) };
      const [st, pending, total] = await Promise.all([pad.stakes(token, account), pad.pendingHolderRewards(token, account), pad.totalStaked(token)]);
      return { staked: st.amount, pending, total };
    },
    async stake(token, amount) {
      await approveIfNeeded(token, amount);
      const tx = await pad.connect(await wallet()).stake(token, amount);
      return tx.wait();
    },
    async unstake(token, amount) { const tx = await pad.connect(await wallet()).unstake(token, amount); return tx.wait(); },
    async harvest(token) { const tx = await pad.connect(await wallet()).harvest(token); return tx.wait(); },
    async feeShares() { const s = await pad.feeShares(); return { platform: s.platform, creator: s.creator, trader: s.trader, holders: s.holders, kol: s.kol, agent: s.agent }; },
    async launch(meta) {
      const fee = await pad.launchFee();
      await approveIfNeeded(ACTIVE.pathUsd, fee + meta.devBuyUsd);
      const tx = await pad.connect(await wallet()).launch([
        meta.name, meta.symbol, meta.logoURI, meta.description, meta.website, meta.twitter, meta.telegram, meta.devBuyUsd, meta.devBuyMinTokens, ethers.ZeroAddress,
      ]);
      const rc = await tx.wait();
      const ev = rc.logs.map((l) => { try { return iface.parseLog(l); } catch { return null; } }).find((p) => p?.name === 'TokenLaunched');
      return ev?.args.token;
    },
    async claimable() { return account ? pad.claimable(account) : 0n; },
    async claim() { const tx = await pad.connect(await wallet()).claimFees(); return tx.wait(); },
    async fund() {
      if (!ACTIVE.faucetRpc) throw new Error('No faucet on this network');
      if (!account) throw new Error('Connect a wallet first');
      return rpc.send('tempo_fundAddress', [account]);
    },
    explorerTx: (h) => `${ACTIVE.explorer}/tx/${h}`,
    explorerAddr: (a) => `${ACTIVE.explorer}/address/${a}`,
  };
}
