import React, { Suspense, lazy } from 'react';
import { C, FILES_CORE } from '../../data/configConstants';

const CodeEditor = lazy(() => import('../CodeEditor'));

function EditorFallback() {
  return (
    <div style={{ padding: 16, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#888' }}>
      Loading editor…
    </div>
  );
}

/**
 * Horizontal split: primary file (editable) + pinned secondary file (read-only).
 */
export default function EditorSplitPane({
  primaryKey,
  secondaryKey,
  primaryContent,
  secondaryContent,
  isEditing,
  draftContent,
  onDraftChange,
  targetLine,
  splitRatio = 0.5,
  onCloseSecondary,
}) {
  const primaryFile = FILES_CORE.find((f) => f.key === primaryKey);
  const secondaryFile = FILES_CORE.find((f) => f.key === secondaryKey);

  if (!secondaryKey) {
    return isEditing ? (
      <Suspense fallback={<EditorFallback />}>
        <CodeEditor
          content={draftContent}
          filename={primaryFile?.fn}
          onChange={onDraftChange}
          targetLine={targetLine}
        />
      </Suspense>
    ) : (
      <pre
        style={{
          margin: 0,
          padding: '16px',
          fontFamily: C.mono,
          fontSize: 11,
          lineHeight: 1.85,
          color: C.onSurf,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {primaryContent}
      </pre>
    );
  }

  const leftPct = Math.round(splitRatio * 100);

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%', minHeight: 0 }}>
      <div style={{ width: `${leftPct}%`, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${C.outlineVar}`, minWidth: 0 }}>
        <div style={{ padding: '6px 12px', borderBottom: `1px solid ${C.outlineVar}`, background: C.surfHigh, fontFamily: C.mono, fontSize: 9, color: C.navy, display: 'flex', justifyContent: 'space-between' }}>
          <span>📌 {secondaryFile?.fn || secondaryKey}</span>
          <button type="button" onClick={onCloseSecondary} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: C.outline, fontSize: 14 }} title="Unpin split">×</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', background: C.surfLow }}>
          <pre style={{ margin: 0, padding: '16px', fontFamily: C.mono, fontSize: 11, lineHeight: 1.85, color: C.onSurf, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {secondaryContent || '(empty)'}
          </pre>
        </div>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{ padding: '6px 12px', borderBottom: `1px solid ${C.outlineVar}`, background: C.surfHigh, fontFamily: C.mono, fontSize: 9, color: C.navy }}>
          {primaryFile?.fn || primaryKey} {isEditing ? '(Editing)' : ''}
        </div>
        <div style={{ flex: 1, overflow: 'auto', background: isEditing ? '#1e1e1e' : C.surfLow }}>
          {isEditing ? (
            <Suspense fallback={<EditorFallback />}>
              <CodeEditor content={draftContent} filename={primaryFile?.fn} onChange={onDraftChange} targetLine={targetLine} />
            </Suspense>
          ) : (
            <pre style={{ margin: 0, padding: '16px', fontFamily: C.mono, fontSize: 11, lineHeight: 1.85, color: C.onSurf, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {primaryContent}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
