import React from 'react';
import { C } from '../../data/configConstants';

export default function DocToc({ headings = [], activeId, onSelect }) {
  if (!headings.length) return null;

  return (
    <aside className="docs-toc-rail" style={{
      flexShrink: 0, padding: '32px 16px 32px 0',
      position: 'sticky', top: 0, alignSelf: 'flex-start',
      maxHeight: 'calc(100vh - 64px)', overflowY: 'auto',
    }}>
      <div style={{
        fontFamily: C.mono, fontSize: 9, letterSpacing: '0.12em',
        color: C.outline, marginBottom: 12, paddingLeft: 10,
      }}>
        ON THIS PAGE
      </div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {headings.map((h) => {
          const id = slugify(h);
          const active = activeId === id;
          return (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                onSelect?.(id);
              }}
              style={{
                display: 'block',
                padding: '5px 10px',
                fontSize: 11,
                lineHeight: 1.4,
                color: active ? C.orange : C.onSurfVar,
                borderLeft: `2px solid ${active ? C.orange : 'transparent'}`,
                textDecoration: 'none',
                fontWeight: active ? 600 : 400,
              }}
            >
              {h}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}

export function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
