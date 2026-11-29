import React, { useState, useEffect } from 'react';
import {
  Brain,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Layers,
  Shield,
  Cpu,
  Database,
  Keyboard,
} from 'lucide-react';
import StudioDialog from './ui/StudioDialog';

const CATEGORY_META = {
  architecture: { label: 'Architecture', icon: Layers, color: 'text-amber-800', bg: 'bg-amber-50 border-amber-200' },
  storage: { label: 'Storage & DB', icon: Database, color: 'text-blue-800', bg: 'bg-blue-50 border-blue-200' },
  auth: { label: 'Auth & Security', icon: Shield, color: 'text-emerald-800', bg: 'bg-emerald-50 border-emerald-200' },
  scale: { label: 'Scale & Concurrency', icon: Cpu, color: 'text-purple-800', bg: 'bg-purple-50 border-purple-200' },
  ai: { label: 'AI & Observability', icon: Sparkles, color: 'text-rose-800', bg: 'bg-rose-50 border-rose-200' },
};

export default function SocraticInquiryModal({
  isOpen,
  onClose,
  questions = [],
  detectedArchetype = 'Standard Fullstack',
  onCompleteDeliberation,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [customInput, setCustomInput] = useState('');
  const [isDeliberating, setIsDeliberating] = useState(false);

  useEffect(() => {
    if (!questions[currentIndex]) return;
    const currentQ = questions[currentIndex];
    const existing = answers[currentQ.id];
    const isPredefined = currentQ.options?.some((o) => o.value === existing);
    if (existing && !isPredefined) {
      setCustomInput(existing);
    } else {
      setCustomInput('');
    }
  }, [currentIndex, questions, answers]);

  useEffect(() => {
    if (!isOpen || !questions.length) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const currentQ = questions[currentIndex];
        if (!currentQ) return;
        if (customInput.trim()) {
          setAnswers((prev) => ({ ...prev, [currentQ.id]: customInput.trim() }));
          if (currentIndex < questions.length - 1) setCurrentIndex((p) => p + 1);
        } else if (answers[currentQ.id] && currentIndex < questions.length - 1) {
          setCurrentIndex((p) => p + 1);
        }
        return;
      }

      if (['1', '2', '3', '4'].includes(e.key) && document.activeElement?.tagName !== 'INPUT') {
        const optionIdx = parseInt(e.key, 10) - 1;
        const currentQ = questions[currentIndex];
        if (currentQ?.options?.[optionIdx]) {
          e.preventDefault();
          setAnswers((prev) => ({ ...prev, [currentQ.id]: currentQ.options[optionIdx].value }));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentIndex, answers, customInput, questions]);

  if (!questions || questions.length === 0) return null;

  const currentQ = questions[currentIndex] || questions[0];
  const totalQuestions = questions.length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const selectedAnswer = answers[currentQ.id];

  const handleSelectOption = (val) => {
    setAnswers((prev) => ({ ...prev, [currentQ.id]: val }));
  };

  const advanceNext = () => {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      triggerDeliberativePass();
    }
  };

  const advancePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const triggerDeliberativePass = async () => {
    setIsDeliberating(true);
    try {
      if (onCompleteDeliberation) {
        await onCompleteDeliberation(answers);
      }
      onClose();
    } catch (err) {
      console.error('[Socratic] Deliberative pass error:', err);
    } finally {
      setIsDeliberating(false);
    }
  };

  const CategoryIcon = CATEGORY_META[currentQ.category]?.icon || HelpCircle;
  const categoryMeta = CATEGORY_META[currentQ.category] || {
    label: currentQ.category || 'Domain',
    color: 'text-amber-800',
    bg: 'bg-amber-50 border-amber-200',
  };

  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="10-Question Dynamic Socratic Engine"
      subtitle="Multi-agent pre-flight inquiry • Expander, Strategist & Challenger Swarm"
      icon={<Brain className="h-4 w-4" />}
      badge={detectedArchetype}
      maxWidth="max-w-2xl"
    >
      {/* Progress Bar Strip */}
      <div className="w-full bg-surface-container h-1.5 overflow-hidden">
        <div
          className="h-full bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Step Indicator & Category Pill */}
      <div className="flex items-center justify-between px-6 pt-4 pb-1 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono-code font-semibold border ${categoryMeta.bg} ${categoryMeta.color}`}>
            <CategoryIcon className="w-3.5 h-3.5" />
            <span>{categoryMeta.label}</span>
          </span>
          <span className="text-xs font-mono-code tabular-nums text-secondary">
            Question <span className="text-on-background font-bold">{currentIndex + 1}</span> of {totalQuestions}
          </span>
        </div>

        {/* Quick jump step dots */}
        <div className="flex items-center gap-1.5">
          {questions.map((q, idx) => {
            const isAnswered = !!answers[q.id];
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Question ${idx + 1}`}
                className={`w-2.5 h-2.5 rounded-full transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-primary ring-2 ring-primary/25'
                    : isAnswered
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-museum-gray hover:bg-outline'
                }`}
                title={`Question ${idx + 1}: ${isAnswered ? 'Answered' : 'Pending'}`}
              />
            );
          })}
        </div>
      </div>

      {/* Main Question Card */}
      <div className="px-6 py-4 min-h-[300px] flex flex-col justify-between">
        <div key={currentQ.id}>
          <h2 className="font-display-xl text-base font-bold text-on-background mb-2 leading-snug">
            {currentQ.question}
          </h2>
          {currentQ.reasoning && (
            <p className="font-body-md text-xs text-secondary mb-4 leading-relaxed bg-surface-container p-2.5 rounded-xl border border-museum-gray">
              <span className="text-primary font-semibold mr-1">Reasoning:</span>
              {currentQ.reasoning}
            </p>
          )}

          {/* Predefined Options Grid */}
          <div className="space-y-2 mb-4">
            {currentQ.options?.map((opt, oIdx) => {
              const isSelected = selectedAnswer === opt.value;
              return (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => handleSelectOption(opt.value)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer group ${
                    isSelected
                      ? 'bg-primary/8 border-primary text-on-background shadow-2xs'
                      : 'bg-surface-container-lowest border-museum-gray text-secondary hover:border-on-background/30 hover:bg-surface-container/60'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-mono-code font-bold mt-0.5 border ${
                      isSelected
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-container text-secondary border-museum-gray'
                    }`}
                  >
                    {oIdx + 1}
                  </span>
                  <div className="flex-1">
                    <div className="font-body-md text-xs font-semibold text-on-background flex items-center justify-between">
                      <span>{opt.label}</span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-primary" />}
                    </div>
                    <p className="font-body-md text-[11px] text-secondary mt-0.5 leading-relaxed">
                      {opt.value}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Answer Input */}
          <div>
            <input
              type="text"
              placeholder="Atau ketik batasan arsitektur spesifik..."
              value={customInput}
              onChange={(e) => {
                setCustomInput(e.target.value);
                if (e.target.value.trim()) {
                  handleSelectOption(e.target.value.trim());
                }
              }}
              className="w-full bg-surface-container-lowest border border-museum-gray rounded-xl px-3.5 py-2.5 text-base sm:text-xs font-body-md text-on-background placeholder:text-secondary/60 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors"
            />
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-4 mt-4 border-t border-museum-gray flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-secondary font-body-md">
            <Keyboard className="w-3.5 h-3.5 text-primary" />
            <span>
              Tekan <kbd className="px-1.5 py-0.5 rounded bg-surface-container text-on-background border border-museum-gray font-mono-code font-semibold">Enter ↵</kbd> untuk lanjut
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={advancePrev}
              disabled={currentIndex === 0}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-museum-gray text-xs font-body-md font-medium text-secondary hover:bg-surface-container hover:text-on-background disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={advanceNext}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-accent text-white text-xs font-body-md font-semibold transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={triggerDeliberativePass}
                disabled={isDeliberating}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-accent text-white text-xs font-body-md font-semibold transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isDeliberating ? 'Deliberating Swarm...' : 'Complete Deliberation (10/10)'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </StudioDialog>
  );
}
