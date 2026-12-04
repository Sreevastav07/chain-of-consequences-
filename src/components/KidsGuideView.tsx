import { BookOpen, Download } from 'lucide-react';

export function KidsGuideView() {
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#0B1120] p-6">
      <div className="max-w-6xl w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                Kid-Friendly Illustrated Guide (PDF)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                A 5-page story explaining LEGO dependencies, magic dominoes, piggy bank escrow, wax seals, and the 5-phase cascade.
              </p>
            </div>
          </div>

          <a
            href="/chain-of-consequences-kids-guide.pdf?download=1"
            download="Chain_of_Consequences_Kids_Guide.pdf"
            className="py-2 px-4 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Download PDF</span>
          </a>
        </div>

        <iframe
          src="/chain-of-consequences-kids-guide.pdf"
          title="Chain of Consequences Kid-Friendly Illustrated Guide"
          className="w-full flex-1 min-h-[540px] rounded-xl border border-slate-800 bg-slate-900"
        />
      </div>
    </div>
  );
}
