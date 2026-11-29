import React from 'react';
import { C } from '../../data/configConstants';

export default function DocHero({ eyebrow, title, subtitle, pills = [] }) {
  return (
    <div className="doc-hero">
      <div>
        {eyebrow && (
          <div style={{ fontFamily: C.mono, fontSize: 10, letterSpacing: '0.14em', opacity: 0.75, marginBottom: 10 }}>
            {eyebrow}
          </div>
        )}
        <h1 style={{ fontFamily: C.head, fontSize: 32, fontWeight: 700, margin: '0 0 12px', lineHeight: 1.2 }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ fontSize: 16, opacity: 0.9, margin: 0, maxWidth: 560, lineHeight: 1.55 }}>
            {subtitle}
          </p>
        )}
        {pills.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
            {pills.map((p) => (
              <span key={p} style={{
                fontFamily: C.mono, fontSize: 10, padding: '4px 10px',
                borderRadius: 20, background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.18)',
              }}>
                {p}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
