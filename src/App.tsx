import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { EcosystemGraphView } from './components/EcosystemGraphView';
import { InspectorView } from './components/InspectorView';
import { KidsGuideView } from './components/KidsGuideView';
import { RuleBuilderView } from './components/RuleBuilderView';
import { SolidityContractsView } from './components/SolidityContractsView';
import {
  cancelCommitment,
  createCommitment,
  executeCommitmentPr,
  fetchProtocolState,
  linkRepositories,
  registerRepository,
  resetProtocolDemo,
  runProtocolPhase,
  simulateWebhook,
} from './lib/api';
import type {
  ActionHookType,
  ProtocolStateSnapshot,
  TriggerEventName,
  WebhookEventType,
} from './types/protocol';

type WorkspaceView = 'graph' | 'builder' | 'inspector' | 'contracts' | 'guide';

export default function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('graph');
  const [snapshot, setSnapshot] = useState<ProtocolStateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyCommitmentId, setBusyCommitmentId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);

  const loadState = useCallback(async () => {
    try {
      const data = await fetchProtocolState();
      setSnapshot(data);
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to connect to protocol server.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleRunPhase = async (phase: number) => {
    setBusy(true);
    setBanner(null);
    try {
      const next = await runProtocolPhase(phase);
      setSnapshot(next);
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Phase transition failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async (phase: 0 | 1 = 1) => {
    setBusy(true);
    setBanner(null);
    try {
      const next = await resetProtocolDemo(phase);
      setSnapshot(next);
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to reset demo state.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateRelease = async (repoId: string, releaseTag = 'v2.0.0-security') => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await simulateWebhook({
        eventType: 'release',
        repoId,
        releaseTag,
      });
      setSnapshot(res.snapshot);
      setBanner({ kind: 'info', message: res.log.summary });
    } catch (err) {
      const e = err as Error & { snapshot?: ProtocolStateSnapshot };
      if (e.snapshot) setSnapshot(e.snapshot);
      setBanner({ kind: 'error', message: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchWebhook = async (input: {
    eventType: WebhookEventType;
    repoId: string;
    releaseTag?: string;
    prNumber?: number;
    tamperSignature?: boolean;
  }) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await simulateWebhook(input);
      setSnapshot(res.snapshot);
      setBanner({ kind: 'info', message: res.log.summary });
    } catch (err) {
      const e = err as Error & { snapshot?: ProtocolStateSnapshot };
      if (e.snapshot) setSnapshot(e.snapshot);
      setBanner({ kind: 'error', message: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleApprovePr = async (commitmentId: number) => {
    setBusy(true);
    setBusyCommitmentId(commitmentId);
    setBanner(null);
    try {
      const res = await executeCommitmentPr(commitmentId, { prNumber: 142 });
      setSnapshot(res.snapshot);
      setBanner({
        kind: 'info',
        message: `Verified maintainer EIP-712 PR approval for Commitment #${commitmentId} and updated downstream chain.`,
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
  };

  const handleCreateCommitment = async (input: {
    sourceRepoId: string;
    targetRepoId: string;
    triggerEventName: TriggerEventName;
    actionHook: ActionHookType;
    bountyAmountEth: string;
    parentCommitmentId?: number;
    authorizedMaintainer?: string;
    signalMessage?: string;
  }) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await createCommitment(input);
      setSnapshot(res.snapshot);
      setBanner({
        kind: 'info',
        message: 'Commitment created and funds locked in EscrowVault.',
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to create commitment.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCancelCommitment = async (commitmentId: number) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await cancelCommitment(commitmentId);
      setSnapshot(res.snapshot);
      setBanner({
        kind: 'info',
        message: `Commitment #${commitmentId} cancelled and escrow refunded.`,
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to cancel commitment.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterRepository = async (input: {
    canonicalId: string;
    displayName: string;
    role: 'UPSTREAM' | 'DOWNSTREAM';
    upstreamRepoId?: string;
  }) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await registerRepository(input);
      setSnapshot(res.snapshot);
      setBanner({
        kind: 'info',
        message: `Registered ${input.displayName} in DependencyRegistry.`,
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to register repository.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLinkRepositories = async (input: { sourceRepoId: string; targetRepoId: string }) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await linkRepositories(input);
      setSnapshot(res.snapshot);
      setBanner({ kind: 'info', message: 'Linked dependency edge in DAG.' });
    } catch (err) {
      setBanner({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to link repositories.',
      });
    } finally {
      setBusy(false);
    }
  };

  const primaryUpstreamId = snapshot?.repositories[0]?.id ?? 'repo-lib-a';

  return (
    <div className="h-screen flex flex-col bg-[#0B1120] text-slate-100 overflow-hidden">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 px-6 border-b border-slate-800/90 bg-[#0F172A] flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('graph');
          }}
          className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Chain of Consequences
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
          {(
            [
              { id: 'graph', label: 'Ecosystem Graph' },
              { id: 'builder', label: 'Rule Builder' },
              { id: 'inspector', label: 'Inspector' },
              { id: 'contracts', label: 'Solidity' },
              { id: 'guide', label: "Kid's Guide" },
            ] as const
          ).map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-sky-400 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            disabled={busy || !snapshot}
            onClick={() => void handleSimulateRelease(primaryUpstreamId, 'v2.0.0-security')}
            className="py-2 px-4 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Simulate Critical Release</span>
          </button>
        </div>
      </header>

      {/* Non-blocking Action/Error Notification */}
      {banner && (
        <div
          className={`px-6 py-2.5 border-b text-xs flex items-center justify-between gap-4 shrink-0 ${
            banner.kind === 'error'
              ? 'bg-rose-950/60 border-rose-800/70 text-rose-200'
              : 'bg-sky-950/50 border-sky-800/70 text-sky-200'
          }`}
        >
          <span>{banner.message}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-0.5 hover:opacity-80 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Viewport */}
      {loading || !snapshot ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md space-y-3">
            <div className="h-4 w-48 bg-slate-800 rounded animate-pulse" />
            <div className="h-24 w-full bg-slate-900 border border-slate-800 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : (
        <main className="flex-1 min-h-0 flex flex-col">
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
              onRegisterRepository={handleRegisterRepository}
            />
          )}

          {activeView === 'builder' && (
            <RuleBuilderView
              snapshot={snapshot}
              busy={busy}
              onCreateCommitment={handleCreateCommitment}
              onLinkRepositories={handleLinkRepositories}
              onApprovePr={handleApprovePr}
              onCancelCommitment={handleCancelCommitment}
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

          {activeView === 'guide' && <KidsGuideView />}
        </main>
      )}
    </div>
  );
}
