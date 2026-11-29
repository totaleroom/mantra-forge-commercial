import React, { useState } from 'react';
import Modal from './Common/Modal';
import { C } from '../data/configConstants';

/**
 * Review proposed pack file changes before applying (chatbot / scaffold).
 */
export default function PackChangeReviewPanel({
  isOpen,
  proposedFiles = {},
  existingFiles = {},
  onClose,
  onApply,
  onReject,
}) {
  const paths = Object.keys(proposedFiles);
  const [selected, setSelected] = useState(() => new Set(paths));

  if (!isOpen || paths.length === 0) return null;

  const toggle = (path) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const applySelected = () => {
    const subset = {};
    for (const p of selected) {
      if (proposedFiles[p] !== undefined) subset[p] = proposedFiles[p];
    }
    onApply?.(subset);
  };

  const previewPath = paths.find((p) => selected.has(p)) || paths[0];

  return (
    <Modal
      title="Review proposed pack changes"
      onClose={onClose}
      wide
      layer="modal"
      footer={(
        <>
          <button
            type="button"
            className="tap-target"
            onClick={() => {
              onReject?.();
              onClose?.();
            }}
            style={{
              padding: '10px 18px',
              borderRadius: 8,
              border: `1px solid ${C.outlineVar}`,
              background: C.white,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Reject all
          </button>
          <button
            type="button"
            className="tap-target"
            disabled={selected.size === 0}
            onClick={applySelected}
            style={{
              padding: '10px 18px',
              borderRadius: 8,
              border: 'none',
              background: selected.size ? C.orange : C.outlineVar,
              color: '#fff',
              cursor: selected.size ? 'pointer' : 'not-allowed',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Apply {selected.size} file{selected.size !== 1 ? 's' : ''}
          </button>
        </>
      )}
    >
      <p style={{ fontSize: 12, color: C.onSurfVar, marginTop: 0, lineHeight: 1.5 }}>
        The assistant proposed updates to your pack. Nothing is saved until you approve — same as a disciplined agent workflow.
      </p>

      <div style={{ display: 'flex', gap: 12, maxHeight: '55vh' }}>
        <div style={{ width: 200, flexShrink: 0, overflowY: 'auto' }}>
          {paths.map((path) => (
            <label
              key={path}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: '6px 0',
                fontSize: 11,
                cursor: 'pointer',
                fontFamily: C.mono,
              }}
            >
              <input
                type="checkbox"
                checked={selected.has(path)}
                onChange={() => toggle(path)}
              />
              <span style={{ color: existingFiles[path] ? C.navy : C.orange }}>{path}</span>
            </label>
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.orange, marginBottom: 6 }}>
            Preview: {previewPath}
          </div>
          <textarea
            readOnly
            value={proposedFiles[previewPath] || ''}
            style={{
              width: '100%',
              minHeight: 220,
              fontFamily: C.mono,
              fontSize: 11,
              padding: 12,
              borderRadius: 8,
              border: `1px solid ${C.outlineVar}`,
              boxSizing: 'border-box',
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
