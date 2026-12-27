// The parts of viem (MIT, https://viem.sh) that the HALFSEC app uses, bundled into app/vendor/viem.js.
// Built from tools/vendor: npm ci && npm run build
export { createClient, custom, http, defineChain } from 'viem';
export {
  readContract, multicall, getLogs, getBlockNumber, getBlock, waitForTransactionReceipt,
  writeContract, simulateContract, getChainId, requestAddresses, getAddresses, switchChain, addChain,
} from 'viem/actions';
export {
  decodeEventLog, encodeFunctionData, formatUnits, parseUnits, getAddress, isAddress, keccak256, toHex,
  stringToHex, hexToString, zeroAddress, maxUint256, BaseError, ContractFunctionRevertedError, UserRejectedRequestError,
} from 'viem';
