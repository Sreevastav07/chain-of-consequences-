import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  ShieldCheck,
  Unplug,
  Wallet,
  X,
} from 'lucide-react';
import { formatUsd } from '../lib/format';
import { hasInjectedBrowserWallet } from '../lib/escrowWallet';
import type { Commitment, EscrowWalletState } from '../types/protocol';

interface EscrowWalletModalProps {
  open: boolean;
  wallet: EscrowWalletState | null | undefined;
  commitments: Commitment[];
  busy: boolean;
  onClose: () => void;
  onConnectBrowserWallet: (initialDepositUsd: string) => Promise<void>;
  onConnectLocalSigner: (initialDepositUsd: string) => Promise<void>;
  onDepositFunds: (amountUsd: string) => Promise<void>;
  onDisconnectWallet: () => Promise<void>;
}

const DEPOSIT_PRESETS = ['500.00', '1000.00', '2500.00'];

export function EscrowWalletModal({
  open,
  wallet,
  commitments,
  busy,
  onClose,
  onConnectBrowserWallet,
  onConnectLocalSigner,
  onDepositFunds,
  onDisconnectWallet,
}: EscrowWalletModalProps) {
  const [initialDepositUsd, setInitialDepositUsd] = useState('5000.00');
  const [depositAmountUsd, setDepositAmountUsd] = useState('1000.00');
  const [copied, setCopied] = useState(false);

  const hasBrowserProvider = hasInjectedBrowserWallet();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isConnected = Boolean(wallet?.connected);
  const walletLockedUsd = isConnected && wallet
    ? commitments
        .filter(
          (c) =>
            (c.status === 'PENDING' || c.status === 'TRIGGERED') &&
            c.creator.toLowerCase() === wallet.address.toLowerCase()
        )
        .reduce((sum, c) => sum + Number(c.bountyAmountUsd || 0), 0)
    : 0;

  const handleCopyAddress = () => {
    if (!wallet?.address) return;
    void navigator.clipboard.writeText(wallet.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onDepositFunds(depositAmountUsd);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="escrow-wallet-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                isConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="escrow-wallet-modal-title" className="text-sm font-semibold text-slate-900">
                {isConnected ? 'Connected Escrow Wallet' : 'Connect Escrow Wallet'}
              </h2>
              <p className="text-xs text-slate-600">
                {isConnected
                  ? 'Verified EVM signer funding TrustChain USD escrow rules'
                  : 'Verify wallet ownership via EIP-191 signature to fund and manage escrow'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close escrow wallet dialog"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {isConnected && wallet ? (
          <div className="p-5 space-y-5 text-xs">
            {/* Verified Wallet Card */}
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Signature Verified</span>
                </span>
                <span className="text-[11px] font-medium text-slate-600">
                  {wallet.networkName} (Chain {wallet.chainId})
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-emerald-200/80">
                <span className="font-mono text-slate-900 truncate">{wallet.address}</span>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  aria-label="Copy connected wallet address"
                  className="text-emerald-700 hover:text-emerald-800 font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <div className="text-slate-500">Available Escrow Balance</div>
                  <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-emerald-700">
                    {formatUsd(wallet.availableBalanceUsd)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200">
                  <div className="text-slate-500">Locked by Your Wallet</div>
                  <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-amber-700">
                    {formatUsd(walletLockedUsd)}
                  </div>
                </div>
              </div>
            </div>

            {/* Deposit USD Form */}
            <form onSubmit={(e) => void handleDepositSubmit(e)} className="space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="wallet-deposit-usd" className="font-semibold text-slate-800">
                  Deposit USD into EscrowVault
                </label>
                <div className="flex items-center gap-1.5">
                  {DEPOSIT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDepositAmountUsd(preset)}
                      className={`px-2 py-1 rounded border font-mono text-[11px] cursor-pointer transition-colors ${
                        depositAmountUsd === preset
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      +${Number(preset).toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono"
                  >
                    $
                  </span>
                  <input
                    id="wallet-deposit-usd"
                    type="number"
                    min="1"
                    max="1000000"
                    step="10"
                    required
                    value={depositAmountUsd}
                    onChange={(e) => setDepositAmountUsd(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Deposit USD</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                New rules created in Rule Builder automatically lock USD from this wallet balance and
                refund back to it if cancelled before triggering.
              </p>
            </form>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                Mode:{' '}
                <strong className="text-slate-700">
                  {wallet.providerType === 'BROWSER_EIP1193'
                    ? 'Browser Wallet (EIP-1193)'
                    : 'Built-in EOA Signer'}
                </strong>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onDisconnectWallet()}
                className="py-1.5 px-3 rounded-lg bg-red-50 hover:bg-red-100 disabled:opacity-50 border border-red-200 text-red-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Disconnect Wallet</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4 text-xs">
            <div>
              <label htmlFor="wallet-initial-deposit" className="block text-slate-700 font-medium mb-1">
                Initial Escrow Vault Funding (USD)
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono"
                >
                  $
                </span>
                <input
                  id="wallet-initial-deposit"
                  type="number"
                  min="0"
                  max="1000000"
                  step="100"
                  value={initialDepositUsd}
                  onChange={(e) => setInitialDepositUsd(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Option 1: Injected Browser Wallet */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>Browser Web3 Wallet (MetaMask / EIP-1193)</span>
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    hasBrowserProvider ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {hasBrowserProvider ? 'Detected' : 'Not detected'}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Prompts your browser wallet to sign a gasless EIP-191 ownership message verified by
                TrustChain’s backend.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConnectBrowserWallet(initialDepositUsd)}
                className={`w-full py-2 px-4 rounded-lg font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  hasBrowserProvider
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800'
                }`}
              >
                {hasBrowserProvider ? 'Connect & Sign with Browser Wallet' : 'Try Browser Wallet'}
              </button>
            </div>

            {/* Option 2: Built-in Cryptographic Signer */}
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Built-in Escrow Signer (EVM Sandbox)</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Instant</span>
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Generates a real ECDSA secp256k1 EVM wallet in browser memory, signs an EIP-191
                challenge, and connects directly to EscrowVault.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConnectLocalSigner(initialDepositUsd)}
                className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold transition-colors cursor-pointer"
              >
                Generate & Connect Escrow Wallet
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
