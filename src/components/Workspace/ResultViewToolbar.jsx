import React, { useState, useRef, useEffect } from 'react';
import { C } from '../../data/configConstants';
import { MoreHorizontal } from 'lucide-react';
import { useLayoutProfile } from '../../hooks/useBreakpoint';

/**
 * Pack workspace top toolbar — primary actions visible, overflow on mobile/tablet.
 */
export default function ResultViewToolbar({
  pack,
  activeBranch,
  isRenaming,
  setIsRenaming,
  tempProjectName,
  setTempProjectName,
  handleRenameProject,
  snapshots,
  setShowTimeline,
  takeSnapshot,
  copied,
  copy,
  f,
  dlFile,
  isEditing,
  draftContent,
  content,
  exportReadiness,
  qualityGrade,
  zipping,
  handleDownloadZip,
  setShowGithubModal,
  setShowConnectModal,
  rightPanelMode,
  setRightPanelMode,
  onHistory,
  onNew,
}) {
  const { isStacked } = useLayoutProfile();
  const [overflowOpen, setOverflowOpen] = useState(false);
  const overflowRef = useRef(null);

  const modeTabs = [
    { id: 'off', label: 'Files', title: 'Editor focus — hide side panel' },
    { id: 'preview', label: 'Preview', title: 'Sandbox preview' },
    { id: 'validate', label: 'Validate', title: 'Validation & export readiness' },
    { id: 'export', label: 'Export', title: 'ZIP, GitHub, IDE' },
    { id: 'chat', label: 'AI Chat', title: 'DevOps Ninja assistant' },
  ];

  useEffect(() => {
    if (!overflowOpen) return undefined;
    const close = (e) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target)) {
        setOverflowOpen(false);
      }
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [overflowOpen]);

  const projectName = pack?.meta?.projectName || pack?.project || 'Project';

  const closeOverflow = () => setOverflowOpen(false);

  const secondaryActions = (
    <>
      <div className="result-toolbar-group">
        <button
          type="button"
          className="product-btn product-btn--ghost"
          onClick={() => { setShowTimeline(true); closeOverflow(); }}
        >
          Timeline ({snapshots.length})
        </button>
        <button
          type="button"
          className="product-btn product-btn--icon"
          onClick={() => { takeSnapshot('Manual Snapshot'); closeOverflow(); }}
          title="Take snapshot"
          aria-label="Take snapshot"
        >
          +
        </button>
      </div>
      <button
        type="button"
        className="product-btn"
        onClick={() => { f && dlFile(isEditing ? draftContent : content, f.fn); closeOverflow(); }}
      >
        ↓ {f?.fn || 'File'}
      </button>
      <button type="button" className="product-btn product-btn--accent" onClick={() => { setShowGithubModal(true); closeOverflow(); }}>
        Export GitHub
      </button>
      <button type="button" className="product-btn product-btn--accent" onClick={() => { setShowConnectModal(true); closeOverflow(); }}>
        Connect IDE
      </button>
      <button type="button" className="product-btn product-btn--icon" onClick={() => { onHistory(); closeOverflow(); }} title="Library" aria-label="Open library">
        📁
      </button>
      <button type="button" className="product-btn" onClick={() => { onNew(); closeOverflow(); }}>
        ← New
      </button>
    </>
  );

  return (
    <header className="result-view-toolbar">
      <div className="product-header-meta">
        <div className="product-project-chip">
          {isRenaming ? (
            <input
              type="text"
              value={tempProjectName}
              onChange={(e) => setTempProjectName(e.target.value)}
              onBlur={() => {
                setIsRenaming(false);
                handleRenameProject(tempProjectName);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setIsRenaming(false);
                  handleRenameProject(tempProjectName);
                } else if (e.key === 'Escape') {
                  setIsRenaming(false);
                  setTempProjectName(projectName);
                }
              }}
              autoFocus
              aria-label="Project name"
            />
          ) : (
            <button
              type="button"
              className="product-btn--ghost"
              style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 0, minHeight: 0, font: 'inherit', cursor: 'pointer' }}
              onClick={() => setIsRenaming(true)}
              title="Click to rename project"
            >
              {projectName}
            </button>
          )}
        </div>
        <span className="product-badge product-badge--mode">{pack?.mode?.toUpperCase() || 'APP'}</span>
        <span className="product-badge product-badge--branch">⎇ {activeBranch}</span>
      </div>

      <div className="result-toolbar-status">
        <span
          className="product-badge"
          title={exportReadiness.warnings.join(' ') || 'Boot + validation checks passed'}
          style={{
            background: exportReadiness.canExport ? 'var(--product-success-container)' : 'var(--product-error-container)',
            color: exportReadiness.canExport ? 'var(--product-success)' : 'var(--product-error)',
          }}
        >
          {exportReadiness.canExport ? '✓ Export ready' : '⚠ Validation'}
        </span>
        {qualityGrade.total > 0 && (
          <span
            className="product-badge"
            title={`Pack quality: ${qualityGrade.score}/100`}
            style={{
              background:
                qualityGrade.score >= 90 ? 'var(--product-success-container)'
                : qualityGrade.score >= 75 ? 'var(--product-info-container)'
                : qualityGrade.score >= 60 ? 'var(--product-warning-container)'
                : 'var(--product-error-container)',
              color:
                qualityGrade.score >= 90 ? C.green
                : qualityGrade.score >= 75 ? C.blue
                : qualityGrade.score >= 60 ? 'var(--product-warning)'
                : C.red,
            }}
          >
            ◆ {qualityGrade.score}/100 · {qualityGrade.gradeLabel}
          </span>
        )}
      </div>

      <div className="result-toolbar-primary">
        <button
          type="button"
          className="product-btn"
          onClick={copy}
          style={copied ? { background: '#f0fdf4', color: C.green, borderColor: C.green } : undefined}
        >
          {copied ? '✓ Copied' : '⎘ Copy'}
        </button>
        <button
          type="button"
          className="product-btn product-btn--primary"
          onClick={handleDownloadZip}
          disabled={zipping}
        >
          {zipping ? 'Compressing…' : '↓ Download ZIP'}
        </button>

        <div className="result-toolbar-mode-tabs" role="tablist" aria-label="Right panel mode">
          {modeTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={rightPanelMode === tab.id}
              title={tab.title}
              className={`product-btn result-toolbar-mode-tab${rightPanelMode === tab.id ? ' product-btn--accent' : ''}`}
              onClick={() => setRightPanelMode(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!isStacked && (
          <div className="result-toolbar-secondary result-toolbar-secondary--desktop">
            {secondaryActions}
          </div>
        )}

        {isStacked && (
          <div className="result-toolbar-overflow-wrap" ref={overflowRef}>
            <button
              type="button"
              className="product-btn product-btn--icon result-toolbar-overflow-trigger"
              onClick={() => setOverflowOpen((o) => !o)}
              aria-expanded={overflowOpen}
              aria-label="More actions"
            >
              <MoreHorizontal size={18} />
            </button>
            {overflowOpen && (
              <div className="result-toolbar-overflow-menu" role="menu">
                {secondaryActions}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
