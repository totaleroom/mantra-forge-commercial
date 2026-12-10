import { Link, createFileRoute } from '@tanstack/react-router';
import { ArrowLeft, BookOpen, History, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import {
  LEARNING_NAV_GROUPS,
  OPERATIONS_NAV_GROUPS,
  WIKI_INTRO_SLUG,
  WIKI_NAV_GROUPS,
} from '../data/docNavigation.js';
import { orpc } from '../lib/orpc.js';

export const Route = createFileRoute('/docs')({
  validateSearch: (search: Record<string, unknown>): { slug?: string } => ({
    slug: typeof search.slug === 'string' && search.slug ? search.slug : undefined,
  }),
  component: DocsPage,
});

interface DocSummary {
  id: string;
  slug: string;
  title: string;
  category: string;
  audience: string;
  sortOrder: number;
}

interface DocPageFull extends DocSummary {
  content: string;
  updatedAt?: string | Date;
}

interface ChangelogRow {
  id: string;
  version: string;
  title: string;
  body: string;
  category: string;
  publishedAt: string | Date;
}

function SimpleMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const out: Array<{ type: 'h1' | 'h2' | 'h3' | 'code' | 'list' | 'p'; text: string }> = [];
    let inCode = false;
    let codeBuf: string[] = [];

    for (const raw of lines) {
      if (raw.startsWith('```')) {
        if (inCode) {
          out.push({ type: 'code', text: codeBuf.join('\n') });
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(raw);
        continue;
      }
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('### ')) out.push({ type: 'h3', text: line.slice(4) });
      else if (line.startsWith('## ')) out.push({ type: 'h2', text: line.slice(3) });
      else if (line.startsWith('# ')) out.push({ type: 'h1', text: line.slice(2) });
      else if (line.startsWith('- ') || line.startsWith('* ')) {
        out.push({ type: 'list', text: line.slice(2) });
      } else {
        out.push({ type: 'p', text: line });
      }
    }
    if (inCode && codeBuf.length > 0) {
      out.push({ type: 'code', text: codeBuf.join('\n') });
    }
    return out;
  }, [content]);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-[#1c1b1b]">
      {blocks.map((b, idx) => {
        if (b.type === 'h1') {
          return (
            <h1 key={idx} className="text-2xl font-extrabold tracking-tight text-[#1c1b1b] pt-2">
              {b.text}
            </h1>
          );
        }
        if (b.type === 'h2') {
          return (
            <h2
              key={idx}
              className="text-lg font-bold text-[#1c1b1b] border-b border-[#f0eded] pb-1 pt-4"
            >
              {b.text}
            </h2>
          );
        }
        if (b.type === 'h3') {
          return (
            <h3 key={idx} className="text-sm font-bold text-[#FF4400] pt-2">
              {b.text}
            </h3>
          );
        }
        if (b.type === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl bg-[#1c1b1b] p-4 font-mono text-xs text-stone-100"
            >
              {b.text}
            </pre>
          );
        }
        if (b.type === 'list') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2 text-[#444748]">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4400]" />
              <span>{b.text}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="text-[#444748]">
            {b.text}
          </p>
        );
      })}
    </div>
  );
}

function DocsPage() {
  const searchParams = Route.useSearch();
  const [pages, setPages] = useState<DocSummary[]>([]);
  const [changelog, setChangelog] = useState<ChangelogRow[]>([]);
  const [activeSlug, setActiveSlug] = useState<string>(searchParams.slug || WIKI_INTRO_SLUG);
  const [activeDoc, setActiveDoc] = useState<DocPageFull | null>(null);
  const [loadedSlug, setLoadedSlug] = useState<string>('');
  const [tab, setTab] = useState<'docs' | 'changelog'>('docs');
  const [query, setQuery] = useState('');
  const loadingDoc = tab === 'docs' && loadedSlug !== activeSlug;

  useEffect(() => {
    void (async () => {
      try {
        const [listRes, logRes] = await Promise.all([orpc.docs.list(), orpc.docs.changelog()]);
        setPages((listRes.pages || []) as DocSummary[]);
        setChangelog((logRes.entries || []) as unknown as ChangelogRow[]);
      } catch {
        // Ignore network fetch error on initial render
      }
    })();
  }, []);

  useEffect(() => {
    if (tab !== 'docs' || !activeSlug) return;
    let cancelled = false;
    orpc.docs
      .bySlug({ slug: activeSlug })
      .then((res) => {
        if (!cancelled) setActiveDoc((res.page || null) as unknown as DocPageFull | null);
      })
      .catch(() => {
        if (!cancelled) setActiveDoc(null);
      })
      .finally(() => {
        if (!cancelled) setLoadedSlug(activeSlug);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug, tab]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) => p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q)
    );
  }, [pages, query]);

  const navGroups = useMemo(
    () => [...WIKI_NAV_GROUPS, ...OPERATIONS_NAV_GROUPS, ...LEARNING_NAV_GROUPS],
    []
  );

  return (
    <div className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b]">
      <header className="sticky top-0 z-20 border-b border-[#eae7e7] bg-[#fcf9f8]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link to="/">
              <BrandLogo />
            </Link>
            <span className="hidden rounded-md bg-[#ffffff] border border-[#eae7e7] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#444748] sm:inline">
              Documentation Hub
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('docs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === 'docs'
                  ? 'bg-[#1c1b1b] text-white'
                  : 'border border-[#eae7e7] bg-white text-[#444748]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Panduan
            </button>
            <button
              type="button"
              onClick={() => setTab('changelog')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === 'changelog'
                  ? 'bg-[#1c1b1b] text-white'
                  : 'border border-[#eae7e7] bg-white text-[#444748]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Changelog
            </button>
            <Link
              to="/studio"
              search={{ demo: 'saas-crm' }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FF4400] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FF5511]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#6b6969]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari artikel..."
              className="w-full rounded-xl border border-[#eae7e7] bg-[#ffffff] py-2 pl-8 pr-3 text-xs focus:border-[#1c1b1b] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4 space-y-4">
            {query.trim() ? (
              <div className="space-y-1">
                <div className="font-mono text-[10px] font-semibold uppercase text-[#6b6969]">
                  Hasil Pencarian ({filteredPages.length})
                </div>
                {filteredPages.map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => {
                      setTab('docs');
                      setActiveSlug(p.slug);
                    }}
                    className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                      activeSlug === p.slug && tab === 'docs'
                        ? 'bg-[#1c1b1b] font-semibold text-white'
                        : 'text-[#444748] hover:bg-[#fcf9f8]'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            ) : (
              navGroups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#6b6969]">
                    {group.label}
                  </div>
                  {group.items.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => {
                        setTab('docs');
                        setActiveSlug(item.slug);
                      }}
                      className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs ${
                        activeSlug === item.slug && tab === 'docs'
                          ? 'bg-[#1c1b1b] font-semibold text-white'
                          : 'text-[#444748] hover:bg-[#fcf9f8]'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9">
          {tab === 'changelog' ? (
            <div className="space-y-4">
              {changelog.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-6 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-[#FF4400]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#FF4400]">
                      {entry.version}
                    </span>
                    <span className="font-mono text-[11px] text-[#6b6969]">
                      {entry.category} · {new Date(entry.publishedAt).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#1c1b1b]">{entry.title}</h2>
                  <p className="text-xs leading-relaxed text-[#444748]">{entry.body}</p>
                </article>
              ))}
            </div>
          ) : (
            <article className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-6 sm:p-8">
              {loadingDoc ? (
                <div className="py-12 text-center text-xs text-[#6b6969]">Memuat artikel...</div>
              ) : activeDoc ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6b6969]">
                    <span className="rounded bg-[#f0eded] px-2 py-0.5 text-[#1c1b1b]">
                      {activeDoc.category}
                    </span>
                    <span>· audience: {activeDoc.audience}</span>
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#1c1b1b]">
                    {activeDoc.title}
                  </h1>
                  <SimpleMarkdown content={activeDoc.content} />
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[#6b6969]">
                  Artikel tidak tersedia atau memerlukan hak akses Team/Admin.
                </div>
              )}
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
