import { useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  type NodeMouseHandler,
} from '@xyflow/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  GitPullRequest,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  Commitment,
  ProtocolStateSnapshot,
  RepositoryNode,
} from '../types/protocol';
import { ConsequenceFlowEdge, type ConsequenceFlowEdgeType } from './ConsequenceFlowEdge';
import { RepositoryFlowNode, type RepositoryFlowNodeType } from './RepositoryFlowNode';

interface EcosystemGraphViewProps {
  snapshot: ProtocolStateSnapshot;
  busy: boolean;
  busyCommitmentId: number | null;
  onRunPhase: (phase: number) => Promise<void>;
  onResetDemo: (phase?: 0 | 1) => Promise<void>;
  onSimulateRelease: (repoId: string, releaseTag?: string) => Promise<void>;
  onApprovePr: (commitmentId: number) => Promise<void>;
  onCancelCommitment: (commitmentId: number) => Promise<void>;
  onOpenRuleBuilder: () => void;
  onRegisterRepository: (input: {
    canonicalId: string;
    displayName: string;
    role: 'UPSTREAM' | 'DOWNSTREAM';
    upstreamRepoId?: string;
  }) => Promise<void>;
}

const PHASE_STEPS = [
  {
    phase: 1,
    title: '01. Commitment Setup',
    summary: 'Project B locks 0.50 ETH watching Library A; Project C chains 0.20 ETH on Project B.',
  },
  {
    phase: 2,
    title: '02. Upstream Event Detection',
    summary: 'Library A emits v2.0.0-security webhook; Event Adapter verifies HMAC & signs EIP-712.',
  },
  {
    phase: 3,
    title: '03. Bounty Activation',
    summary: 'CommitmentEngine runs ECDSA.recover and flips Project B to TRIGGERED.',
  },
  {
    phase: 4,
    title: '04. Migration & PR Approval',
    summary: 'Contributor submits fix PR; maintainer approval generates EIP-712 PR attestation.',
  },
  {
    phase: 5,
    title: '05. Settlement & Domino Cascade',
    summary: 'EscrowVault pays 0.50 ETH; Relayer invokes reactToUpstreamConsequence() on Project C.',
  },
];

const nodeTypes = { repository: RepositoryFlowNode };
const edgeTypes = { consequence: ConsequenceFlowEdge };

export function EcosystemGraphView({
  snapshot,
  busy,
  busyCommitmentId,
  onRunPhase,
  onResetDemo,
  onSimulateRelease,
  onApprovePr,
  onCancelCommitment,
  onOpenRuleBuilder,
  onRegisterRepository,
}: EcosystemGraphViewProps) {
  const [selectedRepoId, setSelectedRepoId] = useState<string>('repo-proj-b');
  const [showAddRepoModal, setShowAddRepoModal] = useState(false);
  const [newCanonical, setNewCanonical] = useState('github.com/org/analytics-sdk');
  const [newDisplayName, setNewDisplayName] = useState('Analytics SDK');
  const [newRole, setNewRole] = useState<'UPSTREAM' | 'DOWNSTREAM'>('DOWNSTREAM');
  const [newUpstreamId, setNewUpstreamId] = useState<string>('repo-proj-c');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const selectedRepo: RepositoryNode | undefined =
    snapshot.repositories.find((r) => r.id === selectedRepoId) ?? snapshot.repositories[0];

  const flowNodes: RepositoryFlowNodeType[] = useMemo(() => {
    return snapshot.repositories.map((repo) => ({
      id: repo.id,
      type: 'repository',
      position: repo.position,
      data: {
        repo,
        incomingCommitments: snapshot.commitments.filter((c) => c.targetRepoId === repo.id),
        outgoingCommitments: snapshot.commitments.filter((c) => c.sourceRepoId === repo.id),
        isSelected: selectedRepo?.id === repo.id,
        onApprovePr,
        onTriggerRelease: (repoId: string) => void onSimulateRelease(repoId, 'v2.0.0-security'),
        busyCommitmentId,
      },
    }));
  }, [snapshot, selectedRepo?.id, onApprovePr, onSimulateRelease, busyCommitmentId]);

  const flowEdges: ConsequenceFlowEdgeType[] = useMemo(() => {
    return snapshot.edges.map((edge) => {
      const linkedCommitments = snapshot.commitments.filter(
        (c) => c.sourceRepoId === edge.sourceRepoId && c.targetRepoId === edge.targetRepoId
      );

      let dominantStatus = linkedCommitments[0]?.status;
      if (linkedCommitments.some((c) => c.status === 'TRIGGERED')) {
        dominantStatus = 'TRIGGERED';
      } else if (linkedCommitments.some((c) => c.status === 'EXECUTED')) {
        dominantStatus = 'EXECUTED';
      } else if (linkedCommitments.some((c) => c.status === 'PENDING')) {
        dominantStatus = 'PENDING';
      }

      const primary =
        linkedCommitments.find((c) => c.status === dominantStatus) ?? linkedCommitments[0];

      return {
        id: edge.id,
        source: edge.sourceRepoId,
        target: edge.targetRepoId,
        type: 'consequence',
        data: {
          label: edge.label,
          dominantStatus,
          bountySummary: primary
            ? `${primary.triggerEventName} · ${primary.bountyAmountEth} ETH`
            : undefined,
        },
      };
    });
  }, [snapshot.edges, snapshot.commitments]);

  const handleNodeClick: NodeMouseHandler<RepositoryFlowNodeType> = (_event, node) => {
    setSelectedRepoId(node.id);
  };

  const handleCopy = (value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedHash(value);
    setTimeout(() => setCopiedHash(null), 1500);
  };

  const selectedCommitments: Commitment[] = useMemo(() => {
    if (!selectedRepo) return [];
    return snapshot.commitments.filter(
      (c) => c.targetRepoId === selectedRepo.id || c.sourceRepoId === selectedRepo.id
    );
  }, [snapshot.commitments, selectedRepo]);

  const handleCreateRepoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRegisterRepository({
      canonicalId: newCanonical,
      displayName: newDisplayName,
      role: newRole,
      upstreamRepoId: newUpstreamId || undefined,
    });
    setShowAddRepoModal(false);
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
      {/* Left Rail: 5-Phase Execution Stepper & Hackathon Simulator Controls */}
      <aside className="w-full lg:w-[296px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#0F172A] flex flex-col overflow-y-auto">
        <div className="p-4 border-b border-slate-800/90">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Protocol Execution</h2>
            <span className="text-xs font-mono tabular-nums text-sky-400">
              Phase {snapshot.currentPhase} / 5
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            Step through the reference narrative or fire live HMAC-signed webhooks directly.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRunPhase(5)}
              className="py-2 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>Run Cascade</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onResetDemo(1)}
              className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-200 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Stepper List */}
        <div className="p-3 divide-y divide-slate-800/70">
          {PHASE_STEPS.map((step) => {
            const isComplete = snapshot.currentPhase >= step.phase;
            const isCurrent = snapshot.currentPhase === step.phase;
            return (
              <button
                key={step.phase}
                type="button"
                disabled={busy}
                onClick={() => void onRunPhase(step.phase)}
                className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                  isCurrent ? 'bg-slate-800/70' : 'hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isCurrent
                        ? 'text-sky-400'
                        : isComplete
                          ? 'text-emerald-400'
                          : 'text-slate-300'
                    }`}
                  >
                    {step.title}
                  </span>
                  {isComplete ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{step.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Vault Totals & Deployed Simulator Contracts */}
        <div className="mt-auto p-4 border-t border-slate-800/90 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-slate-400">Escrow Locked</div>
              <div className="mt-0.5 text-base font-mono font-semibold tabular-nums text-slate-100">
                {Number(snapshot.totalEscrowLockedEth).toFixed(2)} ETH
              </div>
            </div>
            <div>
              <div className="text-slate-400">Bounties Paid</div>
              <div className="mt-0.5 text-base font-mono font-semibold tabular-nums text-emerald-400">
                {Number(snapshot.totalEscrowReleasedEth).toFixed(2)} ETH
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">CommitmentEngine</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {snapshot.contracts.commitmentEngine.slice(0, 8)}...
                {snapshot.contracts.commitmentEngine.slice(-4)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Trusted Oracle</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {snapshot.contracts.trustedOracle.slice(0, 8)}...
                {snapshot.contracts.trustedOracle.slice(-4)}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Center: Interactive Dependency Graph (React Flow) */}
      <div className="flex-1 min-w-0 relative flex flex-col bg-[#0B1120] min-h-[460px]">
        {/* Graph Workspace Toolbar */}
        <div className="px-4 py-2.5 border-b border-slate-800/90 bg-[#0F172A]/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="font-medium text-slate-200">Ecosystem Dependency DAG</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshot.repositories.length} Repositories</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshot.commitments.length} Commitments</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddRepoModal(true)}
              className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Repository</span>
            </button>
            <button
              type="button"
              onClick={onOpenRuleBuilder}
              className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              New Commitment
            </button>
          </div>
        </div>

        <div className="flex-1 relative">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodeClick={handleNodeClick}
            fitView
            fitViewOptions={{ padding: 0.24 }}
            minZoom={0.45}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color="rgba(148, 163, 184, 0.16)"
            />
            <Controls showInteractive={false} />
          </ReactFlow>

          {/* Compact Legend Bar */}
          <div className="absolute bottom-4 left-14 hidden sm:flex items-center gap-4 px-3 py-1.5 rounded-lg bg-[#111827]/95 border border-slate-800 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-sky-400 inline-block" />
              <span>Pending Rule</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-400 inline-block" />
              <span>Triggered Bounty</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
              <span>Executed Settlement</span>
            </span>
          </div>
        </div>
      </div>

      {/* Right Contextual Drawer: Selected Node & Active Commitments */}
      <aside className="w-full lg:w-[348px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#0F172A] flex flex-col overflow-y-auto">
        {selectedRepo ? (
          <div className="p-4 space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span>{selectedRepo.role === 'UPSTREAM' ? 'Upstream Node' : 'Downstream Node'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{selectedRepo.lastReleaseTag ?? 'v1.0.0'}</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold text-slate-100">
                {selectedRepo.displayName}
              </h2>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {selectedRepo.description}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-800/90 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Canonical ID</span>
                  <span className="font-mono text-slate-200 truncate max-w-[190px]">
                    {selectedRepo.canonicalId}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">keccak256 Hash</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedRepo.repoHash)}
                    className="font-mono text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {selectedRepo.repoHash.slice(0, 10)}...{selectedRepo.repoHash.slice(-6)}
                    </span>
                    <Copy className="w-3 h-3 shrink-0" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Maintainer</span>
                  <span className="font-mono text-slate-300">
                    {selectedRepo.authorizedMaintainer.slice(0, 8)}...
                    {selectedRepo.authorizedMaintainer.slice(-6)}
                  </span>
                </div>
                {copiedHash === selectedRepo.repoHash && (
                  <div className="text-[11px] text-emerald-400 text-right">
                    Copied bytes32 hash to clipboard
                  </div>
                )}
              </div>
            </div>

            {/* Simulator Actions for Selected Node */}
            <div className="pt-4 border-t border-slate-800/90">
              <h3 className="text-xs font-semibold text-slate-300">Node Event Simulator</h3>
              <div className="mt-2.5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onSimulateRelease(selectedRepo.id, 'v2.0.0-security')}
                  className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-100 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Emit Critical Release Webhook</span>
                </button>
              </div>
            </div>

            {/* Linked Commitments */}
            <div className="pt-4 border-t border-slate-800/90">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-300">Linked Commitments</h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {selectedCommitments.length}
                </span>
              </div>

              {selectedCommitments.length === 0 ? (
                <div className="mt-3 py-6 text-center border border-dashed border-slate-800 rounded-lg">
                  <p className="text-xs text-slate-400">No commitments bound to this node yet.</p>
                  <button
                    type="button"
                    onClick={onOpenRuleBuilder}
                    className="mt-2 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Create WHEN / IF / THEN Rule
                  </button>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-800/80">
                  {selectedCommitments.map((c) => {
                    const src = snapshot.repositories.find((r) => r.id === c.sourceRepoId);
                    const dst = snapshot.repositories.find((r) => r.id === c.targetRepoId);
                    return (
                      <div key={c.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-200">
                            Rule #{c.id}
                          </span>
                          <span
                            className={`flex items-center gap-1 font-mono font-medium ${
                              c.status === 'TRIGGERED'
                                ? 'text-amber-400'
                                : c.status === 'EXECUTED'
                                  ? 'text-emerald-400'
                                  : c.status === 'CANCELLED'
                                    ? 'text-rose-400'
                                    : 'text-sky-300'
                            }`}
                          >
                            {c.status === 'PENDING' && <Clock className="w-3 h-3" />}
                            {c.status === 'TRIGGERED' && <AlertTriangle className="w-3 h-3" />}
                            {c.status === 'EXECUTED' && <CheckCircle2 className="w-3 h-3" />}
                            <span>{c.status}</span>
                          </span>
                        </div>

                        <div className="text-xs text-slate-400 leading-relaxed">
                          WHEN <span className="text-slate-200">{src?.displayName}</span> emits{' '}
                          <span className="font-mono text-slate-200">{c.triggerEventName}</span>,{' '}
                          <span className="text-slate-200">{dst?.displayName}</span> executes{' '}
                          <span className="font-mono text-slate-200">{c.actionHook}</span> (
                          <span className="font-mono tabular-nums text-slate-100">
                            {c.bountyAmountEth} ETH
                          </span>
                          ).
                        </div>

                        {c.parentCommitmentId > 0 && (
                          <div className="text-[11px] font-mono text-slate-400">
                            Chained to Parent Commitment #{c.parentCommitmentId}
                          </div>
                        )}

                        {c.status === 'TRIGGERED' && (
                          <button
                            type="button"
                            disabled={busy || busyCommitmentId === c.id}
                            onClick={() => void onApprovePr(c.id)}
                            className="w-full py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <GitPullRequest className="w-3.5 h-3.5 shrink-0" />
                            <span>Approve & Merge Migration PR</span>
                          </button>
                        )}

                        {c.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onCancelCommitment(c.id)}
                            className="text-[11px] text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            Cancel rule & refund {c.bountyAmountEth} ETH
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </aside>

      {/* Add Custom Repository Modal */}
      {showAddRepoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#111827] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-100">Register Repository Node</h3>
              <button
                type="button"
                onClick={() => setShowAddRepoModal(false)}
                className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateRepoSubmit(e)} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Canonical GitHub Path
                </label>
                <input
                  type="text"
                  required
                  value={newCanonical}
                  onChange={(e) => setNewCanonical(e.target.value)}
                  placeholder="github.com/org/analytics-sdk"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="Analytics SDK"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'UPSTREAM' | 'DOWNSTREAM')}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    <option value="DOWNSTREAM">Downstream Project</option>
                    <option value="UPSTREAM">Upstream Library</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Depends On</label>
                  <select
                    value={newUpstreamId}
                    onChange={(e) => setNewUpstreamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    <option value="">None (Standalone)</option>
                    {snapshot.repositories.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddRepoModal(false)}
                  className="py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="py-2 px-4 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-medium cursor-pointer"
                >
                  Register Node
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
