import React from 'react';
import Modal from './Common/Modal';

export default function SnapshotTimelineModal({ snapshots, isOpen, onClose, onRestore }) {
  if (!isOpen) return null;

  return (
    <Modal
      title="Snapshot Timeline"
      onClose={onClose}
      layer="modal"
      footer={(
        <button
          type="button"
          className="tap-target"
          onClick={onClose}
          style={{
            padding: '10px 18px',
            borderRadius: 8,
            border: 'none',
            background: '#e5e7eb',
            color: '#111',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Close
        </button>
      )}
    >
      {snapshots.length === 0 ? (
        <p style={{ margin: 0 }}>No snapshots taken yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {snapshots.map((snap) => (
            <li
              key={snap.id}
              style={{
                marginBottom: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>{snap.label}</strong>
                <br />
                <small>{snap.timestamp}</small>
              </div>
              <button
                type="button"
                className="tap-target"
                onClick={() => onRestore(snap)}
                style={{
                  background: '#4f46e5',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '10px 16px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                Restore
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
