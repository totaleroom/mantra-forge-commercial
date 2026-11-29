import React, { useState } from 'react';
import { C } from '../data/configConstants';
import {
  INTENT_PERSONAS,
  questionsForPersona,
} from '../data/intentCaptureQuestions';
import { saveIntentProfile } from '../lib/intentApi';

/**
 * Post-tour onboarding: explicit intent capture — no inferred answers.
 */
export default function OnboardingIntentWizard({ onComplete }) {
  const [step, setStep] = useState(0); // 0 = persona, 1+ = questions
  const [persona, setPersona] = useState('');
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const questions = persona ? questionsForPersona(persona) : [];
  const questionIndex = step - 1;
  const currentQuestion = questions[questionIndex];
  const totalSteps = 1 + questions.length;

  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const canAdvance =
    step === 0
      ? !!persona
      : !currentQuestion?.required || (answers[currentQuestion.id] || '').trim().length > 0;

  const finish = async () => {
    setSaving(true);
    setError('');
    try {
      const goals = answers.primary_goal || '';
      await saveIntentProfile({
        persona,
        answers,
        goals,
        completed: true,
      });
      try {
        localStorage.setItem('mantra_intent_wizard_done', '1');
      } catch {}
      onComplete?.({ persona, answers });
    } catch (err) {
      setError(err.message || 'Could not save your answers');
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (step === 0) {
      setStep(1);
      return;
    }
    if (questionIndex < questions.length - 1) {
      setStep((s) => s + 1);
      return;
    }
    await finish();
  };

  const handleSkip = () => {
    try {
      localStorage.setItem('mantra_intent_wizard_done', '1');
    } catch {}
    onComplete?.(null);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 480,
          width: '100%',
          background: C.white,
          borderRadius: 14,
          padding: 24,
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
          fontFamily: C.body,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: C.orange,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Step {step + 1} of {totalSteps} — Your goals
        </div>

        {step === 0 ? (
          <>
            <h2 style={{ fontFamily: C.head, fontSize: 20, color: C.navy, margin: '8px 0' }}>
              What brings you to Mantra Forge?
            </h2>
            <p style={{ fontSize: 12, color: C.onSurfVar, marginBottom: 16, lineHeight: 1.5 }}>
              We ask directly so we do not guess your intent from heuristics alone.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {INTENT_PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPersona(p.id)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: `2px solid ${persona === p.id ? C.orange : C.outlineVar}`,
                    background: persona === p.id ? 'rgba(255,68,0,0.06)' : C.white,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13, color: C.navy }}>{p.label}</div>
                  <div style={{ fontSize: 11, color: C.onSurfVar, marginTop: 4 }}>{p.description}</div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 style={{ fontFamily: C.head, fontSize: 18, color: C.navy, margin: '8px 0' }}>
              {currentQuestion.label}
            </h2>
            <textarea
              value={answers[currentQuestion.id] || ''}
              onChange={(e) => setAnswer(currentQuestion.id, e.target.value)}
              placeholder={currentQuestion.placeholder}
              rows={4}
              style={{
                width: '100%',
                fontFamily: C.body,
                fontSize: 13,
                padding: 12,
                borderRadius: 8,
                border: `1px solid ${C.outlineVar}`,
                resize: 'vertical',
                boxSizing: 'border-box',
              }}
            />
          </>
        )}

        {error && (
          <p style={{ color: C.red, fontSize: 12, marginTop: 12 }}>{error}</p>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 20 }}>
          <button
            type="button"
            onClick={handleSkip}
            style={{ background: 'none', border: 'none', color: C.outline, cursor: 'pointer', fontSize: 12 }}
          >
            Skip for now
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: `1px solid ${C.outlineVar}`,
                  background: C.white,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                Back
              </button>
            )}
            <button
              type="button"
              disabled={!canAdvance || saving}
              onClick={handleNext}
              style={{
                padding: '8px 20px',
                borderRadius: 8,
                border: 'none',
                background: canAdvance && !saving ? C.orange : C.outlineVar,
                color: '#fff',
                cursor: canAdvance && !saving ? 'pointer' : 'not-allowed',
                fontWeight: 600,
                fontSize: 12,
              }}
            >
              {saving
                ? 'Saving…'
                : questionIndex === questions.length - 1 && step > 0
                  ? 'Save & continue'
                  : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
