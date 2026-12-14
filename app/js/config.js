// Network and contract settings. Fill LAUNCHPAD after deploying contracts/src/HalfsecLaunchpad.sol.
// While LAUNCHPAD is empty the app runs its clearly labelled preview market (simulated, not on-chain).
export const NETWORKS = {
  testnet: {
    key: 'testnet',
    label: 'Tempo Testnet (Moderato)',
    chainId: 42431,
    rpc: 'https://rpc.moderato.tempo.xyz',
    explorer: 'https://explore.testnet.tempo.xyz',
    faucetRpc: true, // tempo_fundAddress on the public testnet RPC sends test pathUSD
    pathUsd: '0x20c0000000000000000000000000000000000000',
    launchpad: '', // set after testnet deploy
    deployBlock: 0,
  },
  mainnet: {
    key: 'mainnet',
    label: 'Tempo Mainnet',
    chainId: 4217,
    rpc: 'https://rpc.tempo.xyz',
    explorer: 'https://explore.tempo.xyz',
    faucetRpc: false,
    pathUsd: '0x20c0000000000000000000000000000000000000',
    launchpad: '', // mainnet deploy waits for the founder's go-ahead
    deployBlock: 0,
  },
};

export const ACTIVE = NETWORKS[new URLSearchParams(location.search).get('net') === 'mainnet' ? 'mainnet' : 'testnet'];

export const LAUNCHPAD_ABI = [
  'event TokenLaunched(address indexed token, address indexed creator, string name, string symbol, string logoURI, string description, string website, string twitter, string telegram, uint256 timestamp)',
  'event Trade(address indexed token, address indexed trader, bool indexed isBuy, uint256 usdAmount, uint256 tokenAmount, uint256 fee, uint256 virtualUsd, uint256 virtualTokens, uint256 realUsd, uint256 tokensSold, address referrer, address agent, uint256 timestamp)',
  'event Graduated(address indexed token, uint256 realUsd, uint256 timestamp)',
  'function launch((string name,string symbol,string logoURI,string description,string website,string twitter,string telegram,uint256 devBuyUsd,uint256 devBuyMinTokens,address agent) p) returns (address)',
  'function buy(address token, uint256 usdIn, uint256 minTokensOut, address referrer, address agent, uint256 deadline) returns (uint256)',
  'function sell(address token, uint256 tokensIn, uint256 minUsdOut, address referrer, address agent, uint256 deadline) returns (uint256)',
  'function quoteBuy(address token, uint256 usdIn) view returns (uint256 tokensOut, uint256 usdUsed, uint256 fee)',
  'function quoteSell(address token, uint256 tokensIn) view returns (uint256 usdOut, uint256 fee)',
  'function claimFees()',
  'function claimable(address) view returns (uint256)',
  'function launchFee() view returns (uint256)',
  'function migrate(address token)',
  'function feeShares() view returns (uint256 platform, uint256 creator, uint256 trader, uint256 holders, uint256 kol, uint256 agent)',
  'function tradeFeeBps() view returns (uint256)',
  'function stake(address token, uint256 amount)',
  'function unstake(address token, uint256 amount)',
  'function harvest(address token)',
  'function stakes(address token, address holder) view returns (uint256 amount, uint256 rewardDebt)',
  'function totalStaked(address token) view returns (uint256)',
  'function pendingHolderRewards(address token, address holder) view returns (uint256)',
];

export const TIP20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];

export const QUICK_BUYS = [5, 20, 100, 500];

// How every 2% trade fee is shared (basis points of the fee). Mirrors the deployed contract's
// feeShares(); the live app reads the contract and uses these only in the preview market.
export const FEE_SHARES = [
  { key: 'platform', label: 'Platform', bps: 3500, note: 'Runs HALFSEC' },
  { key: 'creator', label: 'Coin creator', bps: 2500, note: 'Whoever launched the coin' },
  { key: 'holders', label: 'Holders', bps: 1500, note: 'Split between everyone staking the coin' },
  { key: 'trader', label: 'Trader cashback', bps: 1000, note: 'Back to whoever made the trade' },
  { key: 'kol', label: 'KOL', bps: 1000, note: 'The referrer named on the trade' },
  { key: 'agent', label: 'Agent', bps: 500, note: 'The AI agent or app that sent the trade' },
];
export const TRADE_FEE_BPS = 200;
