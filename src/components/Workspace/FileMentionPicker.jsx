import React, { useEffect, useRef } from 'react';
import { C } from '../../data/configConstants';

/**
 * Fuzzy file picker when user types @ in chat input (Dyad context picker pattern).
 */
export default function FileMentionPicker({
  open,
  query,
  items,
  selectedIndex,
  onSelect,
  onHover,
}) {
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current?.children[selectedIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  if (!open || items.length === 0) return null;

  return (
    <div
      className="file-mention-picker"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: '100%',
        marginBottom: 6,
        maxHeight: 200,
        overflowY: 'auto',
        background: C.white,
        border: `1px solid ${C.outlineVar}`,
        borderRadius: 8,
        boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
        zIndex: 20,
      }}
    >
      {items.slice(0, 12).map((item, i) => (
        <button
          key={item.key}
          type="button"
          onMouseEnter={() => onHover(i)}
          onClick={() => onSelect(item)}
          style={{
            display: 'block',
            width: '100%',
            textAlign: 'left',
            padding: '8px 12px',
            border: 'none',
            background: i === selectedIndex ? `${C.orange}11` : 'transparent',
            cursor: 'pointer',
            fontFamily: C.mono,
            fontSize: 11,
            color: C.navy,
          }}
        >
          <span style={{ color: C.orange, fontWeight: 700 }}>@</span>
          {item.path}
        </button>
      ))}
    </div>
  );
}
