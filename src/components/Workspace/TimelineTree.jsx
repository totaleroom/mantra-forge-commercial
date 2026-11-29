import React from 'react';
import { C } from '../../data/configConstants';

export default function TimelineTree({ branches, activeBranch, filesData, onSelectBranch }) {
  return (
    <div style={{
      padding: '12px 14px',
      background: C.surf,
      borderBottom: `1px solid ${C.outlineVar}`,
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
    }}>
      <div style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.12em', color: C.outline, fontWeight: 700}}>REVISION BRANCHES</div>
      <div style={{position: 'relative', display: 'flex', flexDirection: 'column', gap: 12, paddingLeft: 12}}>
        {/* Connecting line */}
        <div style={{
          position: 'absolute',
          left: 4,
          top: 8,
          bottom: 8,
          width: 2,
          background: `linear-gradient(to bottom, ${C.navy}, ${C.outlineVar}55)`
        }} />
        
        {branches.map((b) => {
          const isActive = b === activeBranch;
          const fileCount = filesData?.[b] ? Object.keys(filesData[b]).length : 0;
          return (
            <div 
              key={b} 
              onClick={() => onSelectBranch(b)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                cursor: 'pointer',
                userSelect: 'none',
                position: 'relative',
                zIndex: 1
              }}
            >
              {/* Node Dot */}
              <div style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: isActive ? C.orange : C.white,
                border: `2px solid ${isActive ? C.orange : C.outlineVar}`,
                boxShadow: isActive ? `0 0 10px ${C.orange}` : 'none',
                transition: 'all 0.2s',
                marginLeft: -5
              }} />
              
              <div style={{
                fontFamily: C.mono,
                fontSize: 11,
                fontWeight: isActive ? 600 : 400,
                color: isActive ? C.orange : C.onSurfVar,
                background: isActive ? `${C.orange}11` : 'transparent',
                padding: '2px 8px',
                borderRadius: 4,
                border: isActive ? `1px solid ${C.orange}44` : '1px solid transparent',
                transition: 'all 0.2s'
              }}>
                🌿 {b}
                <span style={{ marginLeft: 6, opacity: 0.7, fontSize: 9 }}>({fileCount})</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
