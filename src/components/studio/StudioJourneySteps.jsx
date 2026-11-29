import React from 'react';
import { Check, Sparkles, Brain, Box, CheckSquare } from 'lucide-react';

export const JOURNEY_STEPS = [
  { key: 1, id: 'ide', label: 'Ide', desc: 'Intent & Archetype', icon: Sparkles },
  { key: 2, id: 'socratic', label: 'PRD & Grill', desc: 'Socratic Inquiry', icon: Brain },
  { key: 3, id: 'instabox', label: 'Live Mockup', desc: 'InstaBox Checkpoint', icon: Box },
  { key: 4, id: 'tasks', label: 'Agent Tasks', desc: 'Roadmap & Handoff', icon: CheckSquare },
];

export default function StudioJourneySteps({
  currentStep = 1,
  maxReachedStep = 1,
  onStepChange,
  compact = false,
  className = '',
}) {
  return (
    <nav aria-label="Journey Progress" className={`flex items-center ${className}`}>
      <ol className={`flex items-center ${compact ? 'gap-1 overflow-x-auto pb-0.5' : 'gap-1 sm:gap-2'}`}>
        {JOURNEY_STEPS.map((step, idx) => {
          const isDone = step.key < currentStep;
          const isActive = step.key === currentStep;
          const isClickable = step.key <= Math.max(currentStep, maxReachedStep);

          return (
            <li key={step.id} className="flex items-center shrink-0">
              <button
                type="button"
                disabled={!isClickable}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => isClickable && onStepChange?.(step.key)}
                className={`group flex items-center gap-1.5 ${compact ? 'px-2 py-1 min-h-[34px]' : 'px-2.5 py-1'} rounded-xl text-xs font-body-md transition-colors cursor-pointer ${
                  !isClickable ? 'opacity-40 cursor-not-allowed' : 'hover:bg-surface-container'
                } ${
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/30 font-semibold shadow-2xs'
                    : isDone
                    ? 'text-on-background/85 hover:text-on-background font-medium'
                    : 'text-secondary font-medium'
                }`}
                title={`Langkah ${step.key}: ${step.label} (${step.desc})`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-mono-code font-bold tabular-nums transition-colors ${
                    isDone
                      ? 'bg-primary text-white'
                      : isActive
                      ? 'border-2 border-primary text-primary bg-surface-container-lowest'
                      : 'border border-museum-gray text-secondary bg-surface-container'
                  }`}
                >
                  {isDone ? <Check className="size-3 stroke-[3]" /> : step.key}
                </span>

                <span
                  className={`text-xs tracking-tight leading-tight whitespace-nowrap ${
                    isActive ? 'text-primary' : isDone ? 'text-on-background' : 'text-secondary'
                  }`}
                >
                  {step.label}
                </span>
              </button>

              {idx < JOURNEY_STEPS.length - 1 && (
                <div
                  className={`mx-1 h-0.5 ${compact ? 'w-3' : 'w-4 sm:w-7'} shrink-0 rounded-full transition-colors ${
                    step.key < currentStep ? 'bg-primary' : 'bg-museum-gray/70'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
