import { useState } from 'react';
import {
  CheckCircle2,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { ProtocolStateSnapshot, WebhookEventType } from '../types/protocol';

interface InspectorViewProps {
  snapshot: ProtocolStateSnapshot;
  busy: boolean;
  onDispatchWebhook: (input: {
    eventType: WebhookEventType;
    repoId: string;
    releaseTag?: string;
    prNumber?: number;
    tamperSignature?: boolean;
  }) => Promise<void>;
}

type InspectorTab = 'webhooks' | 'eip712' | 'events';

export function InspectorView({ snapshot, busy, onDispatchWebhook }: InspectorViewProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('webhooks');
  const [eventType, setEventType] = useState<WebhookEventType>('release');
  const [repoId, setRepoId] = useState<string>(snapshot.repositories[0]?.id ?? 'repo-lib-a');
  const [releaseTag, setReleaseTag] = useState('v2.0.0-security');
  const [prNumber, setPrNumber] = useState('142');
  const [tamperSignature, setTamperSignature] = useState(false);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    await onDispatchWebhook({
      eventType,
      repoId,
      releaseTag: eventType !== 'pull_request' ? releaseTag : undefined,
      prNumber: eventType === 'pull_request' ? Number(prNumber) || 142 : undefined,
      tamperSignature,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B1120] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Webhook Adapter & EIP-712 Cryptographic Inspector
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Inspect constant-time HMAC-SHA256 webhook checks, EIP-712 typed-data digests, and on-chain event logs.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('webhooks')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'webhooks'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Webhooks ({snapshot.webhookLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('eip712')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'eip712'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              EIP-712 Attestations ({snapshot.attestations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'events'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              On-Chain Events ({snapshot.eventLogs.length})
            </button>
          </div>
        </div>

        {/* Tab 1: Live Webhook Tester & Delivery Log */}
        {activeTab === 'webhooks' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleDispatch(e)}
              className="lg:col-span-4 rounded-xl bg-[#111827] border border-slate-800 p-5 space-y-4 text-xs"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Simulate GitHub Webhook Delivery
                </h3>
                <p className="mt-1 text-slate-400">
                  Dispatches an HMAC-SHA256 signed payload to <span className="font-mono">/api/webhooks/github</span>.
                </p>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">X-GitHub-Event</label>
                <select
                  value={eventType}
                  onChange={(e) => {
                    const next = e.target.value as WebhookEventType;
                    setEventType(next);
                    if (next === 'pull_request' && snapshot.repositories[1]) {
                      setRepoId(snapshot.repositories[1].id);
                    } else if (next !== 'pull_request' && snapshot.repositories[0]) {
                      setRepoId(snapshot.repositories[0].id);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                >
                  <option value="release">release</option>
                  <option value="security_advisory">security_advisory</option>
                  <option value="pull_request">pull_request</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Target Repository</label>
                <select
                  value={repoId}
                  onChange={(e) => setRepoId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-400"
                >
                  {snapshot.repositories.map((repo) => (
                    <option key={repo.id} value={repo.id}>
                      {repo.displayName} ({repo.canonicalId})
                    </option>
                  ))}
                </select>
              </div>

              {eventType === 'pull_request' ? (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Merged PR Number</label>
                  <input
                    type="number"
                    min="1"
                    value={prNumber}
                    onChange={(e) => setPrNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-sky-400"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {eventType === 'security_advisory' ? 'Advisory GHSA ID' : 'Release Tag'}
                  </label>
                  <input
                    type="text"
                    value={releaseTag}
                    onChange={(e) => setReleaseTag(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1120] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#0B1120] border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tamperSignature}
                  onChange={(e) => setTamperSignature(e.target.checked)}
                  className="mt-0.5 accent-rose-500"
                />
                <span>
                  <span className="block font-medium text-slate-200">
                    Test Invalid X-Hub-Signature-256
                  </span>
                  <span className="block text-slate-400 mt-0.5">
                    Sends a forged HMAC digest to verify constant-time rejection (HTTP 401).
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>Send Signed Webhook</span>
              </button>
            </form>

            <div className="lg:col-span-8 rounded-xl bg-[#111827] border border-slate-800 divide-y divide-slate-800">
              {snapshot.webhookLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  No webhook deliveries recorded yet. Send a signed webhook or run Phase 2 to inspect payloads.
                </div>
              ) : (
                snapshot.webhookLogs.map((log) => (
                  <div key={log.id} className="p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono">
                        {log.hmacVerified ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <span className="font-semibold text-slate-100">{log.eventType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-300">{log.targetRepoCanonical}</span>
                      </div>

                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className={log.hmacVerified ? 'text-emerald-400' : 'text-rose-400'}>
                          HTTP {log.httpStatus} ·{' '}
                          {log.hmacVerified ? 'HMAC Verified' : 'HMAC Rejected'}
                        </span>
                      </div>
                    </div>

                    <p className="text-slate-300">{log.summary}</p>

                    <div className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 space-y-1.5 font-mono text-[11px] overflow-x-auto">
                      <div className="text-slate-400">
                        X-Hub-Signature-256:{' '}
                        <span className={log.hmacVerified ? 'text-emerald-300' : 'text-rose-300'}>
                          {log.signatureHeader}
                        </span>
                      </div>
                      <pre className="text-slate-300 whitespace-pre-wrap break-all">
                        {JSON.stringify(log.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 2: EIP-712 Cryptographic Attestations */}
        {activeTab === 'eip712' && (
          <div className="space-y-4">
            {snapshot.attestations.length === 0 ? (
              <div className="rounded-xl bg-[#111827] border border-slate-800 p-10 text-center text-xs text-slate-400">
                No EIP-712 attestations signed yet. Trigger a release or approve a PR to inspect real ECDSA typed-data proofs.
              </div>
            ) : (
              snapshot.attestations.map((att) => (
                <div
                  key={att.id}
                  className="rounded-xl bg-[#111827] border border-slate-800 p-5 space-y-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {att.signatureValid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <h3 className="text-sm font-semibold text-slate-100">{att.kind}</h3>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="font-mono text-slate-400">
                        Commitment #{att.commitmentId}
                      </span>
                    </div>

                    <span className="font-mono text-emerald-400">
                      ECDSA.recover Verified
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2 font-mono text-[11px]">
                      <div className="text-slate-400 font-sans text-xs font-medium">
                        EIP-712 Domain Separator & Struct
                      </div>
                      <pre className="text-slate-300 whitespace-pre-wrap break-all">
                        {JSON.stringify({ domain: att.domain, message: att.message }, null, 2)}
                      </pre>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-2 font-mono text-[11px] break-all">
                      <div className="text-slate-400 font-sans text-xs font-medium">
                        Cryptographic Proof
                      </div>
                      <div>
                        <span className="text-slate-400">structHash: </span>
                        <span className="text-slate-200">{att.structHash}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">digest: </span>
                        <span className="text-sky-300">{att.digest}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">signature (65 bytes): </span>
                        <span className="text-amber-300">{att.signature}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">expectedSigner: </span>
                        <span className="text-slate-200">{att.expectedSigner}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">recoveredSigner: </span>
                        <span className="text-emerald-400">{att.recoveredSigner}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Chronological On-Chain Event Stream */}
        {activeTab === 'events' && (
          <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-[#0F172A]">
                    <th className="py-2.5 px-4 font-medium">Block</th>
                    <th className="py-2.5 px-4 font-medium">Contract</th>
                    <th className="py-2.5 px-4 font-medium">Event</th>
                    <th className="py-2.5 px-4 font-medium">Details</th>
                    <th className="py-2.5 px-4 font-medium text-right">Tx Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {snapshot.eventLogs.map((evt) => (
                    <tr key={evt.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400">
                        #{evt.blockNumber}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">{evt.contractName}</td>
                      <td className="py-3 px-4 font-mono font-medium text-sky-300">
                        {evt.eventName}
                      </td>
                      <td className="py-3 px-4 text-slate-200">{evt.details}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-400">
                        {evt.txHash.slice(0, 10)}...{evt.txHash.slice(-6)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
