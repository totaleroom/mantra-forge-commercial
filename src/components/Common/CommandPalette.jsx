import React, { useState, useEffect, useRef } from 'react';
import { C } from '../../data/configConstants';

export default function CommandPalette({ isOpen, onClose, commands }) {
  if (!isOpen) return null;
  return <CommandPaletteInner onClose={onClose} commands={commands} />;
}

function CommandPaletteInner({ onClose, commands }) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredCommands = commands.filter(cmd =>
    cmd.name.toLowerCase().includes(search.toLowerCase()) ||
    (cmd.description && cmd.description.toLowerCase().includes(search.toLowerCase()))
  );

  const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, filteredCommands.length - 1));

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[safeSelectedIndex]) {
          filteredCommands[safeSelectedIndex].action();
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredCommands, safeSelectedIndex, onClose]);

  // Ensure selected item is scrolled into view
  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.children[safeSelectedIndex];
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [safeSelectedIndex]);

  return (
    <div 
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '10vh'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="fu"
        style={{
          width: 600,
          maxWidth: '90%',
          background: C.white,
          borderRadius: 16,
          boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
          border: `1px solid ${C.outlineVar}55`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '60vh'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', borderBottom: `1px solid ${C.outlineVar}33` }}>
          <span style={{ fontSize: 20, color: C.orange, marginRight: 12 }}>⚡</span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Search commands, files, or actions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: 18,
              fontFamily: C.body,
              color: C.navy,
              background: 'transparent'
            }}
          />
          <div style={{ display: 'flex', gap: 6, opacity: 0.5 }}>
            <kbd style={{ fontFamily: C.mono, fontSize: 10, padding: '2px 6px', background: C.surfLow, borderRadius: 4, border: `1px solid ${C.outlineVar}` }}>↑↓</kbd>
            <kbd style={{ fontFamily: C.mono, fontSize: 10, padding: '2px 6px', background: C.surfLow, borderRadius: 4, border: `1px solid ${C.outlineVar}` }}>↵</kbd>
            <kbd style={{ fontFamily: C.mono, fontSize: 10, padding: '2px 6px', background: C.surfLow, borderRadius: 4, border: `1px solid ${C.outlineVar}` }}>ESC</kbd>
          </div>
        </div>

        <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
          {filteredCommands.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: C.outline, fontSize: 14 }}>
              No commands found for "{search}"
            </div>
          ) : (
            filteredCommands.map((cmd, i) => {
              const isSelected = i === safeSelectedIndex;
              return (
                <div
                  key={cmd.id || cmd.name}
                  onMouseEnter={() => setSelectedIndex(i)}
                  onClick={() => {
                    cmd.action();
                    onClose();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 16px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: isSelected ? `${C.orange}11` : 'transparent',
                    borderLeft: `3px solid ${isSelected ? C.orange : 'transparent'}`,
                    transition: 'all 0.1s'
                  }}
                >
                  <div style={{ fontSize: 18, marginRight: 16, width: 24, textAlign: 'center' }}>
                    {cmd.icon || '🚀'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: isSelected ? 600 : 500, color: isSelected ? C.orange : C.navy }}>
                      {cmd.name}
                    </div>
                    {cmd.description && (
                      <div style={{ fontSize: 11, color: C.onSurfVar, marginTop: 2 }}>
                        {cmd.description}
                      </div>
                    )}
                  </div>
                  {cmd.shortcut && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      {cmd.shortcut.map(key => (
                        <kbd key={key} style={{ fontFamily: C.mono, fontSize: 10, padding: '2px 6px', background: C.white, borderRadius: 4, border: `1px solid ${C.outlineVar}`, color: C.outline }}>
                          {key}
                        </kbd>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
