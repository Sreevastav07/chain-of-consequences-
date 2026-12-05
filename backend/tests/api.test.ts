import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { Wallet } from 'ethers';
import { createProtocolApp } from '../src/server.ts';

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = createProtocolApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test('GET /api/health returns OK and defensive security headers', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(res.headers.get('x-powered-by'), null);

    const body = (await res.json()) as { ok: boolean; service: string };
    assert.equal(body.ok, true);
    assert.equal(body.service, 'trustchain-backend');
  });
});

test('POST /api/webhooks/github rejects unsigned requests with 401 and invalid headers with 400', async () => {
  await withServer(async (baseUrl) => {
    const missingHeaderRes = await fetch(`${baseUrl}/api/webhooks/github`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(missingHeaderRes.status, 400);

    const invalidSigRes = await fetch(`${baseUrl}/api/webhooks/github`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-GitHub-Event': 'release',
        'X-Hub-Signature-256': `sha256=${'f'.repeat(64)}`,
      },
      body: JSON.stringify({
        repository: { full_name: 'org/library-a' },
        release: { tag_name: 'v2.0.0-security' },
      }),
    });
    assert.equal(invalidSigRes.status, 401);
  });
});

test('Full HTTP flow: register repo, create rule, trigger webhook, execute PR, and restore snapshot', async () => {
  await withServer(async (baseUrl) => {
    const regRes = await fetch(`${baseUrl}/api/protocol/repositories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        canonicalId: 'github.com/org/downstream-d',
        displayName: 'Service D',
        role: 'DOWNSTREAM',
        upstreamRepoId: 'repo-lib-a',
      }),
    });
    assert.equal(regRes.status, 201);

    const createRes = await fetch(`${baseUrl}/api/protocol/commitments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceRepoId: 'repo-lib-a',
        targetRepoId: 'repo-proj-b',
        triggerEventName: 'CRITICAL_RELEASE',
        actionHook: 'RELEASE_BOUNTY',
        bountyAmountUsd: '300.00',
      }),
    });
    assert.equal(createRes.status, 201);

    const simRes = await fetch(`${baseUrl}/api/simulator/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'release',
        repoId: 'repo-lib-a',
        releaseTag: 'v2.1.0-patch',
      }),
    });
    assert.equal(simRes.status, 200);

    const execRes = await fetch(`${baseUrl}/api/protocol/commitments/1/execute-pr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prNumber: 88 }),
    });
    assert.equal(execRes.status, 200);
    const execBody = (await execRes.json()) as {
      snapshot: { totalEscrowReleasedUsd: string };
    };
    assert.equal(execBody.snapshot.totalEscrowReleasedUsd, '1500.00');

    const invalidRestore = await fetch(`${baseUrl}/api/protocol/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ broken: true }),
    });
    assert.equal(invalidRestore.status, 400);
  });
});

test('Escrow wallet HTTP endpoints verify EIP-191 signatures, deposit USD, and disconnect', async () => {
  await withServer(async (baseUrl) => {
    const wallet = Wallet.createRandom();
    const message = `TrustChain Escrow Wallet Verification\nAddress: ${wallet.address}`;
    const signature = await wallet.signMessage(message);

    const badRes = await fetch(`${baseUrl}/api/wallet/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: wallet.address,
        message,
        signature: `0x${'a'.repeat(130)}`,
        providerType: 'LOCAL_ESCROW_SIGNER',
      }),
    });
    assert.equal(badRes.status, 400);

    const connectRes = await fetch(`${baseUrl}/api/wallet/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address: wallet.address,
        message,
        signature,
        providerType: 'LOCAL_ESCROW_SIGNER',
        chainId: 11155111,
        networkName: 'Sepolia Escrow Sandbox',
        initialDepositUsd: '2500.00',
      }),
    });
    assert.equal(connectRes.status, 200);
    const connectBody = (await connectRes.json()) as {
      wallet: { connected: boolean; availableBalanceUsd: string };
    };
    assert.equal(connectBody.wallet.connected, true);
    assert.equal(connectBody.wallet.availableBalanceUsd, '2500.00');

    const depositRes = await fetch(`${baseUrl}/api/wallet/deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountUsd: '500.00' }),
    });
    assert.equal(depositRes.status, 200);
    const depositBody = (await depositRes.json()) as {
      wallet: { availableBalanceUsd: string };
    };
    assert.equal(depositBody.wallet.availableBalanceUsd, '3000.00');

    const disconnectRes = await fetch(`${baseUrl}/api/wallet/disconnect`, {
      method: 'POST',
    });
    assert.equal(disconnectRes.status, 200);
    const disconnectBody = (await disconnectRes.json()) as {
      snapshot: { escrowWallet: unknown };
    };
    assert.equal(disconnectBody.snapshot.escrowWallet, null);
  });
});
