import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { AlertTriangle, CheckCircle2, Clock, GitBranch, PauseCircle, ShieldAlert } from 'lucide-react';
import type { Commitment, RepositoryNode } from '../types/protocol';

export interface RepositoryFlowNodeData extends Record<string, unknown> {
  repo: RepositoryNode;
  incomingCommitments: Commitment[];
  outgoingCommitments: Commitment[];
  isSelected: boolean;
  onApprovePr: (commitmentId: number) => void;
  onTriggerRelease: (repoId: string) => void;
  busyCommitmentId: number | null;
}

export type RepositoryFlowNodeType = Node<RepositoryFlowNodeData, 'repository'>;

export function RepositoryFlowNode({ data }: NodeProps<RepositoryFlowNodeType>) {
  const {
    repo,
    incomingCommitments,
    outgoingCommitments,
    isSelected,
    onApprovePr,
    onTriggerRelease,
    busyCommitmentId,
  } = data;

  const hasTriggeredIncoming = incomingCommitments.some((c) => c.status === 'TRIGGERED');
  const hasExecutedIncoming =
    !hasTriggeredIncoming && incomingCommitments.some((c) => c.status === 'EXECUTED');
  const hasPendingOutgoing = outgoingCommitments.some((c) => c.status === 'PENDING');
  const hasTriggeredOutgoing = outgoingCommitments.some((c) => c.status === 'TRIGGERED');

  let borderClass = 'border-slate-800';
  let statusSummary = 'Nominal';
  let statusTextColor = 'text-slate-400';

  if (hasTriggeredIncoming) {
    borderClass = 'border-amber-500/80 shadow-[0_0_24px_rgba(245,158,11,0.16)]';
    statusSummary = 'Bounty Live';
    statusTextColor = 'text-amber-400';
  } else if (hasExecutedIncoming) {
    borderClass = 'border-emerald-500/70 shadow-[0_0_24px_rgba(16,185,129,0.14)]';
    statusSummary = 'Consequence Executed';
    statusTextColor = 'text-emerald-400';
  } else if (repo.role === 'UPSTREAM' && hasTriggeredOutgoing) {
    borderClass = 'border-rose-500/70 shadow-[0_0_24px_rgba(244,63,94,0.14)]';
    statusSummary = 'Critical Release Fired';
    statusTextColor = 'text-rose-400';
  } else if (isSelected) {
    borderClass = 'border-sky-400/80';
  }

  const triggeredCommitment = incomingCommitments.find((c) => c.status === 'TRIGGERED');

  return (
    <div
      className={`w-[296px] rounded-xl bg-[#111827] border ${borderClass} transition-all duration-150 text-left`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-slate-400 !border-2 !border-[#0B1120]"
      />

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>{repo.role === 'UPSTREAM' ? 'Upstream Library' : 'Downstream Project'}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${statusTextColor}`}>{statusSummary}</span>
            </div>
            <h3 className="mt-1 text-base font-semibold text-slate-100 truncate">
              {repo.displayName}
            </h3>
          </div>

          {hasTriggeredIncoming ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : hasExecutedIncoming ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : repo.streamStatus === 'PAUSED' ? (
            <PauseCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <GitBranch className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          )}
        </div>

        <p className="mt-1 text-xs font-mono text-slate-400 truncate">{repo.canonicalId}</p>

        <div className="mt-3 pt-3 border-t border-slate-800/90 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Repo Hash</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {repo.repoHash.slice(0, 10)}...{repo.repoHash.slice(-6)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Latest Release</span>
            <span className="font-mono text-slate-200">{repo.lastReleaseTag ?? 'v1.0.0'}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Grant Stream</span>
            <span
              className={`font-mono tabular-nums ${
                repo.streamStatus === 'PAUSED' ? 'text-rose-400' : 'text-slate-200'
              }`}
            >
              {repo.streamStatus === 'PAUSED' ? 'Paused' : `${repo.monthlyGrantEth} ETH/mo`}
            </span>
          </div>
        </div>

        {incomingCommitments.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-800/90 space-y-2">
            {incomingCommitments.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  {c.status === 'PENDING' && <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  {c.status === 'TRIGGERED' && (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  {c.status === 'EXECUTED' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  <span className="font-mono text-slate-300 truncate">
                    #{c.id} · {c.actionHook}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-slate-200 shrink-0">
                  {c.bountyAmountEth} ETH
                </span>
              </div>
            ))}
          </div>
        )}

        {triggeredCommitment && (
          <button
            type="button"
            disabled={busyCommitmentId === triggeredCommitment.id}
            onClick={(e) => {
              e.stopPropagation();
              onApprovePr(triggeredCommitment.id);
            }}
            className="mt-3 w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-medium text-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            {busyCommitmentId === triggeredCommitment.id
              ? 'Verifying PR Signature...'
              : `Approve & Merge PR (#${triggeredCommitment.id})`}
          </button>
        )}

        {repo.role === 'UPSTREAM' && hasPendingOutgoing && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTriggerRelease(repo.id);
            }}
            className="mt-3 w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Fire Critical Release</span>
          </button>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-slate-400 !border-2 !border-[#0B1120]"
      />
    </div>
  );
}
