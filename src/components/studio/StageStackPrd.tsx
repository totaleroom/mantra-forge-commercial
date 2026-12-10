import { ArrowRight, CheckCircle2, Cpu } from 'lucide-react';
import type { QualityReport, StackSelection } from '../../lib/studioTypes.js';
import { STACK_OPTIONS } from '../../lib/studioV3Engine.js';

interface StageStackPrdProps {
  stack: StackSelection;
  onChangeStack: (next: StackSelection) => void;
  rationaleByLayer: Record<string, string>;
  tradeOffSummary: string;
  keyRisksMitigated: string[];
  prdMarkdown: string;
  onChangePrd: (next: string) => void;
  qualityReport: QualityReport | null;
  busy: boolean;
  onSynthesizeBundle: () => void;
}

const STACK_FIELDS: Array<{ key: keyof StackSelection; label: string; options: string[] }> = [
  { key: 'frontend', label: 'Frontend', options: STACK_OPTIONS.frontend },
  { key: 'backend', label: 'Backend', options: STACK_OPTIONS.backend },
  { key: 'database', label: 'Database & ORM', options: STACK_OPTIONS.database },
  { key: 'auth', label: 'Authentication', options: STACK_OPTIONS.auth },
  { key: 'deploy', label: 'Deployment Target', options: STACK_OPTIONS.deploy },
];

export function StageStackPrd({
  stack,
  onChangeStack,
  rationaleByLayer,
  tradeOffSummary,
  keyRisksMitigated,
  prdMarkdown,
  onChangePrd,
  qualityReport,
  busy,
  onSynthesizeBundle,
}: StageStackPrdProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            Stage 03 · 2026 Golden Stack & PRD
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
            Verifikasi pilihan teknologi dan spesifikasi produk
          </h2>
        </div>
        {qualityReport && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#15803d]/30 bg-[#15803d]/10 px-3 py-1.5 text-xs font-bold text-[#15803d]">
            <CheckCircle2 className="h-4 w-4" />
            Spec Score: {qualityReport.score}/100
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1c1b1b]">
              <Cpu className="h-4 w-4 text-[#FF4400]" />
              Arsitektur Terpilih
            </div>

            {STACK_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1">
                <label
                  htmlFor={`stack-${field.key}`}
                  className="block text-[11px] font-semibold text-[#444748]"
                >
                  {field.label}
                </label>
                <select
                  id={`stack-${field.key}`}
                  value={stack[field.key] || field.options[0]}
                  onChange={(e) => onChangeStack({ ...stack, [field.key]: e.target.value })}
                  className="w-full rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-3 py-2 text-xs font-medium text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
                >
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  {!field.options.includes(stack[field.key] || '') && stack[field.key] && (
                    <option value={stack[field.key]}>{stack[field.key]}</option>
                  )}
                </select>
                {rationaleByLayer[field.key] && (
                  <p className="text-[11px] text-[#6b6969]">{rationaleByLayer[field.key]}</p>
                )}
              </div>
            ))}
          </div>

          {(tradeOffSummary || keyRisksMitigated.length > 0) && (
            <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-2">
              <div className="text-xs font-bold text-[#1c1b1b]">Trade-off & Mitigasi Risiko</div>
              {tradeOffSummary && (
                <p className="text-xs leading-relaxed text-[#444748]">{tradeOffSummary}</p>
              )}
              {keyRisksMitigated.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-[#444748]">
                  {keyRisksMitigated.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 flex flex-col rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="prd-editor" className="text-xs font-bold text-[#1c1b1b]">
              PRD.md (Dapat diedit sebelum sintesis bundle)
            </label>
            <span className="font-mono text-[11px] text-[#6b6969]">
              {prdMarkdown.length.toLocaleString()} chars
            </span>
          </div>
          <textarea
            id="prd-editor"
            rows={18}
            value={prdMarkdown}
            onChange={(e) => onChangePrd(e.target.value)}
            className="flex-1 w-full rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3.5 font-mono text-xs leading-relaxed text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={onSynthesizeBundle}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF4400] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
        >
          Sintesis Cross-Builder Pack & Code
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
