import { BrowserProvider, Wallet, formatEther, type Eip1193Provider } from 'ethers';
import type { EscrowWalletProviderType } from '../types/protocol';

interface Eip1193Window extends Window {
  ethereum?: Eip1193Provider & {
    on?: (event: string, listener: (...args: unknown[]) => void) => void;
    removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  };
}

export interface SignedWalletChallenge {
  address: string;
  providerType: EscrowWalletProviderType;
  chainId: number;
  networkName: string;
  nativeEthBalance: string;
  message: string;
  signature: string;
}

const CHAIN_NAMES: Record<number, string> = {
  1: 'Ethereum Mainnet',
  11155111: 'Sepolia Testnet',
  8453: 'Base Mainnet',
  84532: 'Base Sepolia',
  10: 'Optimism',
  42161: 'Arbitrum One',
  137: 'Polygon',
  31337: 'Local Hardhat',
};

export function hasInjectedBrowserWallet(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as Eip1193Window).ethereum);
}

export function shortenWalletAddress(address: string): string {
  if (!address || address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatNetworkName(chainId: number, fallback?: string): string {
  if (CHAIN_NAMES[chainId]) return CHAIN_NAMES[chainId];
  if (fallback && fallback !== 'unknown') return fallback;
  return `EVM Chain #${chainId}`;
}

function buildOwnershipChallenge(address: string, chainId: number): string {
  const nonce = Math.random().toString(36).slice(2, 10).toUpperCase();
  return [
    'TrustChain Escrow Wallet Verification',
    `Address: ${address}`,
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join('\n');
}

export async function signWithBrowserWallet(): Promise<SignedWalletChallenge> {
  const eth = typeof window !== 'undefined' ? (window as Eip1193Window).ethereum : undefined;
  if (!eth) {
    throw new Error(
      'No browser wallet extension detected (MetaMask / EIP-1193). Use the built-in Escrow Signer below.'
    );
  }

  const provider = new BrowserProvider(eth);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId) || 11155111;
  const rawBal = await provider.getBalance(address);
  const nativeEthBalance = Number(formatEther(rawBal)).toFixed(4);
  const message = buildOwnershipChallenge(address, chainId);
  const signature = await signer.signMessage(message);

  return {
    address,
    providerType: 'BROWSER_EIP1193',
    chainId,
    networkName: formatNetworkName(chainId, network.name),
    nativeEthBalance,
    message,
    signature,
  };
}

export async function signWithLocalEscrowWallet(): Promise<SignedWalletChallenge> {
  const wallet = Wallet.createRandom();
  const chainId = 11155111;
  const message = buildOwnershipChallenge(wallet.address, chainId);
  const signature = await wallet.signMessage(message);

  return {
    address: wallet.address,
    providerType: 'LOCAL_ESCROW_SIGNER',
    chainId,
    networkName: 'Sepolia Escrow Sandbox',
    nativeEthBalance: '0.0000',
    message,
    signature,
  };
}
