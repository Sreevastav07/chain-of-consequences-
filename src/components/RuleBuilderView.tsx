import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitPullRequest,
  Link2,
  Plus,
  Search,
  XCircle,
} from 'lucide-react';
import type {
  ActionHookType,
  CommitmentStatus,
  ProtocolStateSnapshot,
  TriggerEventName,
} from '../types/protocol';

interface RuleBuilderViewProps {
  snapshot: ProtocolStateSnapshot;
  busy: boolean;
  onCreateCommitment: (input: {
    sourceRepoId: string;
    targetRepoId: string;
    triggerEventName: TriggerEventName;
    actionHook: ActionHookType;
    bountyAmountEth: string;
    parentCommitmentId?: number;
    authorizedMaintainer?: string;
    signalMessage?: string;
  }) => Promise<void>;
  onLinkRepositories: (input: { sourceRepoId: string; targetRepoId: string }) => Promise<void>;
  onApprovePr: (commitmentId: number) => Promise<void>;
  onCancelCommitment: (commitmentId: number) => Promise<void>;
}

const STATUS_FILTERS: Array<'ALL' | CommitmentStatus> = [
  'ALL',
  'PENDING',
  'TRIGGERED',
  'EXECUTED',
  'CANCELLED',
];

export function RuleBuilderView({
  snapshot,
  busy,
  onCreateCommitment,
  onLinkRepositories,
  onApprovePr,
  onCancelCommitment,
}: RuleBuilderViewProps) {
  const defaultSource = snapshot.repositories[0]?.id ?? '';
  const defaultTarget = snapshot.repositories[1]?.id ?? snapshot.repositories[0]?.id ?? '';

  const [sourceRepoId, setSourceRepoId] = useState(defaultSource);
  const [targetRepoId, setTargetRepoId] = useState(defaultTarget);
  const [triggerEventName, setTriggerEventName] = useState<TriggerEventName>('CRITICAL_RELEASE');
  const [actionHook, setActionHook] = useState<ActionHookType>('RELEASE_BOUNTY');
  const [bountyAmountEth, setBountyAmountEth] = useState('0.25');
  const [parentCommitmentId, setParentCommitmentId] = useState<string>('0');
  const [authorizedMaintainer, setAuthorizedMaintainer] = useState('');
  const [signalMessage, setSignalMessage] = useState('');

  const [linkSourceId, setLinkSourceId] = useState(defaultSource);
  const [linkTargetId, setLinkTargetId] = useState(defaultTarget);

  const [statusFilter, setStatusFilter] = useState<'ALL' | CommitmentStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const sourceRepo = snapshot.repositories.find((r) => r.id === sourceRepoId);
  const targetRepo = snapshot.repositories.find((r) => r.id === targetRepoId);

  const filteredCommitments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.commitments.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      const src = snapshot.repositories.find((r) => r.id === c.sourceRepoId);
      const dst = snapshot.repositories.find((r) => r.id === c.targetRepoId);
      return (
        String(c.id).includes(q) ||
        c.triggerEventName.toLowerCase().includes(q) ||
        c.actionHook.toLowerCase().includes(q) ||
        (src?.displayName.toLowerCase().includes(q) ?? false) ||
        (dst?.displayName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [snapshot.commitments, snapshot.repositories, statusFilter, searchQuery]);

  const handleSubmitCommitment = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateCommitment({
      sourceRepoId,
      targetRepoId,
      triggerEventName,
      actionHook,
      bountyAmountEth: actionHook === 'RELEASE_BOUNTY' ? bountyAmountEth : bountyAmountEth || '0',
      parentCommitmentId: Number(parentCommitmentId) || 0,
      authorizedMaintainer: authorizedMaintainer.trim() || undefined,
      signalMessage: signalMessage.trim() || undefined,
    });
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onLinkRepositories({
      sourceRepoId: linkSourceId,
      targetRepoId: linkTargetId,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B1120] p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: WHEN / IF / THEN Builder + DAG Linker */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-xl bg-[#111827] border border-slate-800 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-100">
                WHEN / IF / THEN Commitment Builder
              </h2>
              <span className="text-xs font-mono text-slate-400">createCommitment()</span>
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">
              Lock testnet funds in EscrowVault and bind a deterministic cross-project reaction rule.
            </p>

            <form onSubmit={(e) => void handleSubmitCommitment(e)} className="mt-4 space-y-4 text-xs">
              {/* WHEN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    WHEN Upstream Node
                  </label>
                  <select
                    value={sourceRepoId}
                    onChange={(e) => setSourceRepoId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {snapshot.repositories.map((repo) => (
                      <option key={repo.id} value={repo.id}>
                        {repo.displayName} ({repo.canonicalId})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Downstream Target
                  </label>
                  <select
                    value={targetRepoId}
                    onChange={(e) => setTargetRepoId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {snapshot.repositories.map((repo) => (
                      <option key={repo.id} value={repo.id}>
                        {repo.displayName} ({repo.canonicalId})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* IF */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    IF Condition Event
                  </label>
                  <select
                    value={triggerEventName}
                    onChange={(e) => setTriggerEventName(e.target.value as TriggerEventName)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                  >
                    <option value="CRITICAL_RELEASE">CRITICAL_RELEASE</option>
                    <option value="SECURITY_ADVISORY">SECURITY_ADVISORY</option>
                    <option value="COMMITMENT_SETTLED">COMMITMENT_SETTLED</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Chain to Parent Commitment
                  </label>
                  <select
                    value={parentCommitmentId}
                    onChange={(e) => {
                      setParentCommitmentId(e.target.value);
                      if (e.target.value !== '0') {
                        setTriggerEventName('COMMITMENT_SETTLED');
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                  >
                    <option value="0">0 (Root Upstream Trigger)</option>
                    {snapshot.commitments.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        #{c.id} · {c.triggerEventName} ({c.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* THEN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    THEN Action Hook
                  </label>
                  <select
                    value={actionHook}
                    onChange={(e) => setActionHook(e.target.value as ActionHookType)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                  >
                    <option value="RELEASE_BOUNTY">RELEASE_BOUNTY</option>
                    <option value="PAUSE_STREAM">PAUSE_STREAM</option>
                    <option value="EMIT_SIGNAL">EMIT_SIGNAL</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Escrow Deposit (ETH)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={bountyAmountEth}
                    onChange={(e) => setBountyAmountEth(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {actionHook === 'EMIT_SIGNAL' && (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Signal Payload Note
                  </label>
                  <input
                    type="text"
                    value={signalMessage}
                    onChange={(e) => setSignalMessage(e.target.value)}
                    placeholder="DOWNSTREAM_MIGRATION_ALERT"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Authorized Maintainer Address (Optional)
                </label>
                <input
                  type="text"
                  value={authorizedMaintainer}
                  onChange={(e) => setAuthorizedMaintainer(e.target.value)}
                  placeholder={targetRepo?.authorizedMaintainer ?? '0x... (defaults to repo maintainer)'}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                />
              </div>

              {/* Deterministic Rule Preview */}
              <div className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 text-xs text-slate-300 leading-relaxed">
                WHEN <span className="text-sky-300 font-medium">{sourceRepo?.displayName}</span>{' '}
                emits <span className="font-mono text-amber-300">{triggerEventName}</span>
                {Number(parentCommitmentId) > 0
                  ? ` (after Commitment #${parentCommitmentId} settles)`
                  : ''}
                , THEN <span className="text-slate-100 font-medium">{targetRepo?.displayName}</span>{' '}
                executes <span className="font-mono text-emerald-300">{actionHook}</span>
                {actionHook === 'RELEASE_BOUNTY'
                  ? ` releasing ${bountyAmountEth || '0'} ETH upon maintainer PR approval.`
                  : '.'}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Lock Escrow & Create Commitment</span>
              </button>
            </form>
          </section>

          {/* Dependency DAG Edge Linker */}
          <section className="rounded-xl bg-[#111827] border border-slate-800 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100">Link DAG Dependency Edge</h2>
              <span className="text-xs font-mono text-slate-400">linkDependency()</span>
            </div>
            <form onSubmit={(e) => void handleLinkSubmit(e)} className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <select
                value={linkSourceId}
                onChange={(e) => setLinkSourceId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                {snapshot.repositories.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    From: {repo.displayName}
                  </option>
                ))}
              </select>
              <select
                value={linkTargetId}
                onChange={(e) => setLinkTargetId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
              >
                {snapshot.repositories.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    To: {repo.displayName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>Link Edge</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right Column: Active Commitments Ledger */}
        <div className="xl:col-span-7 rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
          <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">On-Chain Commitments Ledger</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Total Locked: {Number(snapshot.totalEscrowLockedEth).toFixed(2)} ETH · Released:{' '}
                {Number(snapshot.totalEscrowReleasedEth).toFixed(2)} ETH
              </p>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search rule or repo..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B1120] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Status Segmented Filter */}
          <div className="px-5 py-2.5 border-b border-slate-800/80 bg-[#0F172A] flex items-center gap-1 overflow-x-auto">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-slate-800 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {status === 'ALL' ? 'All Commitments' : status}
              </button>
            ))}
          </div>

          {filteredCommitments.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-300">No commitments match the current filter.</p>
              <p className="mt-1 text-xs text-slate-400">
                Create a WHEN / IF / THEN commitment on the left or switch filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-[#0F172A]/60">
                    <th className="py-2.5 px-4 font-medium">ID</th>
                    <th className="py-2.5 px-4 font-medium">Dependency Path</th>
                    <th className="py-2.5 px-4 font-medium">Trigger & Hook</th>
                    <th className="py-2.5 px-4 font-medium text-right">Escrow</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredCommitments.map((c) => {
                    const src = snapshot.repositories.find((r) => r.id === c.sourceRepoId);
                    const dst = snapshot.repositories.find((r) => r.id === c.targetRepoId);
                    return (
                      <tr key={c.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-200">
                          #{c.id}
                          {c.parentCommitmentId > 0 && (
                            <span className="block text-[11px] text-slate-400">
                              parent #{c.parentCommitmentId}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-200 font-medium">
                            {src?.displayName} → {dst?.displayName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            nonce {c.nonce}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <div className="text-slate-200">{c.triggerEventName}</div>
                          <div className="text-[11px] text-slate-400">{c.actionHook}</div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-100">
                          {Number(c.bountyAmountEth).toFixed(2)} ETH
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              c.status === 'TRIGGERED'
                                ? 'text-amber-400'
                                : c.status === 'EXECUTED'
                                  ? 'text-emerald-400'
                                  : c.status === 'CANCELLED'
                                    ? 'text-rose-400'
                                    : 'text-sky-300'
                            }`}
                          >
                            {c.status === 'PENDING' && <Clock className="w-3.5 h-3.5 shrink-0" />}
                            {c.status === 'TRIGGERED' && (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            {c.status === 'EXECUTED' && (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            )}
                            {c.status === 'CANCELLED' && (
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{c.status}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {c.status === 'TRIGGERED' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onApprovePr(c.id)}
                              className="py-1.5 px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <GitPullRequest className="w-3 h-3 shrink-0" />
                              <span>Merge PR</span>
                            </button>
                          )}
                          {c.status === 'PENDING' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onCancelCommitment(c.id)}
                              className="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium whitespace-nowrap cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                          {c.status === 'EXECUTED' && (
                            <span className="font-mono text-[11px] text-slate-400">
                              {c.prNumber ? `PR #${c.prNumber}` : 'Relayed'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
