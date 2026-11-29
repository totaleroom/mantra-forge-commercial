import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  BookOpen,
  Sparkles,
  Zap,
  DollarSign,
  ThumbsUp,
  AlertTriangle,
  Ban,
  MessageSquare,
  Check,
  Star,
  Layers,
  ArrowRight
} from 'lucide-react';
import { TECH_DATABASE } from '../../data/techDatabase.js';
import { EDUCATIONAL_DICTIONARY } from '../../data/educationalDictionary.js';

export default function TechKnowledgeModal({
  isOpen,
  onClose,
  selectedTechKey = null,
  onSelectTech = null,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [currentTechKey, setCurrentTechKey] = useState(selectedTechKey || 'nextjs');

  // Update currentTechKey when selectedTechKey prop changes
  React.useEffect(() => {
    if (selectedTechKey) {
      setCurrentTechKey(selectedTechKey);
    }
  }, [selectedTechKey]);

  // Flatten all tech options for searching
  const allTechList = useMemo(() => {
    const list = [];
    for (const [catKey, catVal] of Object.entries(TECH_DATABASE)) {
      if (!catVal?.options) continue;
      for (const [techKey, techVal] of Object.entries(catVal.options)) {
        const edu = EDUCATIONAL_DICTIONARY[techKey];
        list.push({
          key: techKey,
          categoryKey: catKey,
          categoryLabel: catVal.label || catKey,
          label: techVal.label || techKey,
          score: techVal.score || 7.0,
          sent: techVal.sent || 'positive',
          bench: techVal.bench || '',
          cost: techVal.cost || '',
          reddit: techVal.reddit || '',
          pros: techVal.pros || [],
          cons: techVal.cons || [],
          avoid: techVal.avoid || [],
          background: edu?.background || techVal.bench || 'No detailed background available.',
          pairsWellWith: edu?.pairsWellWith || [],
          conflictsWith: edu?.conflictsWith || []
        });
      }
    }
    return list;
  }, []);

  const categories = useMemo(() => {
    const cats = [{ id: 'all', label: 'All Technologies' }];
    for (const [catKey, catVal] of Object.entries(TECH_DATABASE)) {
      if (catVal?.options && Object.keys(catVal.options).length > 0) {
        cats.push({ id: catKey, label: catVal.label || catKey });
      }
    }
    return cats;
  }, []);

  const filteredTechList = useMemo(() => {
    return allTechList.filter((item) => {
      const matchesCat = activeCategory === 'all' || item.categoryKey === activeCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.background.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [allTechList, activeCategory, searchQuery]);

  const activeTech = useMemo(() => {
    return allTechList.find((t) => t.key === currentTechKey) || filteredTechList[0] || allTechList[0];
  }, [allTechList, currentTechKey, filteredTechList]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-surface-container-lowest border border-museum-gray rounded-2xl shadow-2xl flex flex-col overflow-hidden text-on-background font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-museum-gray flex items-center justify-between bg-surface/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold font-display-xl text-on-background flex items-center gap-2">
                Tech Stack Knowledge Library
                <span className="text-[10px] font-body-md font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                  Beginner & Pro Guide
                </span>
              </h3>
              <p className="text-xs text-secondary">
                Pelajari latar belakang, perbandingan performa, benchmark, dan biaya setiap opsi arsitektur sebelum memilih.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-secondary hover:text-on-background hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="px-5 py-3 border-b border-museum-gray bg-surface-container-low/40 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari teknologi, framework, database (e.g. Next.js, Postgres, Hono, Supabase)..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-surface border border-museum-gray text-xs font-body-md text-on-background placeholder:text-secondary focus:outline-none focus:border-primary"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-secondary hover:text-on-background"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
            <select
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-surface border border-museum-gray text-xs font-body-md text-on-background focus:outline-none focus:border-primary cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Body: Left List + Right Detail */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
          {/* Tech List Sidebar (4 cols on medium+) */}
          <div className="md:col-span-4 border-r border-museum-gray overflow-y-auto p-2.5 space-y-1 bg-surface-container-low/20 scrollbar-thin">
            <div className="text-[10px] font-body-md font-bold uppercase tracking-wider text-secondary px-2 py-1 flex items-center justify-between">
              <span>Technologies ({filteredTechList.length})</span>
            </div>
            {filteredTechList.length === 0 ? (
              <div className="p-4 text-center text-xs text-secondary">
                Tidak ada teknologi yang cocok dengan pencarian.
              </div>
            ) : (
              filteredTechList.map((t) => {
                const isSelected = activeTech?.key === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setCurrentTechKey(t.key)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-body-md transition-colors flex items-center justify-between cursor-pointer border ${
                      isSelected
                        ? 'bg-primary/10 text-primary border-primary/30 font-bold shadow-2xs'
                        : 'bg-surface hover:bg-surface-container text-on-background border-transparent'
                    }`}
                  >
                    <div className="flex flex-col truncate pr-2">
                      <span className="truncate">{t.label}</span>
                      <span className="text-[10px] text-secondary truncate">{t.categoryLabel}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-surface-container-high text-secondary flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                        {t.score}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Tech Detail View (8 cols on medium+) */}
          <div className="md:col-span-8 overflow-y-auto p-5 space-y-4 bg-surface scrollbar-thin">
            {activeTech ? (
              <>
                {/* Tech Title & Badges */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-museum-gray">
                  <div>
                    <span className="text-[10px] font-body-md uppercase tracking-wider text-primary font-bold">
                      {activeTech.categoryLabel}
                    </span>
                    <h2 className="text-xl font-bold font-display-xl text-on-background mt-0.5">
                      {activeTech.label}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-surface-container border border-museum-gray text-xs font-body-md flex items-center gap-1 font-semibold">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      Score: {activeTech.score}/10
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-body-md font-bold border ${
                        activeTech.sent === 'positive'
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-300'
                          : activeTech.sent === 'mixed'
                          ? 'bg-amber-500/10 text-amber-600 border-amber-300'
                          : 'bg-rose-500/10 text-rose-600 border-rose-300'
                      }`}
                    >
                      {activeTech.sent === 'positive'
                        ? '👍 Positive'
                        : activeTech.sent === 'mixed'
                        ? '⚖️ Mixed'
                        : '⚠️ Caution'}
                    </span>
                  </div>
                </div>

                {/* Concept & Background */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-body-md font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    <span>Latar Belakang & Konsep (Untuk Awam)</span>
                  </h4>
                  <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-museum-gray text-xs leading-relaxed text-on-background/90">
                    {activeTech.background}
                  </div>
                </div>

                {/* Benchmarks & Performance */}
                {activeTech.bench && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-body-md font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-primary" />
                      <span>Benchmark & Real-World Speed</span>
                    </h4>
                    <div className="p-3 rounded-xl bg-surface-container-low border border-museum-gray text-xs font-body-md leading-relaxed text-on-background/80">
                      {activeTech.bench}
                    </div>
                  </div>
                )}

                {/* Cost Reality */}
                {activeTech.cost && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-body-md font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Realitas Biaya (Cost Reality)</span>
                    </h4>
                    <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-300/40 text-xs font-body-md leading-relaxed text-on-background/80">
                      {activeTech.cost}
                    </div>
                  </div>
                )}

                {/* Pros and Cons Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Pros */}
                  {activeTech.pros && activeTech.pros.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-300/40 space-y-2">
                      <h5 className="text-[11px] font-body-md font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Kelebihan (Pros)</span>
                      </h5>
                      <ul className="space-y-1 text-xs text-on-background/80">
                        {activeTech.pros.map((p, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-emerald-600 font-bold">✓</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Cons */}
                  {activeTech.cons && activeTech.cons.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-rose-500/5 border border-rose-300/40 space-y-2">
                      <h5 className="text-[11px] font-body-md font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Kekurangan (Cons)</span>
                      </h5>
                      <ul className="space-y-1 text-xs text-on-background/80">
                        {activeTech.cons.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-rose-600 font-bold">✗</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Avoid If */}
                {activeTech.avoid && activeTech.avoid.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-300/40 space-y-1.5">
                    <h5 className="text-[11px] font-body-md font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                      <Ban className="w-3.5 h-3.5" />
                      <span>Hindari Penggunaan Jika (Avoid If)</span>
                    </h5>
                    <ul className="space-y-1 text-xs text-on-background/80">
                      {activeTech.avoid.map((a, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-amber-600 font-bold">⚠</span>
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Reddit / Community Sentiment */}
                {activeTech.reddit && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-body-md font-bold uppercase tracking-wider text-secondary flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-primary" />
                      <span>Opini Komunitas Developer (Reddit / Hacker News)</span>
                    </h4>
                    <blockquote className="p-3.5 rounded-xl bg-surface-container-low border border-museum-gray text-xs italic text-on-background/80 leading-relaxed">
                      "{activeTech.reddit}"
                    </blockquote>
                  </div>
                )}

                {/* Apply Button */}
                {onSelectTech && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTech(activeTech.key, activeTech.categoryKey);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary-accent transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Check className="w-4 h-4" />
                      <span>Pilih {activeTech.label} untuk Blueprint</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="p-8 text-center text-secondary">
                Pilih teknologi dari daftar untuk melihat dokumentasi edukasi lengkap.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
