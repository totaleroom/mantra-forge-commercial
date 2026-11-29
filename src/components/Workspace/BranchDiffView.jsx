import React, { useMemo } from 'react';
import { C } from '../../data/configConstants';
import { computeLineDiff } from '../../lib/branchDiff';

/**
 * Unified line diff for branch compare (replaces dual pre blocks).
 */
export default function BranchDiffView({
  leftLabel,
  rightLabel,
  leftText,
  rightText,
}) {
  const { rows, stats } = useMemo(
    () => computeLineDiff(leftText, rightText),
    [leftText, rightText],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div
        style={{
          padding: '6px 12px',
          borderBottom: `1px solid ${C.outlineVar}`,
          background: C.surfHigh,
          fontFamily: C.mono,
          fontSize: 9,
          color: C.outline,
          display: 'flex',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <span>🌿 {leftLabel}</span>
        <span>↔</span>
        <span>🌿 {rightLabel}</span>
        <span style={{ marginLeft: 'auto' }}>
          +{stats.added} −{stats.removed} ~{stats.changed}
        </span>
      </div>
      <div style={{ flex: 1, overflow: 'auto', background: '#1e1e1e', fontFamily: C.mono, fontSize: 11, lineHeight: 1.65 }}>
        {rows.map((row, idx) => {
          const bg =
            row.type === 'add' ? 'rgba(52, 168, 83, 0.18)'
              : row.type === 'remove' ? 'rgba(234, 67, 53, 0.18)'
                : row.type === 'change' ? 'rgba(251, 188, 5, 0.15)'
                  : 'transparent';
          const prefix =
            row.type === 'add' ? '+' : row.type === 'remove' ? '−' : row.type === 'change' ? '~' : ' ';
          const text = row.rightLine ?? row.leftLine ?? '';
          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                gap: 8,
                padding: '0 8px',
                background: bg,
                color: row.type === 'same' ? '#9aa0a6' : '#e8eaed',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              <span style={{ width: 36, flexShrink: 0, color: '#6b7280', textAlign: 'right', userSelect: 'none' }}>
                {row.rightNum ?? row.leftNum ?? ''}
              </span>
              <span style={{ width: 12, flexShrink: 0, color: row.type === 'add' ? '#34A853' : row.type === 'remove' ? '#EA4335' : '#FBBC05' }}>
                {prefix}
              </span>
              <span style={{ flex: 1 }}>{text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
