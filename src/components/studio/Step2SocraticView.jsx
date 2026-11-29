import React, { useState } from 'react';
import {
  Brain,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Layers,
  Shield,
  Cpu,
  Database,
  FileText,
  Check,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { AsciiSkeleton } from 'ascii-reveal';
import {
  StudioAsciiReveal,
  Step2GrillAsciiSkeleton,
  Step2PrdAsciiSkeleton,
} from './ui/StudioAsciiSkeletons';

const CATEGORY_META = {
  architecture: { label: 'Architecture', icon: Layers, color: 'text-amber-800', bg: 'bg-amber-50 border-amber-200' },
  storage: { label: 'Storage & DB', icon: Database, color: 'text-blue-800', bg: 'bg-blue-50 border-blue-200' },
  auth: { label: 'Auth & Security', icon: Shield, color: 'text-emerald-800', bg: 'bg-emerald-50 border-emerald-200' },
  scale: { label: 'Scale & Concurrency', icon: Cpu, color: 'text-purple-800', bg: 'bg-purple-50 border-purple-200' },
  ai: { label: 'AI & Observability', icon: Sparkles, color: 'text-rose-800', bg: 'bg-rose-50 border-rose-200' },
};

export default function Step2SocraticView({
  questions = [],
  answers = {},
  onAnswersChange,
  prompt = '',
  detectedArchetype = '',
  onBackToIde,
  onRegenerateSocratic,
  onDeepenGrill,
  onGeneratePrd,
  onProceedToSynthesize,
  onCompleteDeliberation,
  generatedPrd = '',
  onPrdChange,
  isGeneratingSocratic = false,
  isDeepeningGrill = false,
  isGeneratingPrd = false,
  isSynthesizing = false,
  socraticError = null,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [customInput, setCustomInput] = useState('');
  const [activeTab, setActiveTab] = useState('questions');

  const totalQuestions = questions.length;
  const safeIndex = totalQuestions > 0 ? Math.min(currentIndex, totalQuestions - 1) : 0;
  const currentQ = questions[safeIndex] || null;

  const catMeta = CATEGORY_META[currentQ?.category] || CATEGORY_META.architecture;
  const CatIcon = catMeta.icon;
  const progressPercent = totalQuestions > 0 ? Math.round(((safeIndex + 1) / totalQuestions) * 100) : 0;

  const currentQKey = currentQ?.id || '';
  const [prevQKey, setPrevQKey] = useState(currentQKey);
  if (currentQKey !== prevQKey) {
    setPrevQKey(currentQKey);
    const existing = currentQ ? answers[currentQ.id] : '';
    const isPredefined = currentQ?.options?.some((o) => o.value === existing);
    setCustomInput(existing && !isPredefined ? existing : '');
  }

  const handleSelectOption = (val) => {
    if (!currentQ) return;
    onAnswersChange?.({ ...answers, [currentQ.id]: val });
    setCustomInput('');
  };

  const handleFinishGrill = async () => {
    let nextAnswers = answers;
    if (currentQ && customInput.trim()) {
      nextAnswers = { ...answers, [currentQ.id]: customInput.trim() };
      onAnswersChange?.(nextAnswers);
    }
    onCompleteDeliberation?.({
      answers: nextAnswers,
      archetype: detectedArchetype,
      prompt,
    });
    setActiveTab('prd');
    if (!generatedPrd?.trim() && onGeneratePrd) {
      await onGeneratePrd(nextAnswers);
    }
  };

  const handleNext = () => {
    if (currentQ && customInput.trim()) {
      handleSelectOption(customInput.trim());
    }
    if (safeIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      void handleFinishGrill();
    }
  };

  const handlePrev = () => {
    if (safeIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const answeredCount = questions.filter((q) => Boolean(q?.id && answers[q.id])).length;

  const handleApplyAllRecommended = () => {
    const next = { ...answers };
    for (const q of questions) {
      if (!q?.id || next[q.id]) continue;
      const rec = (q.options || []).find((o) => o.recommended) || (q.options || [])[0];
      if (rec?.value) next[q.id] = rec.value;
    }
    onAnswersChange?.(next);
  };

  return (
    <div className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6 flex flex-col space-y-6 overflow-y-auto product-scroll">
      {/* Header Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-museum-gray pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-body-md font-semibold">
            <Brain className="w-3.5 h-3.5" />
            <span>Tahap 2 • Socratic Grill &amp; PRD</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display-xl text-on-background">
            Bedah Arsitektur &amp; Spesifikasi Produk
          </h2>
          <p className="text-xs font-body-md text-secondary">
            Domain: <strong className="text-primary font-semibold">{detectedArchetype || 'Menunggu analisis BYOK'}</strong> •{' '}
            <span className="font-mono-code tabular-nums">{totalQuestions}</span> Pertanyaan Dinamis
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Mode Socratic Grill"
          className="flex items-center gap-1 bg-surface-container border border-museum-gray p-1 rounded-xl overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'questions'}
            onClick={() => setActiveTab('questions')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-body-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'questions'
                ? 'bg-surface-container-lowest text-primary border-b-2 border-primary shadow-2xs'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Kuesioner ({answeredCount}/{totalQuestions})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'prd'}
            onClick={() => setActiveTab('prd')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-body-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'prd'
                ? 'bg-surface-container-lowest text-primary border-b-2 border-primary shadow-2xs'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PRD Document</span>
          </button>
        </div>
      </div>

      {socraticError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-body-md flex items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{socraticError}</span>
          </div>
          {onRegenerateSocratic && (
            <button
              type="button"
              onClick={onRegenerateSocratic}
              className="px-3 py-1 rounded-lg bg-white border border-red-200 text-red-800 font-semibold cursor-pointer shrink-0"
            >
              Coba Lagi
            </button>
          )}
        </div>
      )}

      {activeTab === 'questions' ? (
        <StudioAsciiReveal loading={isGeneratingSocratic} preset="decode">
          {isGeneratingSocratic ? (
            <Step2GrillAsciiSkeleton />
          ) : !currentQ ? (
          <div className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-4">
            <Brain className="w-8 h-8 text-primary" />
            <div className="space-y-1">
              <p className="text-sm font-body-md font-bold text-on-background">
                Belum ada pertanyaan Socratic
              </p>
              <p className="text-xs text-secondary max-w-md">
                Generate pertanyaan Socratic dari ide Anda menggunakan model AI BYOK aktif.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackToIde}
                className="px-4 py-2 rounded-xl border border-museum-gray text-xs font-semibold text-secondary hover:text-on-background cursor-pointer"
              >
                Kembali ke Tahap 1
              </button>
              <button
                type="button"
                onClick={onRegenerateSocratic}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-accent cursor-pointer"
              >
                Generate via BYOK
              </button>
            </div>
          </div>
        ) : (
          <div
            role="tabpanel"
            className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-6 space-y-6 shadow-md"
          >
            {isDeepeningGrill && (
              <div className="p-3 rounded-xl border border-primary/25 bg-primary/5 space-y-1.5">
                <div className="text-xs font-semibold text-primary">
                  Menyusun pertanyaan pendalaman Grill-Me Putaran 2...
                </div>
                <AsciiSkeleton variant="scan" lines={1} widths={[92]} />
              </div>
            )}
            {/* Progress Bar & Quick Jump Pills */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-body-md gap-2 flex-wrap">
                <span className="text-secondary font-medium">
                  Pertanyaan <span className="font-mono-code tabular-nums font-bold text-on-background">{safeIndex + 1}</span> dari{' '}
                  <span className="font-mono-code tabular-nums">{totalQuestions}</span>
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {questions.map((q, idx) => {
                    const isAnswered = !!answers[q.id];
                    const isCurrent = idx === safeIndex;
                    return (
                      <button
                        key={q.id || idx}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        aria-label={`Pertanyaan ${idx + 1}`}
                        className={`w-6 h-6 rounded-md text-[10px] font-mono-code tabular-nums font-semibold transition-colors cursor-pointer border ${
                          isCurrent
                            ? 'bg-primary text-white border-primary'
                            : isAnswered
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-surface-container text-secondary border-museum-gray hover:text-on-background'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <span className="text-primary font-mono-code tabular-nums font-bold">{progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-[width] duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Current Question Body */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-body-md font-semibold ${catMeta.bg} ${catMeta.color}`}>
                  <CatIcon className="w-3.5 h-3.5" />
                  <span>{catMeta.label}</span>
                </div>
                {currentQ.affects && (
                  <span className="px-2.5 py-1 rounded-lg border border-museum-gray bg-surface-container text-[11px] font-mono-code text-secondary">
                    Dampak: {currentQ.affects}
                  </span>
                )}
              </div>
              <h3 className="text-lg sm:text-xl font-bold font-display-xl text-on-background">
                {currentQ.question}
              </h3>
              {currentQ.explanation && (
                <p className="text-xs sm:text-sm text-secondary font-body-md leading-relaxed">
                  {currentQ.explanation}
                </p>
              )}
              {currentQ.edgeCaseRisk && (
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                  <span>Risiko jika salah pilih: {currentQ.edgeCaseRisk}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 pt-2">
                {(currentQ.options || []).map((opt) => {
                  const isSelected = answers[currentQ.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      data-ascii="surface"
                      onClick={() => handleSelectOption(opt.value)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                        isSelected
                          ? 'bg-primary/8 border-primary ring-1 ring-primary/30'
                          : opt.recommended
                          ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400'
                          : 'bg-surface-container border-museum-gray hover:border-on-background/40'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-primary border-primary text-white' : 'border-museum-gray bg-surface-container-lowest'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                      <div className="flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-body-md font-semibold text-on-background">
                            {opt.label}
                          </span>
                          {opt.recommended && (
                            <span className="text-[10px] font-mono-code font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Rekomendasi Arsitek
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <div className="text-xs text-secondary leading-relaxed">
                            {opt.description}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2">
                <label className="text-xs font-body-md font-medium text-secondary block mb-1.5">
                  Atau tulis keputusan khusus:
                </label>
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="Contoh: Gunakan PostgreSQL multi-tenant + Redis queue..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-museum-gray bg-surface-container text-xs sm:text-sm text-on-background outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Footer Controls */}
            <div data-ascii="skip" className="pt-4 border-t border-museum-gray/60 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={safeIndex === 0 ? onBackToIde : handlePrev}
                  className="flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl border border-museum-gray bg-surface-container-lowest text-xs font-semibold text-secondary hover:text-on-background cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{safeIndex === 0 ? 'Tahap 1' : 'Sebelumnya'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleApplyAllRecommended}
                  className="min-h-[38px] px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:border-emerald-400 cursor-pointer"
                >
                  Pilih Semua Rekomendasi
                </button>
                {onDeepenGrill && (
                  <button
                    type="button"
                    disabled={isDeepeningGrill}
                    onClick={() => onDeepenGrill(answers)}
                    className="flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border border-museum-gray bg-surface-container text-xs font-semibold text-on-background hover:border-primary/40 cursor-pointer disabled:opacity-60"
                  >
                    {isDeepeningGrill && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isDeepeningGrill ? 'Mendalami...' : 'Grill Lebih Dalam'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFinishGrill}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-museum-gray bg-surface-container text-xs font-semibold text-on-background hover:border-primary/40 cursor-pointer"
                >
                  Langsung ke PRD
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-accent cursor-pointer"
                >
                  <span>{safeIndex < totalQuestions - 1 ? 'Berikutnya' : 'Susun PRD via BYOK'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
          )}
        </StudioAsciiReveal>
      ) : (
        <div
          role="tabpanel"
          className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-6 space-y-4 shadow-md"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-museum-gray/60 pb-3">
            <div>
              <h3 className="text-sm font-body-md font-bold text-on-background">
                Product Requirements Document (PRD)
              </h3>
              <p className="text-xs text-secondary">
                Disusun oleh model BYOK dan siap diubah sebelum sintesis seluruh paket dokumentasi dan handoff.
              </p>
            </div>
            <button
              type="button"
              disabled={isGeneratingPrd}
              onClick={() => onGeneratePrd?.(answers)}
              className="flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-xl border border-museum-gray bg-surface-container text-xs font-semibold text-on-background hover:border-primary/40 cursor-pointer disabled:opacity-60"
            >
              {isGeneratingPrd ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-primary" />}
              <span>{isGeneratingPrd ? 'Menyusun PRD...' : 'Generate / Regenerasi PRD via BYOK'}</span>
            </button>
          </div>

          <StudioAsciiReveal loading={isGeneratingPrd} preset="blueprint">
            {isGeneratingPrd ? (
              <Step2PrdAsciiSkeleton />
            ) : (
              <textarea
                rows={14}
                value={generatedPrd}
                onChange={(e) => onPrdChange?.(e.target.value)}
                placeholder="Klik Generate / Regenerasi PRD via BYOK atau tulis PRD Markdown Anda..."
                className="w-full p-4 rounded-xl border border-museum-gray bg-surface-container font-mono-code text-xs leading-relaxed text-on-background outline-none focus:border-primary"
              />
            )}
          </StudioAsciiReveal>

          <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className="min-h-[38px] px-4 py-2 rounded-xl border border-museum-gray text-xs font-semibold text-secondary hover:text-on-background cursor-pointer"
            >
              Kembali ke Pertanyaan
            </button>
            <button
              type="button"
              disabled={isSynthesizing}
              onClick={onProceedToSynthesize}
              className="flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-xl bg-primary text-white text-xs sm:text-sm font-semibold hover:bg-primary-accent cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {isSynthesizing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSynthesizing ? 'Mensintesis Dokumentasi & Handoff...' : 'Sintesis Dokumentasi & Handoff'}</span>
              {!isSynthesizing && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
