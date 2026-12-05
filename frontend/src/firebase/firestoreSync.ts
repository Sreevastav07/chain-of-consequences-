import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db } from './config';
import { OperationType, handleFirestoreError } from './errors';
import type {
  AttestationRecord,
  Commitment,
  DependencyEdge,
  EscrowWalletState,
  ProtocolEventLog,
  ProtocolStateSnapshot,
  RepositoryNode,
  WebhookLog,
} from '../types/protocol';

const MAX_READ_DOCS = 50;
const MAX_SYNC_LOGS = 25;
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const ZERO_BYTES32 = '0x' + '0'.repeat(64);

function clampString(value: unknown, maxLength: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLength);
}

function sanitizeId(value: unknown, fallback: string): string {
  const raw = clampString(value, 128, fallback).replace(/[^a-zA-Z0-9_-]/g, '-');
  return raw.length > 0 ? raw : fallback;
}

function sanitizeEthAddress(value: unknown): string {
  if (typeof value === 'string' && /^0x[a-fA-F0-9]{40}$/.test(value)) {
    return value;
  }
  return ZERO_ADDRESS;
}

function sanitizeBytes32(value: unknown): string {
  if (typeof value === 'string' && /^0x[a-fA-F0-9]{64}$/.test(value)) {
    return value;
  }
  return ZERO_BYTES32;
}

function sanitizeUsdString(value: unknown): string {
  if (typeof value === 'string' && /^[0-9]+\.[0-9]{2}$/.test(value)) {
    return value.slice(0, 20);
  }
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed.toFixed(2).slice(0, 20);
  }
  return '0.00';
}

function sanitizeInt(value: unknown, min = 0, fallback = 0): number {
  const num = Number(value);
  if (Number.isInteger(num) && num >= min) return num;
  return fallback;
}

export function buildSanitizedRepositoryDoc(uid: string, repo: RepositoryNode) {
  const id = sanitizeId(repo.id, 'repo-node');
  return {
    ownerId: sanitizeId(uid, uid),
    id,
    canonicalId: clampString(repo.canonicalId, 160, 'github.com/org/project').padEnd(3, 'x'),
    repoHash: sanitizeBytes32(repo.repoHash),
    displayName: clampString(repo.displayName, 80, 'Project') || 'Project',
    role: repo.role === 'UPSTREAM' ? 'UPSTREAM' : 'DOWNSTREAM',
    description: clampString(repo.description, 400, ''),
    authorizedMaintainer: sanitizeEthAddress(repo.authorizedMaintainer),
    streamStatus: repo.streamStatus === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
    monthlyGrantUsd: sanitizeUsdString(repo.monthlyGrantUsd),
    posX: Number.isFinite(repo.position?.x) ? repo.position.x : 0,
    posY: Number.isFinite(repo.position?.y) ? repo.position.y : 0,
    lastReleaseTag: clampString(repo.lastReleaseTag ?? '', 64, ''),
  };
}

export function buildSanitizedCommitmentDoc(uid: string, c: Commitment) {
  return {
    ownerId: sanitizeId(uid, uid),
    commitmentId: sanitizeInt(c.id, 1, 1),
    sourceRepoId: sanitizeId(c.sourceRepoId, 'repo-lib-a'),
    targetRepoId: sanitizeId(c.targetRepoId, 'repo-proj-b'),
    sourceNodeHash: sanitizeBytes32(c.sourceNodeHash),
    targetRepoHash: sanitizeBytes32(c.targetRepoHash),
    triggerEventName: c.triggerEventName,
    triggerEventType: sanitizeBytes32(c.triggerEventType),
    actionHook: c.actionHook,
    creator: sanitizeEthAddress(c.creator),
    authorizedMaintainer: sanitizeEthAddress(c.authorizedMaintainer),
    bountyAmountUsd: sanitizeUsdString(c.bountyAmountUsd),
    bountyAmountCents:
      typeof c.bountyAmountCents === 'string' && /^[0-9]+$/.test(c.bountyAmountCents)
        ? c.bountyAmountCents.slice(0, 20)
        : '0',
    parentCommitmentId: sanitizeInt(c.parentCommitmentId, 0, 0),
    status: c.status,
    nonce: sanitizeInt(c.nonce, 0, 0),
    createdAtIso: clampString(c.createdAt, 40, new Date().toISOString()),
    triggeredAtIso: clampString(c.triggeredAt ?? '', 40, ''),
    executedAtIso: clampString(c.executedAt ?? '', 40, ''),
    triggerTag: clampString(c.triggerTag ?? '', 64, ''),
    prNumber: sanitizeInt(c.prNumber, 0, 0),
    contributorAddress: clampString(c.contributorAddress ?? '', 42, ''),
    signalMessage: clampString(c.signalMessage ?? '', 120, ''),
  };
}

async function commitBatchedOps(
  ops: Array<(batch: WriteBatch) => void>,
  pathContext: string
): Promise<void> {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const apply of slice) {
      apply(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pathContext);
    }
  }
}

export async function loadWorkspaceSnapshot(uid: string): Promise<ProtocolStateSnapshot | null> {
  const workspacePath = `workspaces/${uid}`;
  let workspaceData: Record<string, unknown> | undefined;

  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', uid));
    if (!wsSnap.exists()) {
      return null;
    }
    workspaceData = wsSnap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  const readSubcollection = async (subName: string) => {
    const subPath = `${workspacePath}/${subName}`;
    try {
      const q = query(
        collection(db, 'workspaces', uid, subName),
        where('ownerId', '==', uid),
        limit(MAX_READ_DOCS)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, subPath);
    }
  };

  const readWalletDoc = async (): Promise<EscrowWalletState | null> => {
    const walletPath = `${workspacePath}/wallet/primary`;
    try {
      const walletSnap = await getDoc(doc(db, 'workspaces', uid, 'wallet', 'primary'));
      if (!walletSnap.exists()) return null;
      const w = walletSnap.data();
      const address = sanitizeEthAddress(w.address);
      if (!w.connected || address === ZERO_ADDRESS) return null;
      const availableBalanceUsd = sanitizeUsdString(w.availableBalanceUsd);
      const availableBalanceCents =
        typeof w.availableBalanceCents === 'string' && /^[0-9]+$/.test(w.availableBalanceCents)
          ? w.availableBalanceCents.slice(0, 20)
          : '0';
      return {
        connected: true,
        address,
        providerType:
          w.providerType === 'BROWSER_EIP1193' ? 'BROWSER_EIP1193' : 'LOCAL_ESCROW_SIGNER',
        chainId: sanitizeInt(w.chainId, 1, contractsFallbackChainId(workspaceData)),
        networkName: clampString(w.networkName, 48, 'Sepolia Testnet') || 'Sepolia Testnet',
        availableBalanceUsd,
        availableBalanceCents,
        verifiedSignature: clampString(w.verifiedSignature, 160, ''),
        verifiedAt: clampString(w.verifiedAtIso, 40, new Date().toISOString()),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, walletPath);
    }
  };

  function contractsFallbackChainId(ws: Record<string, unknown> | undefined): number {
    return sanitizeInt(ws?.chainId, 1, 11155111);
  }

  const [repoDocs, edgeDocs, commitmentDocs, eventDocs, webhookDocs, attestationDocs, escrowWallet] =
    await Promise.all([
      readSubcollection('repositories'),
      readSubcollection('edges'),
      readSubcollection('commitments'),
      readSubcollection('eventLogs'),
      readSubcollection('webhookLogs'),
      readSubcollection('attestations'),
      readWalletDoc(),
    ]);

  const contracts = {
    dependencyRegistry: sanitizeEthAddress(workspaceData?.dependencyRegistry),
    commitmentEngine: sanitizeEthAddress(workspaceData?.commitmentEngine),
    escrowVault: sanitizeEthAddress(workspaceData?.escrowVault),
    trustedOracle: sanitizeEthAddress(workspaceData?.trustedOracle),
    relayerWorker: sanitizeEthAddress(workspaceData?.relayerWorker),
    chainId: sanitizeInt(workspaceData?.chainId, 1, 11155111),
  };

  const repositories: RepositoryNode[] = repoDocs.map((d) => ({
    id: String(d.id),
    canonicalId: String(d.canonicalId),
    repoHash: String(d.repoHash),
    displayName: String(d.displayName),
    role: d.role === 'UPSTREAM' ? 'UPSTREAM' : 'DOWNSTREAM',
    description: String(d.description ?? ''),
    authorizedMaintainer: String(d.authorizedMaintainer),
    streamStatus: d.streamStatus === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
    monthlyGrantUsd: String(d.monthlyGrantUsd ?? '0.00'),
    position: {
      x: Number(d.posX ?? 60),
      y: Number(d.posY ?? 160),
    },
    lastReleaseTag: d.lastReleaseTag ? String(d.lastReleaseTag) : undefined,
  }));

  const edges: DependencyEdge[] = edgeDocs.map((d) => ({
    id: String(d.id),
    sourceRepoId: String(d.sourceRepoId),
    targetRepoId: String(d.targetRepoId),
    label: String(d.label ?? 'Depends on'),
  }));

  const commitments: Commitment[] = commitmentDocs
    .map((d) => ({
      id: Number(d.commitmentId),
      sourceRepoId: String(d.sourceRepoId),
      targetRepoId: String(d.targetRepoId),
      sourceNodeHash: String(d.sourceNodeHash),
      targetRepoHash: String(d.targetRepoHash),
      triggerEventName: d.triggerEventName as Commitment['triggerEventName'],
      triggerEventType: String(d.triggerEventType),
      actionHook: d.actionHook as Commitment['actionHook'],
      creator: String(d.creator),
      authorizedMaintainer: String(d.authorizedMaintainer),
      bountyAmountUsd: String(d.bountyAmountUsd),
      bountyAmountCents: String(d.bountyAmountCents),
      parentCommitmentId: Number(d.parentCommitmentId ?? 0),
      status: d.status as Commitment['status'],
      nonce: Number(d.nonce ?? 0),
      createdAt: String(d.createdAtIso),
      triggeredAt: d.triggeredAtIso ? String(d.triggeredAtIso) : undefined,
      executedAt: d.executedAtIso ? String(d.executedAtIso) : undefined,
      triggerTag: d.triggerTag ? String(d.triggerTag) : undefined,
      prNumber: Number(d.prNumber) > 0 ? Number(d.prNumber) : undefined,
      contributorAddress: d.contributorAddress ? String(d.contributorAddress) : undefined,
      signalMessage: d.signalMessage ? String(d.signalMessage) : undefined,
    }))
    .sort((a, b) => a.id - b.id);

  const eventLogs: ProtocolEventLog[] = eventDocs
    .map((d) => ({
      id: String(d.id),
      eventName: d.eventName as ProtocolEventLog['eventName'],
      contractName: d.contractName as ProtocolEventLog['contractName'],
      commitmentId: Number(d.commitmentId) > 0 ? Number(d.commitmentId) : undefined,
      txHash: String(d.txHash),
      blockNumber: Number(d.blockNumber),
      details: String(d.details ?? ''),
      args: {},
      timestamp: String(d.timestampIso),
    }))
    .sort((a, b) => b.blockNumber - a.blockNumber);

  const webhookLogs: WebhookLog[] = webhookDocs
    .map((d) => ({
      id: String(d.id),
      eventType: d.eventType as WebhookLog['eventType'],
      deliveryId: String(d.deliveryId),
      targetRepoCanonical: String(d.targetRepoCanonical),
      signatureHeader: String(d.signatureHeader),
      hmacVerified: Boolean(d.hmacVerified),
      httpStatus: Number(d.httpStatus),
      summary: String(d.summary),
      payload: {
        repository: { full_name: String(d.targetRepoCanonical).replace(/^github\.com\//, '') },
        event: String(d.eventType),
      },
      errorMessage: d.errorMessage ? String(d.errorMessage) : undefined,
      timestamp: String(d.timestampIso),
    }))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const attestations: AttestationRecord[] = attestationDocs
    .map((d) => {
      const kind = d.kind as AttestationRecord['kind'];
      return {
        id: String(d.id),
        kind,
        commitmentId: Number(d.commitmentId),
        domain: {
          name: 'ChainOfConsequences' as const,
          version: '1' as const,
          chainId: contracts.chainId,
          verifyingContract: contracts.commitmentEngine,
        },
        types: {},
        message: (d.message as Record<string, string | number>) ?? {},
        structHash: String(d.structHash),
        digest: String(d.digest),
        signature: String(d.signature),
        expectedSigner: String(d.expectedSigner),
        recoveredSigner: String(d.recoveredSigner),
        signatureValid: Boolean(d.signatureValid),
        timestamp: String(d.timestampIso),
      };
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    currentPhase: sanitizeInt(workspaceData?.currentPhase, 0, 1),
    contracts,
    totalEscrowLockedUsd: sanitizeUsdString(workspaceData?.totalEscrowLockedUsd),
    totalEscrowReleasedUsd: sanitizeUsdString(workspaceData?.totalEscrowReleasedUsd),
    escrowWallet,
    repositories,
    edges,
    commitments,
    attestations,
    webhookLogs,
    eventLogs,
  };
}

export async function syncWorkspaceSnapshot(
  uid: string,
  next: ProtocolStateSnapshot,
  prev?: ProtocolStateSnapshot | null,
  replaceAll = false
): Promise<void> {
  const workspacePath = `workspaces/${uid}`;
  const wsRef = doc(db, 'workspaces', uid);

  let workspaceExists = false;
  try {
    const existingWs = await getDoc(wsRef);
    workspaceExists = existingWs.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  const ops: Array<(batch: WriteBatch) => void> = [];
  const wsFields = {
    name: 'TrustChain Primary Workspace',
    currentPhase: Math.min(5, Math.max(0, sanitizeInt(next.currentPhase, 0, 1))),
    totalEscrowLockedUsd: sanitizeUsdString(next.totalEscrowLockedUsd),
    totalEscrowReleasedUsd: sanitizeUsdString(next.totalEscrowReleasedUsd),
    chainId: sanitizeInt(next.contracts.chainId, 1, 11155111),
    dependencyRegistry: sanitizeEthAddress(next.contracts.dependencyRegistry),
    commitmentEngine: sanitizeEthAddress(next.contracts.commitmentEngine),
    escrowVault: sanitizeEthAddress(next.contracts.escrowVault),
    trustedOracle: sanitizeEthAddress(next.contracts.trustedOracle),
    relayerWorker: sanitizeEthAddress(next.contracts.relayerWorker),
    updatedAt: serverTimestamp(),
  };

  if (!workspaceExists) {
    ops.push((batch) =>
      batch.set(wsRef, {
        ownerId: sanitizeId(uid, uid),
        ...wsFields,
        createdAt: serverTimestamp(),
      })
    );
  } else {
    ops.push((batch) => batch.update(wsRef, wsFields));
  }

  const shouldRecreate = replaceAll || !workspaceExists;

  if (shouldRecreate && workspaceExists && prev) {
    for (const r of prev.repositories) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'repositories', sanitizeId(r.id, r.id))));
    }
    for (const e of prev.edges) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'edges', sanitizeId(e.id, e.id))));
    }
    for (const c of prev.commitments) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'commitments', `c-${c.id}`)));
    }
    for (const evt of prev.eventLogs.slice(0, MAX_SYNC_LOGS)) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'eventLogs', sanitizeId(evt.id, evt.id))));
    }
    for (const wh of prev.webhookLogs.slice(0, MAX_SYNC_LOGS)) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'webhookLogs', sanitizeId(wh.id, wh.id))));
    }
    for (const att of prev.attestations.slice(0, MAX_SYNC_LOGS)) {
      ops.push((b) => b.delete(doc(db, 'workspaces', uid, 'attestations', sanitizeId(att.id, att.id))));
    }
  }

  const prevRepoMap = new Map(prev?.repositories.map((r) => [r.id, r]) ?? []);
  for (const repo of next.repositories) {
    const repoDoc = buildSanitizedRepositoryDoc(uid, repo);
    const repoRef = doc(db, 'workspaces', uid, 'repositories', repoDoc.id);
    const oldRepo = prevRepoMap.get(repo.id);
    if (shouldRecreate || !oldRepo) {
      ops.push((b) => b.set(repoRef, { ...repoDoc, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    } else if (
      oldRepo.streamStatus !== repo.streamStatus ||
      oldRepo.lastReleaseTag !== repo.lastReleaseTag ||
      oldRepo.displayName !== repo.displayName
    ) {
      ops.push((b) =>
        b.update(repoRef, {
          streamStatus: repoDoc.streamStatus,
          lastReleaseTag: repoDoc.lastReleaseTag,
          posX: repoDoc.posX,
          posY: repoDoc.posY,
          displayName: repoDoc.displayName,
          description: repoDoc.description,
          monthlyGrantUsd: repoDoc.monthlyGrantUsd,
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  const prevEdgeIds = new Set(prev?.edges.map((e) => e.id) ?? []);
  for (const edge of next.edges) {
    const id = sanitizeId(edge.id, 'edge');
    if (shouldRecreate || !prevEdgeIds.has(edge.id)) {
      const edgeRef = doc(db, 'workspaces', uid, 'edges', id);
      ops.push((b) =>
        b.set(edgeRef, {
          ownerId: sanitizeId(uid, uid),
          id,
          sourceRepoId: sanitizeId(edge.sourceRepoId, 'repo-lib-a'),
          targetRepoId: sanitizeId(edge.targetRepoId, 'repo-proj-b'),
          label: clampString(edge.label, 80, 'Depends on'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  const prevCommitments = new Map(prev?.commitments.map((c) => [c.id, c]) ?? []);
  for (const c of next.commitments) {
    const cDoc = buildSanitizedCommitmentDoc(uid, c);
    const cRef = doc(db, 'workspaces', uid, 'commitments', `c-${c.id}`);
    const oldC = prevCommitments.get(c.id);
    if (shouldRecreate || !oldC) {
      ops.push((b) => b.set(cRef, { ...cDoc, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    } else if (oldC.status !== c.status) {
      if (oldC.status === 'PENDING' && c.status === 'TRIGGERED') {
        ops.push((b) =>
          b.update(cRef, {
            status: 'TRIGGERED',
            nonce: cDoc.nonce,
            triggeredAtIso: cDoc.triggeredAtIso,
            triggerTag: cDoc.triggerTag,
            updatedAt: serverTimestamp(),
          })
        );
      } else if (oldC.status === 'PENDING' && c.status === 'CANCELLED') {
        ops.push((b) =>
          b.update(cRef, {
            status: 'CANCELLED',
            updatedAt: serverTimestamp(),
          })
        );
      } else if (
        oldC.status === 'PENDING' &&
        c.status === 'EXECUTED' &&
        (c.actionHook === 'PAUSE_STREAM' || c.actionHook === 'EMIT_SIGNAL')
      ) {
        ops.push((b) =>
          b.update(cRef, {
            status: 'EXECUTED',
            executedAtIso: cDoc.executedAtIso,
            triggerTag: cDoc.triggerTag,
            updatedAt: serverTimestamp(),
          })
        );
      } else if (oldC.status === 'TRIGGERED' && c.status === 'EXECUTED') {
        ops.push((b) =>
          b.update(cRef, {
            status: 'EXECUTED',
            nonce: cDoc.nonce,
            executedAtIso: cDoc.executedAtIso,
            prNumber: cDoc.prNumber,
            contributorAddress: cDoc.contributorAddress,
            signalMessage: cDoc.signalMessage,
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
  }

  const prevEventIds = new Set(prev?.eventLogs.map((e) => e.id) ?? []);
  for (const evt of next.eventLogs.slice(0, MAX_SYNC_LOGS)) {
    if (shouldRecreate || !prevEventIds.has(evt.id)) {
      const id = sanitizeId(evt.id, 'evt');
      ops.push((b) =>
        b.set(doc(db, 'workspaces', uid, 'eventLogs', id), {
          ownerId: sanitizeId(uid, uid),
          id,
          eventName: clampString(evt.eventName, 48, 'Event'),
          contractName: clampString(evt.contractName, 48, 'CommitmentEngine'),
          commitmentId: sanitizeInt(evt.commitmentId, 0, 0),
          txHash: sanitizeBytes32(evt.txHash),
          blockNumber: sanitizeInt(evt.blockNumber, 1, 1),
          details: clampString(evt.details, 400, ''),
          timestampIso: clampString(evt.timestamp, 40, new Date().toISOString()),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  const prevWebhookIds = new Set(prev?.webhookLogs.map((w) => w.id) ?? []);
  for (const wh of next.webhookLogs.slice(0, MAX_SYNC_LOGS)) {
    if (shouldRecreate || !prevWebhookIds.has(wh.id)) {
      const id = sanitizeId(wh.id, 'wh');
      ops.push((b) =>
        b.set(doc(db, 'workspaces', uid, 'webhookLogs', id), {
          ownerId: sanitizeId(uid, uid),
          id,
          eventType: wh.eventType,
          deliveryId: clampString(wh.deliveryId, 128, 'delivery'),
          targetRepoCanonical: clampString(wh.targetRepoCanonical, 160, 'github.com/org/repo'),
          signatureHeader: clampString(wh.signatureHeader, 128, '(missing)'),
          hmacVerified: Boolean(wh.hmacVerified),
          httpStatus: sanitizeInt(wh.httpStatus, 100, 200),
          summary: clampString(wh.summary, 400, ''),
          errorMessage: clampString(wh.errorMessage ?? '', 200, ''),
          timestampIso: clampString(wh.timestamp, 40, new Date().toISOString()),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  const prevAttIds = new Set(prev?.attestations.map((a) => a.id) ?? []);
  for (const att of next.attestations.slice(0, MAX_SYNC_LOGS)) {
    if (shouldRecreate || !prevAttIds.has(att.id)) {
      const id = sanitizeId(att.id, 'att');
      const boundedMessage: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(att.message ?? {}).slice(0, 8)) {
        boundedMessage[k.slice(0, 32)] = typeof v === 'number' ? v : clampString(String(v), 128, '');
      }
      ops.push((b) =>
        b.set(doc(db, 'workspaces', uid, 'attestations', id), {
          ownerId: sanitizeId(uid, uid),
          id,
          kind: att.kind,
          commitmentId: sanitizeInt(att.commitmentId, 1, 1),
          structHash: sanitizeBytes32(att.structHash),
          digest: sanitizeBytes32(att.digest),
          signature: clampString(att.signature, 160, '0x0000000000'),
          expectedSigner: sanitizeEthAddress(att.expectedSigner),
          recoveredSigner: sanitizeEthAddress(att.recoveredSigner),
          signatureValid: Boolean(att.signatureValid),
          message: boundedMessage,
          timestampIso: clampString(att.timestamp, 40, new Date().toISOString()),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  }

  const walletRef = doc(db, 'workspaces', uid, 'wallet', 'primary');
  if (next.escrowWallet?.connected) {
    const w = next.escrowWallet;
    const prevW = prev?.escrowWallet;
    const walletChanged =
      shouldRecreate ||
      !prevW ||
      !prevW.connected ||
      prevW.address !== w.address ||
      prevW.availableBalanceCents !== w.availableBalanceCents ||
      prevW.chainId !== w.chainId ||
      prevW.verifiedSignature !== w.verifiedSignature;

    if (walletChanged) {
      let walletExists = false;
      if (workspaceExists) {
        try {
          const existingWalletSnap = await getDoc(walletRef);
          walletExists = existingWalletSnap.exists();
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `${workspacePath}/wallet/primary`);
        }
      }
      const walletFields = {
        connected: true,
        address: sanitizeEthAddress(w.address),
        providerType:
          w.providerType === 'BROWSER_EIP1193' ? 'BROWSER_EIP1193' : 'LOCAL_ESCROW_SIGNER',
        chainId: sanitizeInt(w.chainId, 1, 11155111),
        networkName: clampString(w.networkName, 48, 'Sepolia Testnet') || 'Sepolia Testnet',
        availableBalanceUsd: sanitizeUsdString(w.availableBalanceUsd),
        availableBalanceCents:
          typeof w.availableBalanceCents === 'string' && /^[0-9]+$/.test(w.availableBalanceCents)
            ? w.availableBalanceCents.slice(0, 20)
            : '0',
        verifiedSignature: clampString(w.verifiedSignature, 160, ''),
        verifiedAtIso: clampString(w.verifiedAt, 40, new Date().toISOString()),
        updatedAt: serverTimestamp(),
      };
      if (!walletExists) {
        ops.push((b) =>
          b.set(walletRef, {
            ownerId: sanitizeId(uid, uid),
            ...walletFields,
            createdAt: serverTimestamp(),
          })
        );
      } else {
        ops.push((b) => b.update(walletRef, walletFields));
      }
    }
  } else if (prev?.escrowWallet?.connected) {
    ops.push((b) => b.delete(walletRef));
  }

  await commitBatchedOps(ops, workspacePath);
}
