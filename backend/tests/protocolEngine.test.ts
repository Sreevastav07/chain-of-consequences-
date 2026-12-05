import assert from 'node:assert/strict';
import test from 'node:test';
import { Wallet, verifyTypedData } from 'ethers';
import { ProtocolEngine } from '../src/protocolEngine.ts';

test('ProtocolEngine initializes default USD escrow totals and DAG nodes', () => {
  const engine = new ProtocolEngine();
  const snap = engine.getSnapshot();

  assert.equal(snap.currentPhase, 1);
  assert.equal(snap.repositories.length, 3);
  assert.equal(snap.edges.length, 2);
  assert.equal(snap.commitments.length, 2);
  assert.equal(snap.totalEscrowLockedUsd, '2100.00');
  assert.equal(snap.totalEscrowReleasedUsd, '0.00');
  assert.equal(snap.escrowWallet, null);
});

test('ProtocolEngine prevents self-links and dependency DAG cycles', () => {
  const engine = new ProtocolEngine();

  assert.throws(
    () => engine.linkRepositories('repo-lib-a', 'repo-lib-a'),
    /cannot depend on itself/i
  );

  // repo-lib-a -> repo-proj-b -> repo-proj-c already exists, so proj-c -> lib-a creates a cycle
  assert.throws(
    () => engine.linkRepositories('repo-proj-c', 'repo-lib-a'),
    /cycle/i
  );
});

test('ProtocolEngine verifies valid HMAC webhooks and rejects tampered signatures with 401', async () => {
  const engine = new ProtocolEngine();

  const forged = await engine.simulateSignedWebhook({
    eventType: 'release',
    repoId: 'repo-lib-a',
    releaseTag: 'v2.0.0-security',
    tamperSignature: true,
  });

  assert.equal(forged.ok, false);
  assert.equal(forged.status, 401);
  assert.equal(forged.log.hmacVerified, false);

  const valid = await engine.simulateSignedWebhook({
    eventType: 'release',
    repoId: 'repo-lib-a',
    releaseTag: 'v2.0.0-security',
    tamperSignature: false,
  });

  assert.equal(valid.ok, true);
  assert.equal(valid.status, 200);
  assert.equal(valid.log.hmacVerified, true);

  const snap = engine.getSnapshot();
  assert.equal(snap.commitments[0].status, 'TRIGGERED');
  assert.equal(snap.attestations.length, 1);
  assert.equal(snap.attestations[0].signatureValid, true);
});

test('ProtocolEngine executes PR settlement with valid EIP-712 signature and triggers chained cascade', async () => {
  const engine = new ProtocolEngine();
  await engine.simulateSignedWebhook({
    eventType: 'release',
    repoId: 'repo-lib-a',
    releaseTag: 'v2.0.0-security',
  });

  const execution = await engine.verifyAndExecute({
    commitmentId: 1,
    prNumber: 142,
  });

  assert.equal(execution.commitment.status, 'EXECUTED');
  assert.equal(execution.commitment.prNumber, 142);
  assert.deepEqual(execution.cascadedIds, [2]);

  const recovered = verifyTypedData(
    execution.attestation.domain,
    execution.attestation.types,
    execution.attestation.message,
    execution.attestation.signature
  );
  assert.equal(recovered.toLowerCase(), execution.attestation.expectedSigner.toLowerCase());

  const snap = engine.getSnapshot();
  assert.equal(snap.totalEscrowReleasedUsd, '1500.00');
  assert.equal(snap.totalEscrowLockedUsd, '600.00');
  assert.equal(snap.commitments[1].status, 'TRIGGERED');
});

test('ProtocolEngine refunds cancelled PENDING commitment and restores snapshots safely', () => {
  const engine = new ProtocolEngine();
  const created = engine.createCommitment({
    sourceRepoId: 'repo-lib-a',
    targetRepoId: 'repo-proj-c',
    triggerEventName: 'SECURITY_ADVISORY',
    actionHook: 'RELEASE_BOUNTY',
    bountyAmountUsd: '250.50',
  });

  assert.equal(engine.getSnapshot().totalEscrowLockedUsd, '2350.50');

  const cancelled = engine.cancelCommitment(created.id);
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(engine.getSnapshot().totalEscrowLockedUsd, '2100.00');

  const saved = engine.getSnapshot();
  engine.reset(0);
  assert.equal(engine.getSnapshot().commitments.length, 0);

  const restored = engine.restoreSnapshot(saved);
  assert.equal(restored.commitments.length, 3);
  assert.equal(restored.totalEscrowLockedUsd, '2100.00');
});

test('ProtocolEngine verifies EIP-191 escrow wallet signature, deducts on rule creation, and refunds on cancel', async () => {
  const engine = new ProtocolEngine();
  const signer = Wallet.createRandom();
  const otherWallet = Wallet.createRandom();

  const message = `TrustChain Escrow Wallet Verification\nAddress: ${signer.address}`;
  const validSig = await signer.signMessage(message);
  const forgedSig = await otherWallet.signMessage(message);

  assert.throws(
    () =>
      engine.connectEscrowWallet({
        address: signer.address,
        message,
        signature: forgedSig,
        providerType: 'LOCAL_ESCROW_SIGNER',
        initialDepositUsd: '1000.00',
      }),
    /verification failed/i
  );

  const connected = engine.connectEscrowWallet({
    address: signer.address,
    message,
    signature: validSig,
    providerType: 'LOCAL_ESCROW_SIGNER',
    chainId: 11155111,
    networkName: 'Sepolia Testnet',
    initialDepositUsd: '1000.00',
  });
  assert.equal(connected.connected, true);
  assert.equal(connected.availableBalanceUsd, '1000.00');

  const toppedUp = engine.depositEscrowFunds('500.00');
  assert.equal(toppedUp.availableBalanceUsd, '1500.00');

  assert.throws(
    () =>
      engine.createCommitment({
        sourceRepoId: 'repo-lib-a',
        targetRepoId: 'repo-proj-b',
        triggerEventName: 'CRITICAL_RELEASE',
        actionHook: 'RELEASE_BOUNTY',
        bountyAmountUsd: '2000.00',
      }),
    /insufficient connected escrow wallet balance/i
  );

  const created = engine.createCommitment({
    sourceRepoId: 'repo-lib-a',
    targetRepoId: 'repo-proj-b',
    triggerEventName: 'CRITICAL_RELEASE',
    actionHook: 'RELEASE_BOUNTY',
    bountyAmountUsd: '400.00',
  });
  assert.equal(created.creator.toLowerCase(), signer.address.toLowerCase());
  assert.equal(engine.getSnapshot().escrowWallet?.availableBalanceUsd, '1100.00');

  engine.cancelCommitment(created.id);
  assert.equal(engine.getSnapshot().escrowWallet?.availableBalanceUsd, '1500.00');
});
