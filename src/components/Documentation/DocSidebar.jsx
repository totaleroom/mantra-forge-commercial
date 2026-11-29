import React from 'react';
import { C } from '../../data/configConstants';
import { getNavGroupsForSection } from '../../data/docNavigation';
import Spin from '../Common/Spin';

export default function DocSidebar({
  section,
  pages,
  activeSlug,
  onSelect,
  search,
  onSearchChange,
  loading,
  globalSearch = false,
  allPages = [],
}) {
  const groups = getNavGroupsForSection(section);
  const q = search.trim().toLowerCase();

  const pageMap = Object.fromEntries((globalSearch ? allPages : pages).map((p) => [p.slug, p]));

  const filterPage = (item) => {
    const p = pageMap[item.slug];
    if (!p) return false;
    if (!q) return true;
    return p.title.toLowerCase().includes(q) || p.slug.includes(q);
  };

  const renderItem = (item) => {
    const p = pageMap[item.slug];
    if (!p) return null;
    const active = activeSlug === item.slug;
    return (
      <button
        key={item.slug}
        type="button"
        onClick={() => onSelect(item.slug, item.category)}
        style={{
          display: 'block',
          width: '100%',
          textAlign: 'left',
          padding: '6px 10px 6px 18px',
          marginBottom: 2,
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: active ? 600 : 400,
          background: active ? C.surfHigh : 'transparent',
          color: active ? C.navy : C.onSurfVar,
        }}
      >
        {item.title}
        {p.audience === 'team' && (
          <span style={{ marginLeft: 6, fontSize: 8, color: C.outline, fontFamily: C.mono }}>TEAM</span>
        )}
      </button>
    );
  };

  const ungrouped = pages
    .filter((p) => !groups.some((g) => g.items.some((i) => i.slug === p.slug)))
    .filter((p) => !q || p.title.toLowerCase().includes(q) || p.slug.includes(q));

  return (
    <aside className="docs-article-sidebar" style={{
      background: C.white, borderRight: `1px solid ${C.outlineVar}`,
      display: 'flex', flexDirection: 'column', flexShrink: 0,
    }}>
      <div style={{ padding: '12px 14px' }}>
        <input
          type="search"
          placeholder={globalSearch ? 'Search all docs...' : 'Search articles...'}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{
            width: '100%', padding: '9px 12px', border: `1px solid ${C.outlineVar}`,
            borderRadius: 8, fontSize: 12, boxSizing: 'border-box',
            background: C.surfLow,
          }}
        />
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '4px 10px 20px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 24 }}><Spin size={20} /></div>
        ) : groups.length > 0 ? (
          groups.map((group) => {
            const visible = group.items.filter(filterPage);
            if (!visible.length) return null;
            return (
              <div key={group.label} style={{ marginBottom: 16 }}>
                <div style={{
                  fontFamily: C.mono, fontSize: 9, letterSpacing: '0.1em',
                  color: C.outline, padding: '6px 10px', fontWeight: 600,
                }}>
                  {group.label.toUpperCase()}
                </div>
                {visible.map(renderItem)}
              </div>
            );
          })
        ) : null}

        {ungrouped.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{
              fontFamily: C.mono, fontSize: 9, letterSpacing: '0.1em',
              color: C.outline, padding: '6px 10px', fontWeight: 600,
            }}>
              MORE
            </div>
            {ungrouped.map((p) => renderItem({ slug: p.slug, title: p.title }))}
          </div>
        )}

        {!loading && groups.every((g) => g.items.filter(filterPage).length === 0) && ungrouped.length === 0 && (
          <div style={{ fontSize: 12, color: C.outline, padding: 12, textAlign: 'center' }}>No articles found</div>
        )}
      </div>
    </aside>
  );
}
