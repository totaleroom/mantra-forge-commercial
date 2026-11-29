import React from 'react';
import { C } from '../data/configConstants';
import { getPreviewFiles } from '../lib/previewFiles';
import Modal from './Common/Modal';

/** Free vs Team pack comparison (legacy component name kept for imports). */
export default function ProDiffModal({ open, onClose, mode, tags }) {
  if (!open) return null;

  const freeFiles = getPreviewFiles(mode, tags, 'free');
  const teamFiles = getPreviewFiles(mode, tags, 'team');
  const teamOnly = teamFiles.filter((f) => !freeFiles.some((x) => x.key === f.key));

  return (
    <Modal onClose={onClose}>
      <h3 style={{ fontFamily: C.head, color: C.navy, margin: '0 0 12px', fontSize: 16 }}>Free vs Team pack</h3>
      <div style={{ fontFamily: C.body, fontSize: 12, color: C.onSurfVar, lineHeight: 1.5 }}>
        <p style={{ marginTop: 0 }}>
          <strong style={{ color: C.navy }}>Free</strong> — {freeFiles.length} preview files (handoff, INDEX, AGENTS.md, PRD, schema).
        </p>
        <p>
          <strong style={{ color: C.navy }}>Team</strong> — {teamFiles.length} files including runnable scaffold, build-order, IDE rules, MCP console, and IR-consistent schema + Prisma.
        </p>
        <div
          style={{
            maxHeight: 220,
            overflow: 'auto',
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 8,
            padding: 10,
            background: C.surfLow,
            marginTop: 12,
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: C.outline, marginBottom: 8 }}>TEAM ADDS ({teamOnly.length})</div>
          {teamOnly.slice(0, 40).map((f) => (
            <div key={f.key} style={{ fontSize: 11, padding: '2px 0', fontFamily: C.mono }}>
              {f.fn}
            </div>
          ))}
          {teamOnly.length > 40 && (
            <div style={{ fontSize: 10, color: C.outline, marginTop: 6 }}>+ {teamOnly.length - 40} more…</div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            marginTop: 16,
            width: '100%',
            padding: '10px',
            background: C.navy,
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
