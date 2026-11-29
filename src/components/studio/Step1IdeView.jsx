import React, { useState, useRef } from 'react';
import {
  Sparkles,
  ArrowRight,
  Mic,
  MicOff,
  Box,
  Clock,
  Key,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  StudioAsciiReveal,
  Step1QuestionsAsciiSkeleton,
} from './ui/StudioAsciiSkeletons';

export default function Step1IdeView({
  prompt = '',
  setPrompt,
  byokConfig = null,
  onOpenByok,
  initialQuestionsData = null,
  initialAnswers = {},
  onInitialAnswerChange,
  onGenerateInitialQuestions,
  isGeneratingInitial = false,
  initialQuestionsError = null,
  onOpenTemplates,
  onOpenProjects,
  projectsCount = 0,
  onProceedToSocratic,
  isGenerating = false,
  onNotify,
}) {
  const charCount = prompt.length;
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef(null);

  const hasByok = Boolean(byokConfig?.apiKey && byokConfig?.selectedModel);
  const questions = initialQuestionsData?.questions || [];
  const headline = initialQuestionsData?.headline || 'Rumuskan Ide & Konteks Aplikasi';
  const subheadline =
    initialQuestionsData?.subheadline ||
    'Hubungkan API Key BYOK agar AI menyusun pertanyaan awal yang relevan untuk melengkapi dokumentasi dan handoff.';

  const toggleSpeechRecognition = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      onNotify?.('Browser kamu belum mendukung Speech Recognition. Silakan ketik langsung ide aplikasimu.', 'warning');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'id-ID';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const answeredInitialCount = Object.values(initialAnswers || {}).filter((v) => String(v || '').trim()).length;
  const isValid = prompt.trim().length >= 15 || answeredInitialCount >= 2;

  const handleTextareaKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && isValid && !isGenerating) {
      e.preventDefault();
      onProceedToSocratic?.();
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col items-center justify-start px-4 py-8 sm:py-10 max-w-4xl mx-auto overflow-y-auto product-scroll space-y-6">
      {/* Center Hero Heading (Dynamic from BYOK when available) */}
      <div className="text-center space-y-2.5 max-w-2xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-body-md font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Tahap 1 • Discovery &amp; BYOK Harness</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-on-background font-display-xl">
          {headline}
        </h1>
        <p className="text-sm sm:text-base text-secondary font-body-md leading-relaxed">
          {subheadline}
        </p>
      </div>

      {/* BYOK Engine Gate / Trigger Bar */}
      <div className="w-full bg-surface-container border border-museum-gray rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              byokConfig?.verified
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : hasByok
                ? 'bg-amber-50 border-amber-200 text-amber-700'
                : 'bg-surface-container-lowest border-museum-gray text-secondary'
            }`}
          >
            <Key className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-body-md font-bold text-on-background truncate">
              {hasByok
                ? `BYOK Aktif: ${byokConfig.selectedModel}`
                : 'BYOK AI Provider Belum Terhubung'}
            </div>
            <div className="text-[11px] font-body-md text-secondary">
              {byokConfig?.verified
                ? `Terverifikasi (${byokConfig.lastLatencyMs || 0}ms) • Siap menyusun pertanyaan & dokumentasi`
                : hasByok
                ? 'Model tersimpan. Uji key di Pengaturan BYOK atau langsung generate pertanyaan.'
                : 'Masukkan dan uji API Key + model AI Anda untuk membuka seluruh harness.'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenByok}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-semibold border border-museum-gray bg-surface-container-lowest text-on-background hover:border-primary/50 transition-colors cursor-pointer"
          >
            {hasByok ? 'Ubah / Test Key' : 'Hubungkan BYOK'}
          </button>

          <button
            type="button"
            disabled={isGeneratingInitial}
            onClick={hasByok ? onGenerateInitialQuestions : onOpenByok}
            className="flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-body-md font-semibold bg-on-background text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-60"
          >
            {isGeneratingInitial ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-primary" />
            )}
            <span>
              {isGeneratingInitial
                ? 'Menyusun Pertanyaan...'
                : questions.length > 0
                ? 'Perbarui Pertanyaan Awal'
                : 'Generate Pertanyaan Awal via BYOK'}
            </span>
          </button>
        </div>
      </div>

      {initialQuestionsError && (
        <div className="w-full p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-body-md flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{initialQuestionsError}</span>
        </div>
      )}

      {/* Dynamic Opening Questions Rendered by BYOK Model with ASCII Reveal Skeleton */}
      {(isGeneratingInitial || questions.length > 0) && (
        <StudioAsciiReveal loading={isGeneratingInitial} preset="decode" className="w-full">
          {isGeneratingInitial ? (
            <Step1QuestionsAsciiSkeleton />
          ) : (
            <div className="w-full bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-museum-gray/60 pb-2.5">
                <span className="text-xs font-body-md font-bold text-on-background">
                  Pertanyaan Awal dari {initialQuestionsData?.model || 'BYOK AI'}
                </span>
                {initialQuestionsData?.detectedDomain && (
                  <span data-ascii="fade" className="text-[11px] font-mono-code px-2 py-0.5 rounded bg-primary/10 text-primary">
                    {initialQuestionsData.detectedDomain}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {questions.map((q) => {
                  const value = initialAnswers[q.id] || '';
                  return (
                    <div
                      key={q.id}
                      data-ascii="surface"
                      className="p-3.5 rounded-xl bg-surface-container border border-museum-gray space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono-code uppercase tracking-wide px-2 py-0.5 rounded bg-surface-container-lowest border border-museum-gray text-primary font-semibold">
                          {q.label || q.id}
                        </span>
                      </div>
                      <p className="text-xs font-body-md font-semibold text-on-background leading-snug">
                        {q.question}
                      </p>
                      {Array.isArray(q.suggestedAnswers) && q.suggestedAnswers.length > 0 && (
                        <div data-ascii="skip" className="flex flex-wrap gap-1.5">
                          {q.suggestedAnswers.map((opt) => {
                            const active = value === opt;
                            const isRec = q.recommendedOption && q.recommendedOption === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => onInitialAnswerChange?.(q.id, opt)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-body-md border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-primary text-white border-primary font-semibold'
                                    : isRec
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:border-emerald-400'
                                    : 'bg-surface-container-lowest border-museum-gray text-secondary hover:text-on-background'
                                }`}
                                title={isRec ? 'Rekomendasi awal arsitek' : undefined}
                              >
                                {isRec ? `★ ${opt}` : opt}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <input
                        data-ascii="skip"
                        type="text"
                        value={value}
                        onChange={(e) => onInitialAnswerChange?.(q.id, e.target.value)}
                        placeholder={q.placeholder || 'Tulis jawaban spesifik...'}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-xs text-on-background outline-none focus:border-primary"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </StudioAsciiReveal>
      )}

      {/* Main Project Prompt Card */}
      <div className="w-full bg-surface-container-lowest border border-museum-gray rounded-2xl shadow-lg p-4 sm:p-6 space-y-4 focus-within:border-primary/60 transition-colors">
        <div className="relative">
          <textarea
            ref={textareaRef}
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            aria-label="Deskripsi ide aplikasi"
            placeholder="Jelaskan masalah, target pengguna, fitur inti, dan aturan bisnis aplikasi Anda..."
            className="w-full bg-transparent resize-none outline-none text-base text-on-background placeholder:text-secondary/60 font-body-md leading-relaxed"
          />
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-museum-gray/60">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-medium transition-colors cursor-pointer border ${
                isListening
                  ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
                  : 'bg-surface-container border-museum-gray text-secondary hover:text-on-background'
              }`}
              title="Input ide lewat suara (Bahasa Indonesia)"
            >
              {isListening ? <MicOff className="w-3.5 h-3.5 text-rose-700" /> : <Mic className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isListening ? 'Mendengarkan...' : 'Suara'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenTemplates}
              className="flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-medium bg-surface-container border border-museum-gray text-secondary hover:text-on-background hover:border-on-background/40 transition-colors cursor-pointer"
            >
              <Box className="w-3.5 h-3.5 text-primary" />
              <span>Template Awal</span>
            </button>

            <span
              className={`text-xs font-mono-code tabular-nums ml-1 ${
                charCount > 0 && charCount < 15 ? 'text-rose-700 font-semibold' : 'text-secondary'
              }`}
            >
              {charCount > 0 && charCount < 15 ? `Minimal 15 karakter (${charCount}/15)` : `${charCount} karakter`}
            </span>
          </div>

          <button
            type="button"
            disabled={!isValid || isGenerating}
            onClick={onProceedToSocratic}
            className={`flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-xl text-xs sm:text-sm font-body-md font-semibold transition-colors shadow-sm cursor-pointer ${
              isValid && !isGenerating
                ? 'bg-primary text-white hover:bg-primary-accent'
                : 'bg-museum-gray text-secondary cursor-not-allowed opacity-70'
            }`}
          >
            {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isGenerating ? 'Menyusun Pertanyaan Socratic...' : 'Lanjut ke Socratic Grill'}</span>
            {!isGenerating && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
