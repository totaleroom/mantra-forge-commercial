import React from 'react';
import { C } from '../data/configConstants';
import { Sparkles } from 'lucide-react';
import { FORGE_HOME_COPY } from '../data/forgeHomeCopy';

/**
 * Surfaces directive clarity score and nudges user toward Ayu probing.
 * Ayu entry is consolidated in StackCustomizer — this banner focuses on local directive hints.
 */
export default function DirectiveClarityBanner({
  clarity,
  canAyuArchitect = false,
  onAppendHint,
  expansionModes = [],
  onApplyExpansion,
  compact = false,
}) {
  if (!clarity || clarity.level === 'empty') return null;

  const topGaps = clarity.gaps?.slice(0, 3) || [];
  const checks = clarity.checks || [];
  const barColor = clarity.level === 'vague' ? C.orange : clarity.level === 'partial' ? C.outline : C.green;

  if (compact) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 10px',
          borderRadius: 8,
          background: C.surfLow,
          border: `1px solid ${C.outlineVar}`,
          fontSize: 9.5,
          color: C.onSurfVar,
          lineHeight: 1.35,
        }}
      >
        <span style={{ fontWeight: 700, color: barColor }}>{clarity.score}%</span>
        <span style={{ flex: 1 }}>{clarity.summary}</span>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: 10,
        background: C.surfLow,
        border: `1px solid ${C.outlineVar}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={14} color={C.orange} />
          <span style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>Directive clarity</span>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color: barColor }}>{clarity.score}%</span>
      </div>

      <div style={{ width: '100%', height: 4, background: 'rgba(0,0,0,0.06)', borderRadius: 2, overflow: 'hidden' }}>
        <div
          style={{
            width: `${clarity.score}%`,
            height: '100%',
            background: barColor,
            transition: 'width 0.4s ease',
          }}
        />
      </div>

      <p style={{ margin: 0, fontSize: 10, color: C.onSurfVar, lineHeight: 1.4 }}>{clarity.summary}</p>

      {checks.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: 6,
        }}>
          {checks.map((check) => (
            <button
              key={check.id}
              type="button"
              onClick={() => !check.satisfied && onAppendHint?.(check.hint)}
              title={check.satisfied ? `${check.label} is covered` : `Add: ${check.hint}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 7px',
                borderRadius: 7,
                border: `1px solid ${check.satisfied ? C.green : C.outlineVar}33`,
                background: check.satisfied ? 'rgba(52,168,83,0.06)' : C.white,
                color: check.satisfied ? C.green : C.onSurfVar,
                cursor: !check.satisfied && onAppendHint ? 'pointer' : 'default',
                fontSize: 9,
                textAlign: 'left',
              }}
            >
              <span style={{ fontWeight: 800 }}>{check.satisfied ? '✓' : '+'}</span>
              <span style={{ fontWeight: 600 }}>{check.label}</span>
            </button>
          ))}
        </div>
      )}

      {topGaps.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {topGaps.map((gap) => (
            <button
              key={gap.id}
              type="button"
              onClick={() => onAppendHint?.(gap.hint)}
              title={`Add: ${gap.hint}`}
              style={{
                fontSize: 9,
                padding: '4px 8px',
                borderRadius: 9999,
                border: `1px dashed ${C.outlineVar}`,
                background: C.white,
                color: C.onSurfVar,
                cursor: onAppendHint ? 'pointer' : 'default',
              }}
            >
              + {gap.label}
            </button>
          ))}
        </div>
      )}

      {expansionModes.length > 0 && onApplyExpansion && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: C.outline, letterSpacing: '0.06em' }}>
            EXPAND DIRECTIVES AS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 6 }}>
            {expansionModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onApplyExpansion(mode.id)}
                title={mode.description}
                style={{
                  padding: '7px 8px',
                  borderRadius: 8,
                  border: `1px solid ${C.outlineVar}`,
                  background: C.white,
                  color: C.navy,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontSize: 9.5, fontWeight: 800 }}>{mode.label}</div>
                <div style={{ fontSize: 8.5, color: C.onSurfVar, marginTop: 2, lineHeight: 1.25 }}>
                  {mode.description}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {canAyuArchitect && clarity.shouldProbeAyu && (
        <p style={{ margin: 0, fontSize: 9.5, color: C.onSurfVar, lineHeight: 1.4 }}>
          {FORGE_HOME_COPY.ayuStepHint}
        </p>
      )}
    </div>
  );
}
