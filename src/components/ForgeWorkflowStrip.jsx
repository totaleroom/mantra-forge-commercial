import React from 'react';
import { C } from '../data/configConstants';
import { FORGE_WORKFLOW_STEPS } from '../data/forgeWorkflowSteps';
import { Check } from 'lucide-react';

function stepIndex(id) {
  return FORGE_WORKFLOW_STEPS.findIndex((s) => s.id === id);
}

export default function ForgeWorkflowStrip({
  activeStep = 'directives',
  completed = {},
  isFree = false,
  hideTeamSteps = isFree,
  onStepHint,
}) {
  const activeIdx = stepIndex(activeStep);

  return (
    <div
      style={{
        background: C.surfLow,
        borderRadius: 10,
        padding: '10px 12px',
        border: `1px solid ${C.outlineVar}33`,
      }}
    >
      <div style={{ fontSize: 9, fontWeight: 700, color: C.outline, letterSpacing: '0.08em', marginBottom: 8 }}>
        YOUR WORKFLOW
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {FORGE_WORKFLOW_STEPS.map((step, idx) => {
          if (hideTeamSteps && step.teamOnly) return null;

          const done = Boolean(completed[step.id]);
          const active = step.id === activeStep;
          const upcoming = idx > activeIdx && !done;

          return (
            <button
              key={step.id}
              type="button"
              title={step.hint}
              onClick={() => onStepHint?.(step)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 9px',
                borderRadius: 9999,
                border: `1px solid ${active ? C.navy : done ? C.green : C.outlineVar}`,
                background: active ? C.surfLow : done ? 'rgba(52,168,83,0.08)' : C.white,
                color: active ? C.navy : done ? C.green : upcoming ? C.outline : C.navy,
                fontSize: 9.5,
                fontWeight: 700,
                cursor: onStepHint ? 'pointer' : 'default',
                opacity: upcoming ? 0.75 : 1,
              }}
            >
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 8,
                  background: done ? C.green : active ? C.navy : C.surfLow,
                  color: done || active ? '#fff' : C.outline,
                }}
              >
                {done ? <Check size={10} /> : idx + 1}
              </span>
              {step.label}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: 9.5, color: C.onSurfVar, margin: '8px 0 0', lineHeight: 1.4 }}>
        {FORGE_WORKFLOW_STEPS.find((s) => s.id === activeStep)?.hint}
      </p>
    </div>
  );
}
