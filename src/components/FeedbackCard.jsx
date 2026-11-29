import React, { useState } from 'react';
import { C } from '../data/configConstants';
import { submitLearningFeedback } from '../lib/telemetryApi';

const SOURCES = [
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'post_generate', label: 'After generation' },
  { id: 'post_edit', label: 'After editing' },
  { id: 'chatbot', label: 'Chatbot' },
  { id: 'handover', label: 'Handover' },
  { id: 'feedback_card', label: 'General' },
];

/**
 * Lightweight feedback card — records explicit user guidance to LearningFeedback.
 */
export default function FeedbackCard({
  projectName = 'Mantra Forge',
  fileKey = 'workspace',
  defaultSource = 'feedback_card',
  onSubmitted,
  compact = false,
}) {
  const [open, setOpen] = useState(!compact);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [source, setSource] = useState(defaultSource);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!comment.trim() && rating === 0) {
      setError('Add a comment or rating');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await submitLearningFeedback({
        projectName,
        fileKey,
        rating: rating || null,
        comment: comment.trim(),
        source,
      });
      setDone(true);
      onSubmitted?.();
    } catch (err) {
      setError(err.message || 'Could not send feedback');
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div
        style={{
          padding: compact ? '8px 12px' : 16,
          borderRadius: 10,
          background: 'rgba(34,197,94,0.08)',
          border: `1px solid ${C.vGreen}44`,
          fontSize: 12,
          color: C.navy,
        }}
      >
        Thanks — your feedback is saved and will improve future packs.
      </div>
    );
  }

  if (compact && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          fontSize: 11,
          padding: '6px 12px',
          borderRadius: 8,
          border: `1px solid ${C.outlineVar}`,
          background: C.white,
          cursor: 'pointer',
          color: C.onSurfVar,
        }}
      >
        Share feedback
      </button>
    );
  }

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 12,
        border: `1px solid ${C.outlineVar}`,
        background: C.white,
        fontFamily: C.body,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: C.orange, marginBottom: 6 }}>
        Your guidance
      </div>
      <p style={{ fontSize: 12, color: C.onSurfVar, margin: '0 0 12px', lineHeight: 1.45 }}>
        Tell us what you wanted — we record this verbatim, not inferred from heuristics.
      </p>

      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: `1px solid ${rating >= n ? C.orange : C.outlineVar}`,
              background: rating >= n ? 'rgba(255,68,0,0.12)' : C.white,
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            {n}
          </button>
        ))}
      </div>

      <select
        value={source}
        onChange={(e) => setSource(e.target.value)}
        style={{
          width: '100%',
          marginBottom: 8,
          padding: 8,
          borderRadius: 8,
          border: `1px solid ${C.outlineVar}`,
          fontSize: 12,
        }}
      >
        {SOURCES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="What should we have asked? What was wrong or missing?"
        rows={3}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: 10,
          borderRadius: 8,
          border: `1px solid ${C.outlineVar}`,
          fontSize: 12,
          marginBottom: 8,
        }}
      />

      {error && <p style={{ color: C.red, fontSize: 11, margin: '0 0 8px' }}>{error}</p>}

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {compact && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{ fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', color: C.outline }}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          disabled={saving}
          onClick={submit}
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            border: 'none',
            background: C.orange,
            color: '#fff',
            fontWeight: 600,
            fontSize: 12,
            cursor: saving ? 'wait' : 'pointer',
          }}
        >
          {saving ? 'Sending…' : 'Submit'}
        </button>
      </div>
    </div>
  );
}
