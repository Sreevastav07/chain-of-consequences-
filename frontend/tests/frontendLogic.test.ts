import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyMessage } from 'ethers';
import {
  formatNetworkName,
  shortenWalletAddress,
  signWithLocalEscrowWallet,
} from '../src/lib/escrowWallet.ts';
import { formatUsd } from '../src/lib/format.ts';
import {
  ACTION_LABELS,
  STATUS_FILTERS,
  STATUS_LABELS,
  TRIGGER_LABELS,
} from '../src/lib/protocolLabels.ts';

test('formatUsd formats string and numeric values cleanly with commas and 2 decimals', () => {
  assert.equal(formatUsd('1500.00'), '$1,500.00');
  assert.equal(formatUsd(600), '$600.00');
  assert.equal(formatUsd('invalid'), '$0.00');
});

test('protocolLabels provides complete human-readable mappings for every enum state', () => {
  assert.deepEqual(STATUS_FILTERS, ['ALL', 'PENDING', 'TRIGGERED', 'EXECUTED', 'CANCELLED']);
  for (const status of STATUS_FILTERS) {
    assert.ok(STATUS_LABELS[status].length > 0);
  }
  assert.ok(TRIGGER_LABELS.CRITICAL_RELEASE.length > 0);
  assert.ok(TRIGGER_LABELS.SECURITY_ADVISORY.length > 0);
  assert.ok(TRIGGER_LABELS.COMMITMENT_SETTLED.length > 0);
  assert.ok(ACTION_LABELS.RELEASE_BOUNTY.length > 0);
  assert.ok(ACTION_LABELS.PAUSE_STREAM.length > 0);
  assert.ok(ACTION_LABELS.EMIT_SIGNAL.length > 0);
});

test('escrowWallet signs verifiable EIP-191 ownership challenges and formats addresses', async () => {
  const challenge = await signWithLocalEscrowWallet();
  assert.match(challenge.address, /^0x[a-fA-F0-9]{40}$/);
  assert.equal(verifyMessage(challenge.message, challenge.signature), challenge.address);
  assert.equal(
    shortenWalletAddress('0x1234567890abcdef1234567890abcdef12345678'),
    '0x1234...5678'
  );
  assert.equal(formatNetworkName(11155111), 'Sepolia Testnet');
});
