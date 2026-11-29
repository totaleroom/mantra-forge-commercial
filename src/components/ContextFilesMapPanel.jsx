import React, { useMemo, useState } from 'react';
import { C } from '../data/configConstants';
import { getPreviewFiles, groupPreviewFiles, fileIconEmoji } from '../lib/previewFiles';
import { isScaffoldFile } from '../lib/scaffoldEngine';
import ProDiffModal from './ProDiffModal';
import { FORGE_HOME_COPY } from '../data/forgeHomeCopy';

export default function ContextFilesMapPanel({
  mode,
  tags,
  billingTier,
  isFree,
  ready,
  existingProjects = [],
  selectedProjectName,
  setSelectedProjectName,
  branchingStrategy,
  setBranchingStrategy,
  customBranchName,
  setCustomBranchName,
  onGenerate,
}) {
  const [expanded, setExpanded] = useState(true);
  const [showProDiff, setShowProDiff] = useState(false);

  const previewFiles = useMemo(
    () => getPreviewFiles(mode, tags, billingTier),
    [mode, tags, billingTier],
  );

  const grouped = useMemo(() => groupPreviewFiles(previewFiles), [previewFiles]);

  return (
    <>
    <ProDiffModal open={showProDiff} onClose={() => setShowProDiff(false)} mode={mode} tags={tags} />
    <section
      className="glass"
      style={{
        borderRadius: 12,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        flexShrink: 0,
        maxHeight: 'min(48vh, 520px)',
        minHeight: 280,
        background: C.white,
        border: `1px solid ${C.outlineVar}`,
        boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, position: 'relative', zIndex: 1 }}>
        <div>
          <div style={{ fontFamily: C.mono, fontSize: 8, letterSpacing: '0.1em', color: C.outline, textTransform: 'uppercase' }}>
            Live preview
          </div>
          <h3 style={{ fontFamily: C.head, fontSize: 14, fontWeight: 700, color: C.navy, margin: '2px 0 0' }}>
            Context Files Map
          </h3>
          <p style={{ fontSize: 9.5, color: C.onSurfVar, margin: '4px 0 0', lineHeight: 1.35 }}>
            {isFree
              ? FORGE_HOME_COPY.contextMapFreeHint
              : `${FORGE_HOME_COPY.contextMapTeamHint} ${previewFiles.length} file${previewFiles.length === 1 ? '' : 's'} queued.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: C.navy,
            background: 'rgba(26,26,26,0.05)',
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 6,
            padding: '4px 8px',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {expanded ? '▲ Collapse' : '▼ Expand'}
        </button>
      </div>

      {expanded && (
        <div
          className="orange-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingRight: 4,
            position: 'relative',
            zIndex: 1,
          }}
        >
          {grouped.map((group) => (
            <div key={group.id}>
              <div style={{ fontFamily: C.mono, fontSize: 8, letterSpacing: '0.08em', color: C.outline, marginBottom: 6, textTransform: 'uppercase' }}>
                {group.label} ({group.files.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {group.files.map((file) => (
                  <div
                    key={file.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.92)',
                      border: `1px solid ${C.outlineVar}33`,
                      backdropFilter: 'blur(6px)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span style={{ fontSize: 12, flexShrink: 0 }}>{fileIconEmoji(file.icon)}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 600, color: C.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {file.fn}
                        </div>
                        <div style={{ fontSize: 8.5, color: C.onSurfVar }}>{file.type}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      {isScaffoldFile(file.key) && (
                        <span style={{ fontSize: 8, fontWeight: 700, color: C.green, background: 'rgba(52,168,83,0.1)', padding: '2px 5px', borderRadius: 4 }}>
                          template
                        </span>
                      )}
                      <span style={{ fontSize: 8, fontWeight: 600, color: C.onSurfVar, background: C.surfLow, padding: '2px 6px', borderRadius: 4 }}>
                        queued
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div
        style={{
          borderTop: `1px solid ${C.outlineVar}33`,
          paddingTop: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          position: 'relative',
          zIndex: 1,
          flexShrink: 0,
        }}
      >
        <div>
          <label style={{ fontFamily: C.mono, fontSize: 8.5, color: C.outline, display: 'block', marginBottom: 2 }}>
            PROJECT TARGET
          </label>
          <select
            value={selectedProjectName}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedProjectName(val);
              if (val) {
                setBranchingStrategy('overwrite');
                setCustomBranchName('main');
              } else {
                setCustomBranchName('');
              }
            }}
            style={{
              width: '100%',
              padding: '6px 10px',
              border: `1px solid ${C.outlineVar}`,
              borderRadius: 6,
              fontSize: 11,
              color: C.onSurf,
              outline: 'none',
              background: C.white,
              cursor: 'pointer',
            }}
          >
            <option value="">-- Create New Project (Auto Name) --</option>
            {existingProjects.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name} ({p.mode.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {selectedProjectName && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontFamily: C.mono, fontSize: 8.5, color: C.outline, display: 'block' }}>
              BRANCHING STRATEGY
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => {
                  setBranchingStrategy('overwrite');
                  setCustomBranchName('main');
                }}
                style={{
                  flex: 1,
                  padding: '5px 6px',
                  borderRadius: 6,
                  border: `1px solid ${branchingStrategy === 'overwrite' ? C.orange : C.outlineVar}`,
                  background: branchingStrategy === 'overwrite' ? `${C.orange}10` : C.white,
                  color: branchingStrategy === 'overwrite' ? C.orange : C.onSurfVar,
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Overwrite main
              </button>
              <button
                type="button"
                onClick={() => {
                  setBranchingStrategy('branch');
                  setCustomBranchName(customBranchName === 'main' ? 'feature-1' : customBranchName || 'feature-1');
                }}
                style={{
                  flex: 1,
                  padding: '5px 6px',
                  borderRadius: 6,
                  border: `1px solid ${branchingStrategy === 'branch' ? C.orange : C.outlineVar}`,
                  background: branchingStrategy === 'branch' ? `${C.orange}10` : C.white,
                  color: branchingStrategy === 'branch' ? C.orange : C.onSurfVar,
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                New branch
              </button>
            </div>
          </div>
        )}

        <div>
          <label style={{ fontFamily: C.mono, fontSize: 8.5, color: C.outline, display: 'block', marginBottom: 2 }}>
            TARGET BRANCH NAME
          </label>
          <input
            type="text"
            value={customBranchName}
            onChange={(e) => setCustomBranchName(e.target.value)}
            disabled={selectedProjectName && branchingStrategy === 'overwrite'}
            placeholder={selectedProjectName && branchingStrategy === 'overwrite' ? 'Locked to main' : 'e.g. main, feature-1'}
            style={{
              width: '100%',
              padding: '6px 10px',
              border: `1px solid ${C.outlineVar}`,
              borderRadius: 6,
              fontSize: 11,
              fontFamily: C.mono,
              outline: 'none',
              background: selectedProjectName && branchingStrategy === 'overwrite' ? C.surfLow : C.white,
              color: selectedProjectName && branchingStrategy === 'overwrite' ? C.outline : C.onSurf,
            }}
          />
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={!ready}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 8,
            border: 'none',
            background: ready ? C.orange : C.outlineVar,
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            cursor: ready ? 'pointer' : 'not-allowed',
            boxShadow: ready ? '0 4px 12px rgba(255,68,0,0.15)' : 'none',
          }}
          className="hv-lift"
        >
          {isFree ? `⚡ Generate Free Preview (${previewFiles.length} docs)` : `⚡ Generate Context Pack (${previewFiles.length} files)`}
        </button>

        {isFree && (
          <p style={{ fontSize: 9.5, color: C.onSurfVar, textAlign: 'center', margin: 0, lineHeight: 1.35 }}>
            {FORGE_HOME_COPY.freeUpgradeBlurb}{' '}
            <button
              type="button"
              onClick={() => setShowProDiff(true)}
              style={{ background: 'none', border: 'none', color: C.orange, cursor: 'pointer', fontWeight: 600, padding: 0, fontSize: 'inherit' }}
            >
              {FORGE_HOME_COPY.compareTiersLink}
            </button>
          </p>
        )}
      </div>
    </section>
    </>
  );
}
