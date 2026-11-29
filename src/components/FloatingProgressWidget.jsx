import React from 'react';
import { useGeneration } from '../context/GenerationContext';
import { C } from '../data/configConstants';

export default function FloatingProgressWidget({ onClick }) {
  const { isGenerating, progress, statusText } = useGeneration();

  if (!isGenerating) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="floating-progress-widget tap-target"
      aria-label="View generation progress"
      style={{
        background: C.white,
        border: `1px solid ${C.outlineVar}44`,
        borderRadius: 12,
        padding: '12px 16px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        cursor: 'pointer',
        transition: 'transform 0.2s',
        minWidth: 260,
      }}
    >
      <div style={{ position: 'relative', width: 28, height: 28 }} aria-hidden>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid transparent',
            borderTopColor: C.navy,
            animation: 'spin 0.9s linear infinite',
          }}
        />
      </div>

      <div style={{ flex: 1, textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, alignItems: 'flex-end' }}>
          <span style={{ fontFamily: C.head, fontSize: 11, fontWeight: 700, color: C.navy, textTransform: 'uppercase' }}>
            Forging
          </span>
          <span style={{ fontFamily: C.mono, fontSize: 10, fontWeight: 700, color: C.navy }}>{progress}%</span>
        </div>
        <div className="product-progress-track" style={{ marginBottom: 4 }}>
          <div className="product-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>
          {statusText || 'Initializing...'}
        </div>
      </div>
    </button>
  );
}
