import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { C } from '../data/configConstants';
import { isSuperAdmin } from '../data/settingsConstants';
import { WIKI_INTRO_SLUG } from '../data/docNavigation';
import MarkdownContent, { extractHeadings } from '../components/Documentation/MarkdownContent';
import DocEditorModal from '../components/Documentation/DocEditorModal';
import DocSidebar from '../components/Documentation/DocSidebar';
import DocHero from '../components/Documentation/DocHero';
import DocToc from '../components/Documentation/DocToc';
import Spin from '../components/Common/Spin';
import {
  DOC_SECTIONS,
  fetchDocPages,
  fetchDocPage,
  fetchChangelog,
  createDocPage,
  updateDocPage,
  createChangelogEntry,
} from '../lib/docsApi';
import { useLayoutProfile } from '../hooks/useBreakpoint';

const CATEGORY_COLORS = {
  release: C.navy,
  feature: C.green,
  fix: C.amber,
  docs: C.outline,
};

const WIKI_HERO = {
  eyebrow: 'MANTRA FORGE DOCS',
  title: 'Turn Ideas into Agent-Ready Context',
  subtitle: 'Complete AI context packs — PRD, schema, IDE rules, scaffold, and MCP — without boilerplate fatigue. Free tier: 5 preview files; Team: full pack.',
  pills: ['BYOK', 'MCP SSE (Team)', 'Multi-tenant', 'Universal Deploy'],
};

export default function DocumentationView({
  session,
  onBack,
  initialSection = 'wiki',
  initialSlug = WIKI_INTRO_SLUG,
}) {
  const user = session?.user;
  const isAdmin = isSuperAdmin(user);

  const [section, setSection] = useState(initialSection);
  const [pages, setPages] = useState([]);
  const [changelog, setChangelog] = useState([]);
  const [activeSlug, setActiveSlug] = useState(initialSlug);
  const [activePage, setActivePage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [activeHeadingId, setActiveHeadingId] = useState('');
  const { isStacked } = useLayoutProfile();
  const isCompact = isStacked;
  const [navOpen, setNavOpen] = useState(false);

  const loadIndex = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pagesRes, changelogRes] = await Promise.all([
        fetchDocPages(),
        fetchChangelog(),
      ]);
      setPages(pagesRes.pages || []);
      setChangelog(changelogRes.entries || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pagesRes, changelogRes] = await Promise.all([
          fetchDocPages(),
          fetchChangelog(),
        ]);
        if (!cancelled) {
          setPages(pagesRes.pages || []);
          setChangelog(changelogRes.entries || []);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const sectionPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages
      .filter((p) => p.category === section)
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.slug.includes(q));
  }, [pages, section, search]);

  const effectiveSlug = section === 'changelog'
    ? null
    : (activeSlug || sectionPages[0]?.slug || null);

  useEffect(() => {
    if (section === 'changelog' || !effectiveSlug) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      setContentLoading(true);
      try {
        const { page } = await fetchDocPage(effectiveSlug);
        if (!cancelled) {
          setActivePage(page);
          if (page.category && page.category !== section) {
            setSection(page.category);
          }
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setContentLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [effectiveSlug, section]);

  const displayedPage = section === 'changelog' || !effectiveSlug ? null : activePage;

  const headings = useMemo(
    () => (displayedPage?.content ? extractHeadings(displayedPage.content) : []),
    [displayedPage],
  );

  const showWikiHero = section === 'wiki' && effectiveSlug === WIKI_INTRO_SLUG && displayedPage;

  const handleSectionChange = (id) => {
    setSection(id);
    setActiveSlug(id === 'wiki' ? WIKI_INTRO_SLUG : null);
    setActivePage(null);
    setSearch('');
    setActiveHeadingId('');
    if (isCompact) setNavOpen(false);
  };

  const handleSelectArticle = (slug, crossCategory) => {
    if (crossCategory && crossCategory !== section) {
      setSection(crossCategory);
    }
    setActiveSlug(slug);
    setActiveHeadingId('');
    setSearch('');
    if (isCompact) setNavOpen(false);
  };

  const handleDocLink = useCallback((slug) => {
    const page = pages.find((p) => p.slug === slug);
    handleSelectArticle(slug, page?.category);
  }, [pages, section]);

  const handleSaveArticle = async (payload) => {
    if (editor?.slug) {
      await updateDocPage(editor.slug, payload);
    } else {
      await createDocPage(payload);
      setActiveSlug(payload.slug);
    }
    await loadIndex();
    if (payload.slug) {
      const { page } = await fetchDocPage(payload.slug);
      setActivePage(page);
    }
  };

  const handleSaveChangelog = async (payload) => {
    await createChangelogEntry(payload);
    await loadIndex();
  };

  const currentSectionMeta = DOC_SECTIONS.find((s) => s.id === section);

  return (
    <div className={`docs-root${navOpen ? ' docs-nav-open' : ''}`} data-product-ui style={{ minHeight: '100dvh', background: C.bg, fontFamily: C.body, display: 'flex', flexDirection: 'column' }}>
      {navOpen && (
        <button type="button" className="docs-nav-backdrop" aria-label="Close navigation" onClick={() => setNavOpen(false)} />
      )}
      <header className="docs-page-header" style={{
        background: C.white, borderBottom: `1px solid ${C.outlineVar}`,
        flexShrink: 0,
      }}>
        <div className="docs-page-header__nav">
          {isCompact && (
            <button type="button" className="docs-menu-btn tap-target product-btn product-btn--icon" onClick={() => setNavOpen((o) => !o)} aria-label="Open docs navigation">
              ☰
            </button>
          )}
          <button type="button" className="product-btn" onClick={onBack}>
            ← Studio
          </button>
        </div>
        <div className="docs-page-header__brand">
          <div className="docs-header-eyebrow product-eyebrow">MANTRA FORGE</div>
          <h1 style={{ margin: 0, fontFamily: C.head, fontWeight: 700, color: C.navy }}>Platform Documentation</h1>
        </div>
        {isAdmin && (
          <div className="docs-page-header__actions">
            <button
              type="button"
              className="product-btn"
              onClick={() => setEditor({
                mode: 'article',
                slug: activePage?.slug,
                title: activePage?.title,
                content: activePage?.content,
                category: activePage?.category,
                audience: activePage?.audience,
              })}
              disabled={!activePage}
            >
              Edit
            </button>
            <button type="button" className="product-btn" onClick={() => setEditor({ mode: 'article' })}>
              + Article
            </button>
            <button
              type="button"
              className="product-btn product-btn--primary"
              onClick={() => setEditor({ mode: 'changelog' })}
            >
              + Release
            </button>
          </div>
        )}
      </header>

      <div className="docs-layout">
        {/* Section tabs */}
        <aside className="docs-section-rail" style={{
          background: C.surfLow, borderRight: `1px solid ${C.outlineVar}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0', gap: 4, flexShrink: 0,
        }}>
          {DOC_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.label}
              onClick={() => handleSectionChange(s.id)}
              style={{
                width: 52, padding: '10px 4px', border: 'none', borderRadius: 10, cursor: 'pointer',
                background: section === s.id ? C.white : 'transparent',
                boxShadow: section === s.id ? `0 1px 4px ${C.outlineVar}` : 'none',
                color: section === s.id ? C.navy : C.onSurfVar,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
              }}
            >
              <span style={{ fontSize: 18 }}>{s.icon}</span>
              <span style={{ fontSize: 8, fontWeight: 600, lineHeight: 1.2, textAlign: 'center' }}>
                {s.label.split(' ')[0]}
              </span>
            </button>
          ))}
        </aside>

        {section !== 'changelog' && (
          <DocSidebar
            section={section}
            pages={sectionPages}
            allPages={pages}
            activeSlug={effectiveSlug}
            onSelect={handleSelectArticle}
            search={search}
            onSearchChange={setSearch}
            loading={loading}
            globalSearch={section === 'wiki'}
          />
        )}

        <main className="docs-main-article" style={{ flex: 1, overflowY: 'auto', padding: section === 'changelog' ? '32px 48px 64px' : '24px 32px 64px' }}>
          {error && (
            <div style={{
              background: '#fdecea', color: C.red, padding: 14, borderRadius: 8,
              marginBottom: 20, fontSize: 13,
            }}>
              {error}
            </div>
          )}

          {loading && section === 'changelog' ? (
            <div style={{ textAlign: 'center', padding: 60 }}><Spin size={28} /></div>
          ) : section === 'changelog' ? (
            <ChangelogTimeline entries={changelog} />
          ) : contentLoading ? (
            <div style={{ textAlign: 'center', padding: 60 }}><Spin size={28} /></div>
          ) : displayedPage ? (
            <div className="docs-article-body" style={{ display: 'flex', gap: 24, maxWidth: 1100, margin: '0 auto' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {showWikiHero && (
                  <DocHero {...WIKI_HERO} />
                )}

                {!showWikiHero && (
                  <div style={{ marginBottom: 24 }}>
                    <span className="product-eyebrow">
                      {currentSectionMeta?.label?.toUpperCase()} · {displayedPage.slug}
                    </span>
                    {displayedPage.updatedAt && (
                      <span style={{ marginLeft: 12, fontSize: 12, color: C.outline }}>
                        Updated {new Date(displayedPage.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                )}

                <MarkdownContent content={displayedPage.content} hideH1={showWikiHero} onDocLink={handleDocLink} />
              </div>

              {headings.length > 0 && (
                <DocToc
                  headings={headings}
                  activeId={activeHeadingId}
                  onSelect={setActiveHeadingId}
                />
              )}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 80, color: C.onSurfVar }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>{currentSectionMeta?.icon}</div>
              <h2 style={{ fontFamily: C.head, color: C.navy, marginBottom: 8 }}>{currentSectionMeta?.label}</h2>
              <p style={{ fontSize: 14, maxWidth: 420, margin: '0 auto' }}>{currentSectionMeta?.description}</p>
            </div>
          )}
        </main>
      </div>

      {editor && (
        <DocEditorModal
          mode={editor.mode}
          initial={editor}
          onSave={editor.mode === 'changelog' ? handleSaveChangelog : handleSaveArticle}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}

function ChangelogTimeline({ entries }) {
  if (!entries.length) {
    return (
      <div style={{ textAlign: 'center', padding: 60, color: C.onSurfVar }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
        <p>No release notes yet. Superadmins can publish from the + Release button.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <h2 style={{ fontFamily: C.head, fontSize: 24, color: C.navy, marginBottom: 8 }}>Changelog</h2>
      <p style={{ fontSize: 13, color: C.onSurfVar, marginBottom: 32 }}>Release notes and platform updates for Mantra Forge.</p>

      <div style={{
        display: 'flex', flexDirection: 'column', gap: 28,
        borderLeft: `2px solid ${C.outlineVar}`, marginLeft: 8, paddingLeft: 28,
      }}>
        {entries.map((entry) => (
          <article key={entry.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span style={{
                fontFamily: C.mono, fontSize: 11, fontWeight: 700,
                padding: '3px 10px', borderRadius: 20,
                background: `${CATEGORY_COLORS[entry.category] || C.navy}18`,
                color: CATEGORY_COLORS[entry.category] || C.navy,
              }}>
                v{entry.version}
              </span>
              <span style={{ fontSize: 11, color: C.outline, fontFamily: C.mono }}>
                {new Date(entry.publishedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
              <span style={{ fontSize: 10, color: C.outline, textTransform: 'uppercase', fontFamily: C.mono }}>{entry.category}</span>
            </div>
            <h3 style={{ fontFamily: C.head, fontSize: 18, color: C.navy, margin: '0 0 12px' }}>{entry.title}</h3>
            <MarkdownContent content={entry.body} />
          </article>
        ))}
      </div>
    </div>
  );
}
