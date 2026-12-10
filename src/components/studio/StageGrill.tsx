import { ArrowRight, RefreshCw } from 'lucide-react';
import type { GrillQuestion } from '../../lib/studioTypes.js';

interface StageGrillProps {
  questions: GrillQuestion[];
  answers: Record<string, string>;
  onChangeAnswer: (questionId: string, val: string) => void;
  round: 1 | 2;
  busy: boolean;
  onDeepenRound2: () => void;
  onProceedStackPrd: () => void;
}

export function StageGrill({
  questions,
  answers,
  onChangeAnswer,
  round,
  busy,
  onDeepenRound2,
  onProceedStackPrd,
}: StageGrillProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            Stage 02 · Socratic Grill-Me (Putaran {round})
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
            Kunci keputusan arsitektur sebelum menulis kode
          </h2>
          <p className="mt-1 text-sm text-[#444748]">
            Pilih opsi direkomendasikan atau tulis jawaban khusus untuk mencegah agen AI menebak
            asumsi.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onDeepenRound2}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded] disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Perdalam Putaran 2
        </button>
      </div>

      <div className="space-y-4">
        {questions.map((q, idx) => {
          const current = answers[q.id] || q.recommendedOption || '';
          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase text-[#FF4400]">
                  Pertanyaan {idx + 1} · {q.topic || q.label || 'Architecture'}
                </span>
                {q.impactArea && (
                  <span className="rounded-md bg-[#f0eded] px-2 py-0.5 font-mono text-[10px] text-[#444748]">
                    {q.impactArea}
                  </span>
                )}
              </div>

              <p className="text-sm font-semibold text-[#1c1b1b]">{q.question}</p>
              {q.rationale && <p className="text-xs text-[#444748]">{q.rationale}</p>}

              {Array.isArray(q.options) && q.options.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt) => {
                    const selected = current === opt.detail;
                    return (
                      <button
                        key={opt.label + opt.detail}
                        type="button"
                        onClick={() => onChangeAnswer(q.id, opt.detail)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[#1c1b1b] bg-[#fcf9f8] ring-1 ring-[#1c1b1b]'
                            : 'border-[#eae7e7] bg-[#ffffff] hover:border-[#1c1b1b]/50'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#1c1b1b]">{opt.label}</div>
                        <div className="mt-1 text-xs text-[#444748]">{opt.detail}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <label htmlFor={`answer-${q.id}`} className="sr-only">
                  Keputusan untuk {q.question}
                </label>
                <textarea
                  id={`answer-${q.id}`}
                  rows={2}
                  value={current}
                  onChange={(e) => onChangeAnswer(q.id, e.target.value)}
                  className="w-full rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-3 py-2 text-xs text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={onProceedStackPrd}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF4400] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
        >
          Susun Stack 2026 & PRD
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
