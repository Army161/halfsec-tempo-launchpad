// Network settings. HALFSEC is in test mode: sample offerings, fake money, nothing on-chain yet.
// The header's block counter reads the active network's RPC. Contract addresses are added once the
// real-asset and credit-pool contracts are deployed to the testnet.
export const NETWORKS = {
  testnet: {
    key: 'testnet',
    label: 'Tempo Testnet (Moderato)',
    chainId: 42431,
    rpc: 'https://rpc.moderato.tempo.xyz',
    explorer: 'https://explore.testnet.tempo.xyz',
    pathUsd: '0x20c0000000000000000000000000000000000000',
  },
  mainnet: {
    key: 'mainnet',
    label: 'Tempo Mainnet',
    chainId: 4217,
    rpc: 'https://rpc.tempo.xyz',
    explorer: 'https://explore.tempo.xyz',
    pathUsd: '0x20c0000000000000000000000000000000000000',
  },
};

export const ACTIVE = NETWORKS[new URLSearchParams(location.search).get('net') === 'mainnet' ? 'mainnet' : 'testnet'];
