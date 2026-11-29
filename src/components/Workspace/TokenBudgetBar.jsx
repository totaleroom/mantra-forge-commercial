import React from 'react';
import { C } from '../../data/configConstants';
import { formatTokenCount } from '../../lib/tokenEstimate';

/**
 * Context budget indicator above chat input (Dyad TokenBar pattern).
 */
export default function TokenBudgetBar({
  fileCount,
  totalTokens,
  activeFileName,
  activeFileTokens,
  rtkEnabled,
}) {
  const budget = 100_000;
  const pct = Math.min(100, Math.round((totalTokens / budget) * 100));
  const barColor = pct >= 85 ? C.red : pct >= 60 ? '#FBBC05' : C.green;

  return (
    <div
      className="token-budget-bar"
      style={{
        padding: '8px 12px',
        borderTop: `1px solid ${C.outlineVar}`,
        background: C.surfLow,
        flexShrink: 0,
      }}
      title={`Estimated context sent to AI on each message (${rtkEnabled ? 'RTK compression on' : 'full files'})`}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          fontFamily: C.mono,
          fontSize: 10,
          color: C.outline,
          marginBottom: 6,
        }}
      >
        <span>
          {fileCount} file{fileCount !== 1 ? 's' : ''} in context · {formatTokenCount(totalTokens)} tokens
          {rtkEnabled ? ' · RTK' : ''}
        </span>
        <span style={{ color: barColor, fontWeight: 600 }}>{pct}% of 100k</span>
      </div>
      <div
        style={{
          height: 3,
          borderRadius: 2,
          background: `${C.outlineVar}44`,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: barColor,
            transition: 'width 0.25s ease',
          }}
        />
      </div>
      {activeFileName && (
        <div style={{ marginTop: 6, fontSize: 9.5, color: C.onSurfVar, fontFamily: C.mono }}>
          Active: {activeFileName} ({formatTokenCount(activeFileTokens)} tokens)
        </div>
      )}
    </div>
  );
}
