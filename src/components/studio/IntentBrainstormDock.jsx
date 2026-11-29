import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Brain, CheckCircle2, ChevronDown, ChevronRight, Zap, ArrowRight, HelpCircle } from "lucide-react";

export function IntentBrainstormDock({
  prompt,
  onUpdatePrompt,
  options,
  onOptionsChange,
  onOpenDrawer,
}) {
  const [brainstorm, setBrainstorm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [answeredGrills, setAnsweredGrills] = useState({});
  const [appliedSpec, setAppliedSpec] = useState(false);
  const lastPromptRef = useRef("");
  const abortControllerRef = useRef(null);

  // Debounced multi-subagent brainstorming
  useEffect(() => {
    const trimmed = (prompt || "").trim();
    if (trimmed.length < 8) {
      return;
    }

    if (trimmed === lastPromptRef.current) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        lastPromptRef.current = trimmed;

        const res = await fetch("/api/agentic/brainstorm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: trimmed, options }),
          signal: abortController.signal,
        });

        if (!res.ok) throw new Error("Brainstorm failed");
        const data = await res.json();

        if (data.success) {
          setBrainstorm(data);
          // Proactive Stack Auto-Select: Apply recommended stack
          if (data.recommendedStack && onOptionsChange) {
            const merged = { ...options };
            let changed = false;
            for (const [k, v] of Object.entries(data.recommendedStack)) {
              if (v && merged[k] !== v) {
                merged[k] = v;
                changed = true;
              }
            }
            if (changed) {
              onOptionsChange(merged);
            }
          }
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.warn("[Brainstorm] Swarm error:", err);
        }
      } finally {
        setLoading(false);
      }
    }, 550);

    return () => {
      clearTimeout(timer);
      abortController.abort();
    };
  }, [prompt]);

  const trimmedPrompt = (prompt || "").trim();
  if (trimmedPrompt.length < 8 || (!brainstorm && !loading)) {
    return null;
  }

  const handleApplySpec = () => {
    if (!brainstorm?.refinedIntent) return;
    onUpdatePrompt(brainstorm.refinedIntent);
    setAppliedSpec(true);
  };

  const handleGrillOptionClick = (questionId, option) => {
    setAnsweredGrills((prev) => ({
      ...prev,
      [questionId]: option.label,
    }));

    // Fold the architectural decision into the active prompt
    const addition = ` [Constraint: ${option.value}]`;
    if (!prompt.includes(option.value)) {
      onUpdatePrompt(`${prompt.trim()}${addition}`);
    }
  };

  return (
    <div className="rounded-xl border border-museum-gray bg-surface-container-lowest shadow-2xs overflow-hidden min-w-0">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-container/40 border-b border-museum-gray/80">
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
            <Brain className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-body-md text-xs font-semibold text-on-background truncate">
                Swarm Suggestions
              </span>
              <span className="rounded-md bg-primary/10 border border-primary/20 px-1.5 py-0.5 text-[10px] font-mono-code font-semibold text-primary shrink-0">
                {loading ? "Analyzing" : brainstorm?.detectedArchetype || "Active"}
              </span>
            </div>
          </div>
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-secondary shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-secondary shrink-0" />
          )}
        </button>

        {brainstorm?.recommendedStack && onOpenDrawer && (
          <button
            type="button"
            onClick={onOpenDrawer}
            className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-body-md font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors border border-emerald-200 cursor-pointer shrink-0"
          >
            <Zap className="h-3 w-3" />
            <span>Auto Stack</span>
          </button>
        )}
      </div>

      {isExpanded && (
        <div className="p-3 space-y-2.5 max-h-60 overflow-y-auto overflow-x-hidden product-scroll min-w-0">
          {brainstorm?.proactiveInsights?.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {brainstorm.proactiveInsights.map((insight, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-1.5 rounded-lg bg-surface-container px-2.5 py-1.5 text-[11px] font-body-md text-on-surface-variant border border-museum-gray min-w-0 break-words"
                >
                  <span className="text-primary font-bold shrink-0">•</span>
                  <span className="min-w-0 break-words">{insight}</span>
                </div>
              ))}
            </div>
          )}

          {(brainstorm?.refinedIntent || brainstorm?.enhancedSpec) && (
            <div className="rounded-xl border border-museum-gray bg-surface-container/60 p-2.5 space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-body-md font-semibold text-on-background flex items-center gap-1.5 truncate">
                  <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="truncate">Ringkasan Intent</span>
                </span>
                <button
                  type="button"
                  onClick={handleApplySpec}
                  disabled={appliedSpec}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-body-md font-semibold transition-colors cursor-pointer shrink-0 ${
                    appliedSpec
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-primary text-white hover:bg-primary-accent"
                  }`}
                >
                  {appliedSpec ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Diterapkan</span>
                    </>
                  ) : (
                    <>
                      <span>Terapkan</span>
                      <ArrowRight className="h-3 w-3" />
                    </>
                  )}
                </button>
              </div>
              {brainstorm?.refinedIntent && (
                <p className="font-body-md text-[11px] text-secondary line-clamp-2 leading-relaxed break-words">
                  {brainstorm.refinedIntent}
                </p>
              )}
              {brainstorm?.enhancedSpec && (
                <div className="rounded-lg border border-museum-gray bg-surface-container-lowest p-2 text-[11px] font-body-md text-on-surface-variant whitespace-pre-line max-h-20 overflow-y-auto product-scroll break-words">
                  {typeof brainstorm.enhancedSpec === "string"
                    ? brainstorm.enhancedSpec
                    : JSON.stringify(brainstorm.enhancedSpec, null, 2)}
                </div>
              )}
            </div>
          )}

          {brainstorm?.grillQuestions?.length > 0 && (
            <div className="space-y-2 border-t border-museum-gray/80 pt-2">
              <div className="flex items-center gap-1.5 text-[11px] font-body-md font-semibold text-amber-800">
                <HelpCircle className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <span>Pertanyaan Cepat</span>
              </div>

              <div className="flex flex-col gap-2">
                {brainstorm.grillQuestions.map((q) => {
                  const selectedAnswer = answeredGrills[q.id];
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-museum-gray bg-surface-container-lowest p-2.5 text-[11px] min-w-0"
                    >
                      <p className="font-body-md font-semibold text-on-background mb-1.5 break-words">{q.question}</p>
                      <div className="flex flex-wrap gap-1">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = selectedAnswer === opt.label;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => handleGrillOptionClick(q.id, opt)}
                              title={opt.value}
                              className={`rounded-lg px-2 py-1 text-[11px] font-body-md font-medium transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                                  : "bg-surface-container text-secondary hover:bg-surface-container-high hover:text-on-background border border-museum-gray"
                              }`}
                            >
                              {isSelected && <CheckCircle2 className="inline mr-1 h-2.5 w-2.5 text-emerald-700" />}
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
