import React from 'react';
import { C, FILES_CORE } from '../../data/configConstants';
import { getValidationSummary } from '../../lib/validator';
import { resolveValidationNavigation } from '../../lib/workspaceCommands';

/**
 * Right-panel validation mode (Dyad "problems" mode analogue).
 */
export default function ValidatePanel({
  validation,
  exportReadiness,
  qualityGrade,
  onClose,
  isMaximized,
  onToggleMaximize,
  onNavigateToIssue,
}) {
  const summary = validation ? getValidationSummary(validation) : qualityGrade;
  const entries = validation ? Object.entries(validation) : [];

  return (
    <div
      className="result-aux-panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        background: C.white,
        borderLeft: `1px solid ${C.outlineVar}`,
        height: '100%',
        minWidth: 0,
      }}
    >
      <div
        style={{
          padding: '10px 14px',
          borderBottom: `1px solid ${C.outlineVar}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ fontFamily: C.head, fontSize: 13, fontWeight: 700, color: C.navy }}>Validation</div>
          <div style={{ fontSize: 10, color: C.outline, marginTop: 2 }}>
            {summary?.score != null ? `${summary.score}/100 · ${summary.gradeLabel}` : 'Pack checks'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="product-btn product-btn--icon" onClick={onToggleMaximize} title="Maximize">
            {isMaximized ? '⊟' : '⊞'}
          </button>
          <button type="button" className="product-btn product-btn--icon" onClick={onClose} title="Close">
            ×
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 14 }}>
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            marginBottom: 12,
            background: exportReadiness?.canExport ? `${C.green}11` : `${C.red}11`,
            border: `1px solid ${exportReadiness?.canExport ? `${C.green}44` : `${C.red}44`}`,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: exportReadiness?.canExport ? C.green : C.red }}>
            {exportReadiness?.canExport ? '✓ Export ready' : '⚠ Export blocked'}
          </div>
          {exportReadiness?.warnings?.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 11, color: C.onSurfVar, lineHeight: 1.5 }}>
              {exportReadiness.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>

        {entries.length === 0 ? (
          <p style={{ fontSize: 12, color: C.outline }}>No per-file validation data for this pack.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {entries.map(([key, check]) => (
              <div
                key={key}
                role={onNavigateToIssue ? 'button' : undefined}
                tabIndex={onNavigateToIssue ? 0 : undefined}
                onClick={() => onNavigateToIssue?.(key)}
                onKeyDown={(e) => {
                  if (onNavigateToIssue && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onNavigateToIssue(key);
                  }
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: `1px solid ${C.outlineVar}`,
                  background: C.surfLow,
                  cursor: onNavigateToIssue ? 'pointer' : 'default',
                }}
                className={onNavigateToIssue ? 'hv-lift' : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background:
                        check.status === 'pass' ? C.green : check.status === 'warn' ? '#FBBC05' : C.red,
                    }}
                  />
                  <span style={{ fontFamily: C.mono, fontSize: 11, fontWeight: 700, color: C.navy }}>
                    {FILES_CORE.find((f) => f.key === key)?.fn || key}
                  </span>
                </div>
                {check.checks?.map((c) => (
                  <div
                    key={c.name}
                    role={onNavigateToIssue && !c.passed ? 'button' : undefined}
                    onClick={(e) => {
                      if (!c.passed && onNavigateToIssue) {
                        e.stopPropagation();
                        const nav = resolveValidationNavigation(key, c.name);
                        onNavigateToIssue(nav.fileKey, nav.line);
                      }
                    }}
                    style={{
                      fontSize: 10,
                      color: C.outline,
                      marginLeft: 16,
                      lineHeight: 1.45,
                      cursor: !c.passed && onNavigateToIssue ? 'pointer' : 'inherit',
                    }}
                  >
                    {c.passed ? '✓' : '✗'} {c.name}: {c.detail}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
