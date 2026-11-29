import React, { useState, useEffect } from 'react';
import { C } from '../data/configConstants';

const STEPS = [
  {
    title: 'Describe your product',
    body: 'Write your idea in plain language. Mantra turns it into agent-ready specs and a runnable scaffold.',
  },
  {
    title: 'Pick your stack',
    body: 'Use AI Pick or parameter pills. The Context Files Map shows exactly what will be generated.',
  },
  {
    title: 'Export to your IDE',
    body: 'Download a ZIP with AGENT_HANDOFF.md, .agent/ knowledge, and npm run dev boilerplate for Cursor or Windsurf.',
  },
];

export default function FirstRunTour({ onDone }) {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem('mantra_forge_tour_done')) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const finish = () => {
    try {
      localStorage.setItem('mantra_forge_tour_done', '1');
    } catch {}
    setVisible(false);
    onDone?.();
  };

  const current = STEPS[step];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 420,
          width: '100%',
          background: C.white,
          borderRadius: 14,
          padding: 24,
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
          fontFamily: C.body,
        }}
      >
        <div style={{ fontSize: 10, fontWeight: 700, color: C.orange, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          Step {step + 1} of {STEPS.length}
        </div>
        <h2 style={{ fontFamily: C.head, fontSize: 20, color: C.navy, margin: '8px 0' }}>{current.title}</h2>
        <p style={{ fontSize: 13, color: C.onSurfVar, lineHeight: 1.55, marginBottom: 20 }}>{current.body}</p>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <button
            type="button"
            onClick={finish}
            style={{ background: 'none', border: 'none', color: C.outline, cursor: 'pointer', fontSize: 12 }}
          >
            Skip tour
          </button>
          <button
            type="button"
            onClick={() => (step < STEPS.length - 1 ? setStep((s) => s + 1) : finish())}
            style={{
              padding: '8px 18px',
              background: C.orange,
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 600,
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            {step < STEPS.length - 1 ? 'Next' : 'Get started'}
          </button>
        </div>
      </div>
    </div>
  );
}
