import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogIn,
  LogOut,
  Play,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { EcosystemGraphView } from './components/EcosystemGraphView';
import { EscrowWalletModal } from './components/EscrowWalletModal';
import { useFirebaseAuth } from './firebase/FirebaseProvider';
import { loadWorkspaceSnapshot, syncWorkspaceSnapshot } from './firebase/firestoreSync';
import {
  cancelCommitment,
  connectEscrowWallet,
  createCommitment,
  depositEscrowWallet,
  disconnectEscrowWallet,
  executeCommitmentPr,
  fetchProtocolState,
  linkRepositories,
  registerRepository,
  resetProtocolDemo,
  restoreProtocolSnapshot,
  runProtocolPhase,
  simulateWebhook,
} from './lib/api';
import {
  shortenWalletAddress,
  signWithBrowserWallet,
  signWithLocalEscrowWallet,
} from './lib/escrowWallet';
import { formatUsd } from './lib/format';
import type {
  ActionHookType,
  ProtocolStateSnapshot,
  TriggerEventName,
  WebhookEventType,
} from './types/protocol';

const RuleBuilderView = lazy(() =>
  import('./components/RuleBuilderView').then((m) => ({ default: m.RuleBuilderView }))
);
const InspectorView = lazy(() =>
  import('./components/InspectorView').then((m) => ({ default: m.InspectorView }))
);
const SolidityContractsView = lazy(() =>
  import('./components/SolidityContractsView').then((m) => ({
    default: m.SolidityContractsView,
  }))
);

type WorkspaceView = 'graph' | 'builder' | 'inspector' | 'contracts';

export default function App() {
  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser, clearAuthError } =
    useFirebaseAuth();

  const [activeView, setActiveView] = useState<WorkspaceView>('graph');
  const [snapshot, setSnapshot] = useState<ProtocolStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyCommitmentId, setBusyCommitmentId] = useState<number | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const snapshotRef = useRef<ProtocolStateSnapshot | null>(null);
  snapshotRef.current = snapshot;

  const persistSnapshot = useCallback(
    async (
      next: ProtocolStateSnapshot,
      prev: ProtocolStateSnapshot | null,
      replaceAll = false
    ) => {
      if (!user || !user.emailVerified) return;
      await syncWorkspaceSnapshot(user.uid, next, prev, replaceAll);
    },
    [user]
  );

  const loadState = useCallback(async () => {
    try {
      const data = await fetchProtocolState();
      setSnapshot(data);
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to connect to the TrustChain server.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      hydratedUidRef.current = null;
      return;
    }
    if (!user.emailVerified || hydratedUidRef.current === user.uid) return;
    hydratedUidRef.current = user.uid;

    let cancelled = false;
    void (async () => {
      try {
        const saved = await loadWorkspaceSnapshot(user.uid);
        if (!saved || cancelled) return;
        const restored = await restoreProtocolSnapshot(saved);
        if (!cancelled) {
          setSnapshot(restored);
        }
      } catch (err) {
        if (!cancelled) {
          setBanner({
            kind: 'error',
            message:
              err instanceof Error ? err.message : 'Could not load saved workspace from Firestore.',
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (authError) {
      setBanner({ kind: 'error', message: authError });
    }
  }, [authError]);

  const handleRunPhase = useCallback(
    async (phase: number) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const next = await runProtocolPhase(phase);
        setSnapshot(next);
        await persistSnapshot(next, prev, true);
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Could not advance walkthrough step.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleResetDemo = useCallback(
    async (phase: 0 | 1 = 1) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const next = await resetProtocolDemo(phase);
        setSnapshot(next);
        await persistSnapshot(next, prev, true);
        setBanner({
          kind: 'info',
          message: 'Workspace reset to initial funded commitments ($1,500.00 and $600.00 in escrow).',
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to reset demo state.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleSimulateRelease = useCallback(
    async (repoId: string, releaseTag = 'v2.0.0-security') => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await simulateWebhook({
          eventType: 'release',
          repoId,
          releaseTag,
        });
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: `Critical release ${releaseTag} verified — matching downstream bounties are now open.`,
        });
      } catch (err) {
        const e = err as Error & { snapshot?: ProtocolStateSnapshot };
        if (e.snapshot) setSnapshot(e.snapshot);
        setBanner({ kind: 'error', message: e.message });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleDispatchWebhook = useCallback(
    async (input: {
      eventType: WebhookEventType;
      repoId: string;
      releaseTag?: string;
      prNumber?: number;
      tamperSignature?: boolean;
    }) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await simulateWebhook(input);
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({ kind: 'info', message: res.log.summary });
      } catch (err) {
        const e = err as Error & { snapshot?: ProtocolStateSnapshot };
        if (e.snapshot) {
          setSnapshot(e.snapshot);
          await persistSnapshot(e.snapshot, prev);
        }
        setBanner({ kind: 'error', message: e.message });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleApprovePr = useCallback(
    async (commitmentId: number) => {
      setBusy(true);
      setBusyCommitmentId(commitmentId);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await executeCommitmentPr(commitmentId, { prNumber: 142 });
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: `Pull request approved for Rule #${commitmentId}. Escrow released and downstream chain updated.`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'PR approval verification failed.',
        });
      } finally {
        setBusy(false);
        setBusyCommitmentId(null);
      }
    },
    [persistSnapshot]
  );

  const handleCreateCommitment = useCallback(
    async (input: {
      sourceRepoId: string;
      targetRepoId: string;
      triggerEventName: TriggerEventName;
      actionHook: ActionHookType;
      bountyAmountUsd: string;
      parentCommitmentId?: number;
      authorizedMaintainer?: string;
      signalMessage?: string;
    }) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const connectedCreator = prev?.escrowWallet?.connected
          ? prev.escrowWallet.address
          : undefined;
        const res = await createCommitment({
          ...input,
          creator: connectedCreator,
        });
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: connectedCreator
            ? `New rule created and $${input.bountyAmountUsd} locked from ${shortenWalletAddress(connectedCreator)}.`
            : 'New rule created and funds safely locked in EscrowVault.',
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to create rule.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleConnectBrowserWallet = useCallback(
    async (initialDepositUsd: string) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const challenge = await signWithBrowserWallet();
        const res = await connectEscrowWallet({
          ...challenge,
          initialDepositUsd,
        });
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setWalletModalOpen(false);
        setBanner({
          kind: 'info',
          message: `Verified & connected browser escrow wallet ${shortenWalletAddress(res.wallet.address)} (${formatUsd(res.wallet.availableBalanceUsd)} available).`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to connect browser wallet.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleConnectLocalSigner = useCallback(
    async (initialDepositUsd: string) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const challenge = await signWithLocalEscrowWallet();
        const res = await connectEscrowWallet({
          ...challenge,
          initialDepositUsd,
        });
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setWalletModalOpen(false);
        setBanner({
          kind: 'info',
          message: `Connected verified escrow wallet ${shortenWalletAddress(res.wallet.address)} with ${formatUsd(res.wallet.availableBalanceUsd)} ready.`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to connect escrow wallet.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleDepositFunds = useCallback(
    async (amountUsd: string) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await depositEscrowWallet(amountUsd);
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: `Deposited ${formatUsd(amountUsd)} into EscrowVault (available: ${formatUsd(res.wallet.availableBalanceUsd)}).`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to deposit USD funds.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleDisconnectWallet = useCallback(async () => {
    setBusy(true);
    setBanner(null);
    const prev = snapshotRef.current;
    try {
      const res = await disconnectEscrowWallet();
      setSnapshot(res.snapshot);
      await persistSnapshot(res.snapshot, prev);
      setWalletModalOpen(false);
      setBanner({
        kind: 'info',
        message: 'Escrow wallet disconnected.',
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to disconnect escrow wallet.',
      });
    } finally {
      setBusy(false);
    }
  }, [persistSnapshot]);

  const handleCancelCommitment = useCallback(
    async (commitmentId: number) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await cancelCommitment(commitmentId);
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: `Rule #${commitmentId} cancelled and locked USD refunded.`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to cancel rule.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleRegisterRepository = useCallback(
    async (input: {
      canonicalId: string;
      displayName: string;
      role: 'UPSTREAM' | 'DOWNSTREAM';
      upstreamRepoId?: string;
    }) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await registerRepository(input);
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({
          kind: 'info',
          message: `Added ${input.displayName} to the dependency graph.`,
        });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to add repository.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const handleLinkRepositories = useCallback(
    async (input: { sourceRepoId: string; targetRepoId: string }) => {
      setBusy(true);
      setBanner(null);
      const prev = snapshotRef.current;
      try {
        const res = await linkRepositories(input);
        setSnapshot(res.snapshot);
        await persistSnapshot(res.snapshot, prev);
        setBanner({ kind: 'info', message: 'Connected dependency link on the graph.' });
      } catch (err) {
        setBanner({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to link repositories.',
        });
      } finally {
        setBusy(false);
      }
    },
    [persistSnapshot]
  );

  const hasPendingRoot = snapshot?.commitments.some(
    (c) => c.status === 'PENDING' && c.parentCommitmentId === 0
  );
  const primaryUpstreamId = snapshot?.repositories[0]?.id ?? 'repo-lib-a';

  return (
    <div className="h-screen flex flex-col bg-white text-slate-900 overflow-hidden">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-emerald-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 px-6 border-b border-slate-200 bg-white flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('graph');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 rounded"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          TrustChain
        </a>

        <nav
          aria-label="Primary sections"
          role="tablist"
          className="flex items-center gap-6 text-sm font-medium overflow-x-auto"
        >
          {(
            [
              { id: 'graph', label: 'Ecosystem' },
              { id: 'builder', label: 'Rule Builder' },
              { id: 'inspector', label: 'Activity' },
              { id: 'contracts', label: 'Contracts' },
            ] as const
          ).map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  active
                    ? 'border-emerald-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!snapshot}
            onClick={() => setWalletModalOpen(true)}
            aria-label={
              snapshot?.escrowWallet?.connected
                ? `Manage connected escrow wallet ${snapshot.escrowWallet.address}`
                : 'Connect escrow wallet'
            }
            className={`py-2 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 transition-colors ${
              snapshot?.escrowWallet?.connected
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
            }`}
          >
            <Wallet
              className={`w-3.5 h-3.5 shrink-0 ${
                snapshot?.escrowWallet?.connected ? 'text-emerald-600' : 'text-slate-600'
              }`}
              aria-hidden="true"
            />
            {snapshot?.escrowWallet?.connected ? (
              <span className="font-mono tabular-nums">
                {shortenWalletAddress(snapshot.escrowWallet.address)} ·{' '}
                {formatUsd(snapshot.escrowWallet.availableBalanceUsd)}
              </span>
            ) : (
              <span>Connect Wallet</span>
            )}
          </button>

          {authReady && (
            user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                title={user.email ?? 'Signed in'}
                aria-label={`Sign out (${user.displayName || user.email || 'Account'})`}
                className="py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <span className="max-w-[110px] truncate">
                  {user.displayName || user.email}
                </span>
                <LogOut className="w-3.5 h-3.5 shrink-0 text-slate-600" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
              </button>
            )
          )}

          <button
            type="button"
            disabled={busy || !snapshot}
            onClick={() =>
              hasPendingRoot
                ? void handleSimulateRelease(primaryUpstreamId, 'v2.0.0-security')
                : void handleRunPhase(5)
            }
            className={`py-2 px-4 rounded-lg disabled:opacity-50 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
              hasPendingRoot
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {hasPendingRoot ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Simulate Release</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Replay Cascade</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Non-blocking Action/Error Notification */}
      {banner && (
        <div
          role={banner.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`px-6 py-2.5 border-b text-xs flex items-center justify-between gap-4 shrink-0 ${
            banner.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.kind === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setBanner(null);
              clearAuthError();
            }}
            className="p-0.5 hover:opacity-75 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 rounded"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Content Viewport */}
      {loading || !snapshot ? (
        <div
          role="status"
          aria-label="Loading TrustChain workspace"
          className="flex-1 flex items-center justify-center p-6 bg-white"
        >
          <div className="w-full max-w-md space-y-3">
            <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
            <div className="h-24 w-full bg-slate-50 border border-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : (
        <main id="main-workspace" tabIndex={-1} className="flex-1 min-h-0 flex flex-col outline-none">
          {activeView === 'graph' && (
            <EcosystemGraphView
              snapshot={snapshot}
              busy={busy}
              busyCommitmentId={busyCommitmentId}
              onRunPhase={handleRunPhase}
              onResetDemo={handleResetDemo}
              onSimulateRelease={handleSimulateRelease}
              onApprovePr={handleApprovePr}
              onCancelCommitment={handleCancelCommitment}
              onOpenRuleBuilder={() => setActiveView('builder')}
              onOpenActivity={() => setActiveView('inspector')}
              onOpenWalletModal={() => setWalletModalOpen(true)}
              onRegisterRepository={handleRegisterRepository}
            />
          )}

          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-white text-xs text-slate-600">
                Loading workspace module...
              </div>
            }
          >
            {activeView === 'builder' && (
              <RuleBuilderView
                snapshot={snapshot}
                busy={busy}
                onCreateCommitment={handleCreateCommitment}
                onLinkRepositories={handleLinkRepositories}
                onApprovePr={handleApprovePr}
                onCancelCommitment={handleCancelCommitment}
                onOpenWalletModal={() => setWalletModalOpen(true)}
              />
            )}

            {activeView === 'inspector' && (
              <InspectorView
                snapshot={snapshot}
                busy={busy}
                onDispatchWebhook={handleDispatchWebhook}
              />
            )}

            {activeView === 'contracts' && <SolidityContractsView />}
          </Suspense>
        </main>
      )}

      <EscrowWalletModal
        open={walletModalOpen}
        wallet={snapshot?.escrowWallet}
        commitments={snapshot?.commitments ?? []}
        busy={busy}
        onClose={() => setWalletModalOpen(false)}
        onConnectBrowserWallet={handleConnectBrowserWallet}
        onConnectLocalSigner={handleConnectLocalSigner}
        onDepositFunds={handleDepositFunds}
        onDisconnectWallet={handleDisconnectWallet}
      />
    </div>
  );
}
