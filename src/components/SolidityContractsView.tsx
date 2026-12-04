import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { SOLIDITY_CONTRACTS } from '../data/solidityContracts';

export function SolidityContractsView() {
  const [selectedId, setSelectedId] = useState(SOLIDITY_CONTRACTS[2].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeContract =
    SOLIDITY_CONTRACTS.find((c) => c.id === selectedId) ?? SOLIDITY_CONTRACTS[0];

  const handleCopy = (code: string, id: string) => {
    void navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDownload = (filename: string, code: string) => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B1120] p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              Protocol Smart Contracts (Solidity ^0.8.20)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Production-ready Foundry/Hardhat source modules implementing EIP-712 verification, escrow custody, and permissionless cascading.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 overflow-x-auto">
            {SOLIDITY_CONTRACTS.map((contract) => (
              <button
                key={contract.id}
                type="button"
                onClick={() => setSelectedId(contract.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeContract.id === contract.id
                    ? 'bg-slate-800 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {contract.filename}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#111827] border border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 bg-[#0F172A] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <FileCode2 className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-mono font-semibold text-slate-100">
                  {activeContract.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">{activeContract.summary}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(activeContract.code, activeContract.id)}
                className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedId === activeContract.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Contract</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDownload(activeContract.filename, activeContract.code)}
                className="py-1.5 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .sol</span>
              </button>
            </div>
          </div>

          <pre className="p-5 overflow-x-auto text-xs leading-relaxed font-mono text-slate-200 bg-[#0B1120]">
            <code>{activeContract.code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
