import React, { useState } from 'react';
import { Check, Loader2, AlertCircle, Circle, ChevronDown, ChevronRight, Activity, Terminal } from 'lucide-react';
import { PIPELINE_STEPS } from '../../data/studioV2Constants';

export default function AgentTreeStatus({
  currentPhase = 'idle', // 'idle' | 'planning' | 'scaffolding' | 'verifying' | 'running' | 'error'
  stepTimes = {},
  logs = [],
  errorMessage = null,
}) {
  const [isTreeExpanded, setIsTreeExpanded] = useState(true);
  const [expandedStep, setExpandedStep] = useState(null);

  // Compute status for each step based on currentPhase
  const phaseOrder = ['planning', 'scaffolding', 'verifying', 'running'];
  const currentPhaseIndex = phaseOrder.indexOf(currentPhase);

  const getStepState = (stepKey) => {
    if (currentPhase === 'error') {
      const stepIndex = phaseOrder.indexOf(stepKey);
      if (stepIndex < currentPhaseIndex) return 'completed';
      if (stepIndex === currentPhaseIndex) return 'error';
      return 'idle';
    }
    if (currentPhase === 'idle') return 'idle';
    if (currentPhase === 'running') return 'completed';

    const stepIndex = phaseOrder.indexOf(stepKey);
    if (stepIndex < currentPhaseIndex) return 'completed';
    if (stepIndex === currentPhaseIndex) return 'active';
    return 'idle';
  };

  const toggleStepAccordion = (key) => {
    setExpandedStep((prev) => (prev === key ? null : key));
  };

  const isActivePhase = currentPhase !== 'idle' && currentPhase !== 'error' && currentPhase !== 'running';

  return (
    <div className="w-full bg-surface-container-lowest border border-museum-gray rounded-xl overflow-hidden shadow-2xs min-w-0">
      {/* Header */}
      <button
        type="button"
        onClick={() => setIsTreeExpanded(!isTreeExpanded)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-surface-container/60 border-b border-museum-gray cursor-pointer select-none hover:bg-surface-container transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Activity className={`w-4 h-4 text-primary shrink-0 ${isActivePhase ? 'animate-pulse' : ''}`} />
          <span className="text-xs font-body-md font-semibold text-on-background truncate">
            Build Pipeline
          </span>
          <span className="text-[10px] font-mono-code px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold shrink-0">
            {currentPhase === 'running' ? 'LIVE' : currentPhase.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isTreeExpanded ? (
            <ChevronDown className="w-4 h-4 text-secondary" />
          ) : (
            <ChevronRight className="w-4 h-4 text-secondary" />
          )}
        </div>
      </button>

      {/* Pipeline Tree Content */}
      {isTreeExpanded && (
        <div className="p-3 space-y-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const state = getStepState(step.key);
            const recordedDuration = stepTimes[step.key] || (state === 'completed' ? step.durationDefault : null);
            const isAccordionOpen = expandedStep === step.key;

            return (
              <div
                key={step.key}
                className={`relative rounded-xl border transition-colors ${
                  state === 'active'
                    ? 'border-primary/60 bg-primary/5'
                    : state === 'completed'
                    ? 'border-museum-gray bg-surface-container-lowest'
                    : state === 'error'
                    ? 'border-error/40 bg-error-container/20'
                    : 'border-museum-gray/60 bg-surface/40 opacity-75'
                }`}
              >
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div className="absolute left-[18px] top-[32px] bottom-[-12px] w-[1.5px] bg-museum-gray pointer-events-none z-0" />
                )}

                <button
                  type="button"
                  onClick={() => toggleStepAccordion(step.key)}
                  className="w-full flex items-center justify-between gap-2 p-2.5 text-left cursor-pointer z-10 relative"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="shrink-0 flex items-center justify-center w-5 h-5">
                      {state === 'completed' && (
                        <div className="w-5 h-5 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-700">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </div>
                      )}
                      {state === 'active' && (
                        <Loader2 className="w-4 h-4 text-primary animate-spin" />
                      )}
                      {state === 'error' && (
                        <AlertCircle className="w-4 h-4 text-error" />
                      )}
                      {state === 'idle' && (
                        <Circle className="w-3.5 h-3.5 text-secondary/40" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-body-md font-semibold text-on-background truncate">
                        {step.label}
                      </div>
                      <p className="text-[11px] font-body-md text-secondary truncate">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  {/* Fixed-width status/duration slot prevents horizontal shift */}
                  <div className="shrink-0 w-[68px] text-right">
                    {state === 'active' ? (
                      <span className="inline-block text-[10px] text-primary font-mono-code font-semibold">
                        Running
                      </span>
                    ) : recordedDuration ? (
                      <span className="inline-block font-mono-code tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-surface-container text-secondary border border-museum-gray font-medium">
                        {recordedDuration}
                      </span>
                    ) : null}
                  </div>
                </button>

                {isAccordionOpen && (
                  <div className="px-3 pb-2.5 pt-1 text-[11px] font-body-md text-secondary border-t border-museum-gray/60 mt-1">
                    <div className="space-y-1 bg-surface-container/60 p-2 rounded-lg border border-museum-gray/80">
                      <div className="text-primary flex items-center gap-1.5 font-semibold">
                        <Terminal className="w-3 h-3" />
                        <span>Details</span>
                      </div>
                      {step.key === 'planning' && (
                        <>
                          <div>• Menyusun topologi node arsitektur</div>
                          <div>• Menghasilkan entitas & kontrak REST</div>
                        </>
                      )}
                      {step.key === 'scaffolding' && (
                        <>
                          <div>• Menulis package.json & server entry</div>
                          <div>• Menyiapkan komponen UI React</div>
                        </>
                      )}
                      {step.key === 'verifying' && (
                        <>
                          <div>• Memeriksa AST & export modul</div>
                          <div>• Menguji endpoint health 200 OK</div>
                        </>
                      )}
                      {step.key === 'running' && (
                        <>
                          <div>• Sandbox InstaBox aktif</div>
                          <div>• Preview siap digunakan</div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {errorMessage && (
            <div className="p-2.5 rounded-lg border border-error/30 bg-error-container/20 text-error text-xs font-body-md flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-error mt-0.5" />
              <span className="break-words min-w-0">{errorMessage}</span>
            </div>
          )}

          {logs.length > 0 && (
            <div className="pt-2 border-t border-museum-gray/60 text-[11px] font-mono-code tabular-nums text-secondary">
              {logs.length} log
            </div>
          )}
        </div>
      )}
    </div>
  );
}
