import React, { useMemo } from 'react';
import { C } from '../../data/configConstants';
import { slugify } from './DocToc';

const INLINE_TOKEN_RE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

/** Safely parse inline markdown tokens into React elements (zero raw HTML injection). */
function renderInline(text, onDocLink) {
  const parts = String(text || '').split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          style={{
            fontFamily: C.mono,
            fontSize: '0.9em',
            background: C.surfLow,
            padding: '1px 5px',
            borderRadius: 4,
            border: `1px solid ${C.outlineVar}`,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, rawHref] = linkMatch;
      const href = rawHref.trim();
      if (/^https?:\/\//i.test(href)) {
        return (
          <a key={idx} href={href} target="_blank" rel="noopener noreferrer" style={{ color: C.orange, textDecoration: 'underline' }}>
            {label}
          </a>
        );
      }
      if (href.startsWith('#')) {
        return (
          <a key={idx} href={href} style={{ color: C.orange, textDecoration: 'underline' }}>
            {label}
          </a>
        );
      }
      return (
        <a
          key={idx}
          href={`#${encodeURIComponent(href)}`}
          onClick={(e) => {
            if (onDocLink) {
              e.preventDefault();
              onDocLink(href);
            }
          }}
          style={{ color: C.orange, textDecoration: 'underline', cursor: 'pointer' }}
        >
          {label}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseCardLine(line) {
  const parts = line.slice(8).split('|').map((s) => s.trim());
  return { title: parts[0] || '', body: parts[1] || '' };
}

/** Lightweight markdown -> React blocks (no raw HTML injection). */
export function parseMarkdown(md = '') {
  const lines = String(md).split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      i += 1;
      continue;
    }

    if (line.startsWith('|') && lines[i + 1]?.includes('---')) {
      const tableLines = [line];
      i += 1;
      while (i < lines.length && lines[i].startsWith('|')) {
        tableLines.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: 'table', rows: tableLines });
      continue;
    }

    if (line.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && (lines[i].startsWith('> ') || lines[i] === '>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'callout', text: quoteLines.join('\n') });
      continue;
    }

    if (line === ':::cardgrid') {
      const cards = [];
      i += 1;
      while (i < lines.length && lines[i] !== ':::') {
        if (lines[i].startsWith(':::card ')) cards.push(parseCardLine(lines[i]));
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'cardgrid', cards });
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4) });
      i += 1;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push({ type: 'h2', text: line.slice(3) });
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push({ type: 'h1', text: line.slice(2) });
      i += 1;
      continue;
    }

    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        items.push(lines[i].slice(2));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\. /, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    if (line.trim() === '') {
      i += 1;
      continue;
    }

    const paraLines = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('```') &&
      !/^[-*] /.test(lines[i]) &&
      !lines[i].startsWith('|') &&
      !lines[i].startsWith('>') &&
      lines[i] !== ':::cardgrid'
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') });
  }

  return blocks;
}

function CalloutBlock({ text, onDocLink }) {
  const isProblem = /problem:/i.test(text);
  const isSolution = /solution:/i.test(text);
  const bg = isProblem ? '#fef1e6' : isSolution ? '#e8f5e9' : C.surfLow;
  const border = isProblem ? '#fedbc1' : isSolution ? '#c8e6c9' : C.outlineVar;

  return (
    <div
      className="callout-block"
      style={{
        background: bg,
        border: `1px solid ${border}`,
        borderRadius: 10,
        padding: '16px 18px',
        margin: '16px 0',
        fontSize: 14,
        lineHeight: 1.65,
      }}
    >
      {text.split('\n').map((ln, idx) => (
        <p key={idx} style={{ margin: idx ? '8px 0 0' : 0 }}>
          {renderInline(ln, onDocLink)}
        </p>
      ))}
    </div>
  );
}

function CardGrid({ cards, onDocLink }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 12,
        margin: '20px 0',
      }}
    >
      {cards.map((card, idx) => (
        <div
          key={idx}
          style={{
            background: C.white,
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 12,
            padding: '16px 18px',
          }}
        >
          <div style={{ fontFamily: C.head, fontSize: 14, fontWeight: 700, color: C.navy, marginBottom: 8 }}>
            {card.title}
          </div>
          <div style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.55 }}>
            {renderInline(card.body, onDocLink)}
          </div>
        </div>
      ))}
    </div>
  );
}

function TableBlock({ rows, onDocLink }) {
  const cells = rows.map((r) => r.split('|').map((c) => c.trim()).filter(Boolean));
  const header = cells[0] || [];
  const body = cells.slice(2);

  return (
    <div style={{ overflowX: 'auto', margin: '16px 0' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr>
            {header.map((h, idx) => (
              <th
                key={idx}
                style={{
                  textAlign: 'left',
                  padding: '8px 12px',
                  borderBottom: `2px solid ${C.outlineVar}`,
                  color: C.navy,
                  fontFamily: C.head,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  style={{
                    padding: '8px 12px',
                    borderBottom: `1px solid ${C.outlineVar}44`,
                    color: C.onSurfVar,
                  }}
                >
                  {renderInline(cell, onDocLink)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MarkdownContent({ content, className, hideH1 = false, onDocLink }) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  return (
    <article
      className={['product-prose', className].filter(Boolean).join(' ')}
      style={{ fontFamily: C.body, color: C.onSurf }}
    >
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'h1':
            if (hideH1) return null;
            return (
              <h1 key={idx} style={{ fontFamily: C.head, fontSize: 28, fontWeight: 700, color: C.navy, margin: '0 0 16px' }}>
                {block.text}
              </h1>
            );
          case 'h2':
            return (
              <h2
                key={idx}
                id={slugify(block.text)}
                style={{
                  fontFamily: C.head,
                  fontSize: 20,
                  fontWeight: 700,
                  color: C.navy,
                  margin: '28px 0 12px',
                  paddingTop: 8,
                  borderTop: `1px solid ${C.outlineVar}33`,
                  scrollMarginTop: 80,
                }}
              >
                {block.text}
              </h2>
            );
          case 'h3':
            return (
              <h3
                key={idx}
                id={slugify(block.text)}
                style={{ fontFamily: C.head, fontSize: 16, fontWeight: 600, color: C.navy, margin: '20px 0 8px', scrollMarginTop: 80 }}
              >
                {block.text}
              </h3>
            );
          case 'p':
            return (
              <p key={idx} style={{ margin: '0 0 12px' }}>
                {renderInline(block.text, onDocLink)}
              </p>
            );
          case 'ul':
            return (
              <ul key={idx} style={{ margin: '0 0 16px', paddingLeft: 22 }}>
                {block.items.map((item, ii) => (
                  <li key={ii} style={{ marginBottom: 6 }}>
                    {renderInline(item, onDocLink)}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} style={{ margin: '0 0 16px', paddingLeft: 22 }}>
                {block.items.map((item, ii) => (
                  <li key={ii} style={{ marginBottom: 6 }}>
                    {renderInline(item, onDocLink)}
                  </li>
                ))}
              </ol>
            );
          case 'code':
            return (
              <pre
                key={idx}
                style={{
                  background: C.surfLow,
                  border: `1px solid ${C.outlineVar}`,
                  borderRadius: 8,
                  padding: '14px 16px',
                  overflow: 'auto',
                  fontSize: 12,
                  fontFamily: C.mono,
                  margin: '12px 0 16px',
                }}
              >
                <code>{block.content}</code>
              </pre>
            );
          case 'callout':
            return <CalloutBlock key={idx} text={block.text} onDocLink={onDocLink} />;
          case 'cardgrid':
            return <CardGrid key={idx} cards={block.cards} onDocLink={onDocLink} />;
          case 'table':
            return <TableBlock key={idx} rows={block.rows} onDocLink={onDocLink} />;
          default:
            return null;
        }
      })}
    </article>
  );
}

export function extractHeadings(md = '') {
  return String(md)
    .split('\n')
    .filter((l) => l.startsWith('## ') && !l.startsWith('### '))
    .map((l) => l.slice(3).trim());
}
