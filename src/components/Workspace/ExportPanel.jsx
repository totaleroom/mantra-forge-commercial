import React from 'react';
import { C } from '../../data/configConstants';

/**
 * Right-panel export mode — readiness summary and quick actions.
 */
export default function ExportPanel({
  exportReadiness,
  qualityGrade,
  zipping,
  onDownloadZip,
  onOpenGithub,
  onOpenConnect,
  onClose,
  isMaximized,
  onToggleMaximize,
}) {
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
          <div style={{ fontFamily: C.head, fontSize: 13, fontWeight: 700, color: C.navy }}>Export</div>
          <div style={{ fontSize: 10, color: C.outline, marginTop: 2 }}>ZIP, GitHub, IDE connect</div>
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

      <div style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {qualityGrade?.total > 0 && (
          <div style={{ padding: 12, borderRadius: 8, background: C.surfLow, border: `1px solid ${C.outlineVar}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>Pack quality</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.orange, marginTop: 4 }}>
              {qualityGrade.score}/100
            </div>
            <div style={{ fontSize: 10, color: C.outline }}>{qualityGrade.gradeLabel}</div>
          </div>
        )}

        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: exportReadiness?.canExport ? `${C.green}11` : `${C.red}11`,
            border: `1px solid ${exportReadiness?.canExport ? `${C.green}44` : `${C.red}44`}`,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: exportReadiness?.canExport ? C.green : C.red }}>
            {exportReadiness?.canExport ? 'Ready to export' : 'Fix issues before export'}
          </div>
          {exportReadiness?.warnings?.length > 0 && (
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 11, color: C.onSurfVar, lineHeight: 1.5 }}>
              {exportReadiness.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            className="product-btn product-btn--primary"
            onClick={onDownloadZip}
            disabled={zipping}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {zipping ? 'Compressing…' : '↓ Download ZIP'}
          </button>
          <button type="button" className="product-btn product-btn--accent" onClick={onOpenGithub} style={{ width: '100%' }}>
            Export to GitHub
          </button>
          <button type="button" className="product-btn" onClick={onOpenConnect} style={{ width: '100%' }}>
            Connect IDE (MCP)
          </button>
        </div>
      </div>
    </div>
  );
}
