import type { ActionHookType, CommitmentStatus, TriggerEventName } from '../types/protocol';

export const STATUS_FILTERS: Array<'ALL' | CommitmentStatus> = [
  'ALL',
  'PENDING',
  'TRIGGERED',
  'EXECUTED',
  'CANCELLED',
];

export const STATUS_LABELS: Record<'ALL' | CommitmentStatus, string> = {
  ALL: 'All Rules',
  PENDING: 'Waiting',
  TRIGGERED: 'Bounty Open',
  EXECUTED: 'Settled',
  CANCELLED: 'Cancelled',
};

export const TRIGGER_LABELS: Record<TriggerEventName, string> = {
  CRITICAL_RELEASE: 'Critical Release',
  SECURITY_ADVISORY: 'Security Advisory',
  COMMITMENT_SETTLED: 'Upstream Rule Settled',
};

export const ACTION_LABELS: Record<ActionHookType, string> = {
  RELEASE_BOUNTY: 'Pay Migration Bounty',
  PAUSE_STREAM: 'Pause Grant Stream',
  EMIT_SIGNAL: 'Emit Downstream Alert',
};
