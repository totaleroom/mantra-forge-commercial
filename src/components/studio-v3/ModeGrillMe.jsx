import React from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Wand2,
  RefreshCw,
} from 'lucide-react';
import VerboseProcessPanel from './VerboseProcessPanel';

export default function ModeGrillMe({
  state,
  answeredCount,
  totalQuestions,
  allAnswered,
  busyAction,
  processState,
  onRetryAction,
  onDismissError,
  onSetAnswer,
  onPickRecommended,
  onFillAllRecommended,
  onDeepenRound2,
  onProceedToStack,
  onBackToBrief,
}) {
  const isLoadingStack = busyAction === 'stack';
  const isLoadingRound2 = busyAction === 'grill-r2';
  const questions = state.grillQuestions || [];

  return (
    <div className="max-w-5xl mx-auto w-full px-4 lg:px-8 py-6 lg:py-8 space-y-5">
      {/* Top Progress & Bulk Helper Bar */}
      <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
            Tahap 2 · Deep Grill Me · Round {state.grillRound || 1} · {state.detectedArchetype || 'Arsitektur Aplikasi'}
          </div>
          <h1 className="font-display-xl text-xl font-bold text-on-background tracking-tight">
            Kunci Keputusan Arsitektur Sebelum AI Memilih Stack
          </h1>
          <p className="text-xs text-secondary leading-relaxed max-w-2xl">
            Setiap jawaban menentukan skema database, isolasi tenant, batas platform, dan strategi edge-case di dalam Agent Handoff Pack. Untuk pilihan praktis tanpa istilah teknis, klik <strong>Pakai Rekomendasi AI</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="font-mono-code text-xs font-semibold tabular-nums text-on-background mr-1">
            {answeredCount}/{totalQuestions} terjawab
          </span>
          <button
            type="button"
            onClick={onFillAllRecommended}
            disabled={allAnswered || isLoadingStack || isLoadingRound2}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-museum-gray bg-background hover:border-primary text-xs font-semibold text-on-background transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5 text-primary" />
            <span>Isi Semua Rekomendasi AI</span>
          </button>
        </div>
      </div>

      {/* Refined Intent Summary */}
      {state.refinedIntent && (
        <div className="bg-surface-container-lowest border border-museum-gray rounded-xl px-5 py-3.5 text-xs text-secondary leading-relaxed">
          <span className="font-mono-code uppercase text-[10px] tracking-wider text-on-background font-semibold mr-2">
            Ringkasan Intensi:
          </span>
          {state.refinedIntent}
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-4">
        {questions.map((q, index) => {
          const currentAnswer = String(state.grillAnswers?.[q.id] || '');
          const isAnswered = currentAnswer.trim().length > 0;
          const options = Array.isArray(q.options) ? q.options : [];

          return (
            <section
              key={q.id || index}
              className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-code text-secondary">
                    <span className="font-semibold text-on-background tabular-nums">Q{index + 1}</span>
                    <span>·</span>
                    <span>{q.affects || q.category || 'Arsitektur'}</span>
                    {isAnswered && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Terjawab
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-sm font-bold text-on-background leading-snug">
                    {q.question}
                  </h2>
                  {q.explanation && (
                    <p className="text-xs text-secondary leading-relaxed">{q.explanation}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onPickRecommended(q)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-[11px] font-semibold text-on-background transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3 text-primary" />
                  <span>Pakai Rekomendasi AI</span>
                </button>
              </div>

              {q.edgeCaseRisk && (
                <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Risiko jika dibiarkan ambigu:</strong> {q.edgeCaseRisk}
                  </span>
                </div>
              )}

              {/* Option Cards */}
              {options.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {options.map((opt, oIdx) => {
                    const formatted = `${opt.label}${opt.description ? ` — ${opt.description}` : ''}`;
                    const selected = currentAnswer === formatted || currentAnswer === opt.label;
                    return (
                      <button
                        key={opt.value || oIdx}
                        type="button"
                        onClick={() => onSetAnswer(q.id, formatted)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                          selected
                            ? 'border-primary bg-primary/5 text-on-background'
                            : 'border-museum-gray bg-background hover:border-secondary/50 text-on-background'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{opt.label}</span>
                          {opt.recommended && (
                            <span className="text-[10px] font-mono-code font-semibold text-primary whitespace-nowrap">
                              Rekomendasi AI
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <span className="text-[11px] text-secondary leading-relaxed">
                            {opt.description}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Custom Write-In Answer */}
              <div>
                <label
                  htmlFor={`grill-custom-${q.id}`}
                  className="block text-[11px] font-mono-code uppercase tracking-wider text-secondary mb-1"
                >
                  Atau tulis keputusan kustom Anda
                </label>
                <input
                  id={`grill-custom-${q.id}`}
                  type="text"
                  value={currentAnswer}
                  onChange={(e) => onSetAnswer(q.id, e.target.value)}
                  placeholder="Pilih salah satu opsi di atas atau ketik preferensi khusus..."
                  className="w-full px-3 py-2 rounded-lg border border-museum-gray bg-background text-xs text-on-background outline-none focus:border-primary"
                />
              </div>
            </section>
          );
        })}
      </div>

      {/* Live Verbose Execution Console right above Bottom Gate Footer */}
      <VerboseProcessPanel
        processState={processState}
        onRetry={onRetryAction}
        onDismissError={onDismissError}
      />

      {/* Bottom Gate Footer */}
      <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToBrief}
            className="px-3 py-2 rounded-lg border border-museum-gray bg-background hover:border-secondary text-xs font-medium text-on-background cursor-pointer"
          >
            Kembali ke Brief
          </button>

          {state.grillRound < 2 && (
            <button
              type="button"
              onClick={onDeepenRound2}
              disabled={!allAnswered || isLoadingRound2 || isLoadingStack}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-museum-gray bg-background hover:border-primary text-xs font-semibold text-on-background transition-colors cursor-pointer disabled:opacity-45"
            >
              {isLoadingRound2 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-primary" />
              )}
              <span>{isLoadingRound2 ? 'Menggali Round 2...' : 'Perdalam Round 2 (Edge Cases)'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {!allAnswered && (
            <span className="text-xs text-secondary">
              Sisa {totalQuestions - answeredCount} pertanyaan wajib dijawab
            </span>
          )}
          <button
            type="button"
            onClick={onProceedToStack}
            disabled={!allAnswered || isLoadingStack || isLoadingRound2}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
          >
            {isLoadingStack ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isLoadingStack
                ? 'Menjalankan Tool + Thinking + Loop Stack & PRD...'
                : 'Lanjut ke AI Pick Stack & PRD'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
