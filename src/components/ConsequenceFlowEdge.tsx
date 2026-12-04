import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import type { CommitmentStatus } from '../types/protocol';

export interface ConsequenceEdgeData extends Record<string, unknown> {
  label: string;
  dominantStatus?: CommitmentStatus;
  bountySummary?: string;
}

export type ConsequenceFlowEdgeType = Edge<ConsequenceEdgeData, 'consequence'>;

export function ConsequenceFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<ConsequenceFlowEdgeType>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const status = data?.dominantStatus;

  let stroke = '#475569';
  let strokeWidth = 1.75;
  let glowFilter = 'none';
  let textColor = 'text-slate-400';
  let borderColor = 'border-slate-800';
  let animated = false;

  if (status === 'TRIGGERED') {
    stroke = '#F59E0B';
    strokeWidth = 2.5;
    glowFilter = 'drop-shadow(0 0 8px rgba(245, 158, 11, 0.55))';
    textColor = 'text-amber-300';
    borderColor = 'border-amber-500/40';
    animated = true;
  } else if (status === 'EXECUTED') {
    stroke = '#10B981';
    strokeWidth = 2.5;
    glowFilter = 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.5))';
    textColor = 'text-emerald-300';
    borderColor = 'border-emerald-500/40';
  } else if (status === 'PENDING') {
    stroke = '#38BDF8';
    strokeWidth = 2;
    glowFilter = 'drop-shadow(0 0 6px rgba(56, 189, 248, 0.25))';
    textColor = 'text-sky-300';
    borderColor = 'border-sky-500/30';
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        className={animated ? 'edge-flow-active' : undefined}
        style={{
          stroke,
          strokeWidth,
          filter: glowFilter,
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          className={`px-2.5 py-1 rounded bg-[#0F172A]/95 border ${borderColor} text-[11px] font-mono tabular-nums ${textColor} whitespace-nowrap`}
        >
          {data?.bountySummary ? `${data.bountySummary} · ${status}` : data?.label ?? 'Depends on'}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
