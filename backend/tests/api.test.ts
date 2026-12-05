import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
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
