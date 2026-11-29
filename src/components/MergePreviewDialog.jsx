// src/components/MergePreviewDialog.jsx
import React from 'react';
import Modal from './Common/Modal';
import { C } from '../data/configConstants';

export default function MergePreviewDialog({
  isOpen,
  onClose,
  oldContent = '',
  newContent = '',
  onAccept,
  onReject,
}) {
  if (!isOpen) return null;

  return (
    <Modal
      title="Merge Preview"
      onClose={onClose}
      wide
      layer="modal"
      footer={(
        <>
          <button
            type="button"
            className="tap-target"
            onClick={onReject}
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
            Reject
          </button>
          <button
            type="button"
            className="tap-target"
            onClick={onAccept}
            style={{
              padding: '10px 18px',
              borderRadius: 8,
              border: 'none',
              background: C.orange,
              color: '#fff',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Accept Merge
          </button>
        </>
      )}
    >
      <div className="merge-preview-columns" style={{ gap: 12, maxHeight: '60vh' }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.onSurfVar, marginBottom: 8 }}>Current</div>
          <textarea
            readOnly
            value={oldContent}
            style={{
              flex: 1,
              minHeight: 180,
              width: '100%',
              fontFamily: C.mono,
              fontSize: 12,
              padding: 12,
              borderRadius: 8,
              border: `1px solid ${C.outlineVar}`,
              resize: 'none',
            }}
          />
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.orange, marginBottom: 8 }}>Proposed</div>
          <textarea
            readOnly
            value={newContent}
            style={{
              flex: 1,
              minHeight: 180,
              width: '100%',
              fontFamily: C.mono,
              fontSize: 12,
              padding: 12,
              borderRadius: 8,
              border: `1px solid ${C.orange}44`,
              resize: 'none',
            }}
          />
        </div>
      </div>
    </Modal>
  );
}
