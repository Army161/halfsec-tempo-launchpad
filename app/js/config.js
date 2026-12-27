// Networks. The app reads contract addresses from deployments/<chainId>.json (written by the contracts'
// deploy script). A network without that file shows sample data, read-only.
export const NETWORKS = {
  testnet: {
    key: 'testnet',
    label: 'Tempo Testnet (Moderato)',
    chainId: 42431,
    rpc: 'https://rpc.moderato.tempo.xyz',
    explorer: 'https://explore.testnet.tempo.xyz',
    pathUsd: '0x20c0000000000000000000000000000000000000',
    faucet: true,
    testnet: true,
  },
  mainnet: {
    key: 'mainnet',
    label: 'Tempo Mainnet',
    chainId: 4217,
    rpc: 'https://rpc.tempo.xyz',
    explorer: 'https://explore.tempo.xyz',
    pathUsd: '0x20c0000000000000000000000000000000000000',
    faucet: false,
    testnet: false,
  },
  // A local fork of Moderato for development: anvil --network tempo --fork-url https://rpc.moderato.tempo.xyz --chain-id 31337
  local: {
    key: 'local',
    label: 'Local Tempo fork',
    chainId: 31337,
    rpc: 'http://127.0.0.1:8545',
    explorer: '',
    pathUsd: '0x20c0000000000000000000000000000000000000',
    faucet: false,
    testnet: true,
  },
};

const pick = new URLSearchParams(location.search).get('net');
export const ACTIVE = NETWORKS[pick in NETWORKS ? pick : 'testnet'];

export const explorerTx = (hash) => (ACTIVE.explorer && hash ? `${ACTIVE.explorer}/tx/${hash}` : '');
export const explorerAddr = (addr) => (ACTIVE.explorer && addr ? `${ACTIVE.explorer}/address/${addr}` : '');
