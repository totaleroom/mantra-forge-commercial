import React, { useState } from 'react';
import { Menu, X, ArrowRight, Check } from 'lucide-react';
import LandingHeroDemo from './components/landing/LandingHeroDemo';
import { LANDING_COPY } from './data/landingCopy';
import { SEO_FOOTER_LINKS } from './data/seoConstants';

export default function MantraLanding({ session, onStartStudio, onNavigateDocs }) {
  const [lang, setLang] = useState('id');
  const [annual, setAnnual] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const C = LANDING_COPY[lang] || LANDING_COPY.id;
  const price = (t) => (annual && t.price > 0 ? (t.price * 0.8).toFixed(2) : t.price.toFixed(2));

  return (
    <main
      itemScope
      itemType="http://schema.org/SoftwareApplication"
      className="bg-background text-on-background min-h-screen flex flex-col font-body-md overflow-x-hidden antialiased"
    >
      <meta itemProp="name" content="Mantra Forge" />
      <meta itemProp="applicationCategory" content="DeveloperApplication" />

      {/* ── 3-ZONE TOP NAVIGATION BAR ── */}
      <header className="sticky top-0 z-50 w-full bg-surface/95 backdrop-blur-md border-b border-museum-gray">
        <div className="max-w-7xl mx-auto px-5 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="/"
            className="font-display-xl text-on-background text-xl tracking-tight font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 512 512" className="w-6 h-6 shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M 100,380 L 100,180 L 200,240 L 256,160 L 312,240 L 412,180 L 412,380 L 350,330 L 256,380 L 162,330 Z" fill="#FF4400" />
              <path d="M 380,60 L 386,95 L 415,80 L 392,100 L 420,120 L 386,105 L 380,140 L 374,105 L 340,120 L 368,100 L 345,80 L 374,95 Z" fill="#F7D060" />
            </svg>
            <span>Mantra Forge</span>
          </a>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            <a href="#section-how" className="text-xs font-medium text-secondary hover:text-on-background transition-colors whitespace-nowrap">
              {lang === 'id' ? 'Cara Kerja' : C.nav.howItWorks}
            </a>
            <a href="#section-layers" className="text-xs font-medium text-secondary hover:text-on-background transition-colors whitespace-nowrap">
              {lang === 'id' ? 'Output Pack' : 'Output Pack'}
            </a>
            <a href="#section-pricing" className="text-xs font-medium text-secondary hover:text-on-background transition-colors whitespace-nowrap">
              {lang === 'id' ? 'Harga' : C.nav.pricing}
            </a>
            <button
              type="button"
              onClick={onNavigateDocs}
              className="text-xs font-medium text-secondary hover:text-on-background transition-colors whitespace-nowrap cursor-pointer bg-transparent border-0 p-0"
            >
              Docs
            </button>
          </nav>

          {/* Zone 3: Single Primary CTA + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onStartStudio()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{session ? (lang === 'id' ? 'Buka Studio' : 'Open Studio') : lang === 'id' ? 'Buka Studio' : 'Launch Studio'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              className="md:hidden p-2 rounded-lg border border-museum-gray text-on-background cursor-pointer"
              aria-label={mobileNavOpen ? 'Tutup menu' : 'Buka menu'}
              onClick={() => setMobileNavOpen((o) => !o)}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-museum-gray bg-surface px-5 py-4 flex flex-col gap-3 text-sm">
            <a href="#section-how" onClick={() => setMobileNavOpen(false)} className="text-on-background font-medium">
              {lang === 'id' ? 'Cara Kerja' : C.nav.howItWorks}
            </a>
            <a href="#section-layers" onClick={() => setMobileNavOpen(false)} className="text-on-background font-medium">
              Output Pack
            </a>
            <a href="#section-pricing" onClick={() => setMobileNavOpen(false)} className="text-on-background font-medium">
              {lang === 'id' ? 'Harga' : C.nav.pricing}
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onNavigateDocs?.();
              }}
              className="text-left text-on-background font-medium cursor-pointer bg-transparent border-0 p-0"
            >
              Docs
            </button>
          </div>
        )}
      </header>

      {/* ── HERO SECTION ── */}
      <section className="max-w-7xl mx-auto w-full px-5 lg:px-10 pt-12 lg:pt-20 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left 6 cols: Value Proposition */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <div className="font-mono-code text-[11px] uppercase tracking-wider text-secondary mb-4">
              {lang === 'id'
                ? 'Studio V3 · BYOK Context Engine · Cursor & Claude Ready'
                : 'Studio V3 · BYOK Context Engine · Cursor & Claude Ready'}
            </div>

            <h1 className="font-display-xl text-4xl sm:text-5xl lg:text-[54px] leading-[1.08] tracking-tight font-bold text-on-background mb-5">
              {C.hero.h1a} {C.hero.h1b}
            </h1>

            <p className="text-base sm:text-lg text-primary font-medium mb-4">
              {C.hero.h1accent}
            </p>

            <p className="text-sm sm:text-base text-secondary leading-relaxed mb-8 max-w-xl">
              {C.hero.sub}
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-10">
              <button
                type="button"
                onClick={() => onStartStudio()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <span>{lang === 'id' ? 'Buka Studio Gratis' : C.hero.cta1}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href="#section-how"
                className="inline-flex items-center justify-center px-5 py-3 rounded-lg border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-on-background text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                {lang === 'id' ? 'Lihat Alur Studio' : C.hero.cta2}
              </a>
            </div>

            {/* Clean Typographic Stats */}
            <div className="w-full border-t border-museum-gray pt-6 grid grid-cols-2 sm:grid-cols-4 gap-5">
              {C.stats.map((s, i) => (
                <div key={i}>
                  <div className="font-display-xl text-2xl sm:text-3xl font-bold text-on-background tabular-nums">
                    {s.num}
                  </div>
                  <div className="text-xs font-semibold text-on-background mt-1">{s.label}</div>
                  <div className="text-[11px] text-secondary mt-0.5">{s.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 6 cols: Interactive Studio V3 Hero Demo */}
          <div className="lg:col-span-6 w-full">
            <LandingHeroDemo onLaunchScenario={(scenarioId) => onStartStudio(scenarioId)} />
          </div>
        </div>
      </section>

      {/* ── SECTION: 4-MODE STUDIO V3 WORKFLOW ── */}
      <section id="section-how" className="border-t border-museum-gray bg-surface py-20 px-5 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <div className="font-mono-code text-[11px] uppercase tracking-wider text-primary font-semibold mb-2">
              {C.how.badge}
            </div>
            <h2 className="font-display-xl text-3xl sm:text-4xl font-bold text-on-background tracking-tight mb-3">
              {C.how.h2}
            </h2>
            <p className="text-sm sm:text-base text-secondary leading-relaxed">{C.how.sub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {C.how.steps.map((s, i) => (
              <div
                key={i}
                className="bg-surface-container-lowest border border-museum-gray rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="font-mono-code text-xs font-bold text-primary mb-4 tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <h3 className="text-base font-bold text-on-background mb-2">{s.title}</h3>
                  <p className="text-xs text-secondary leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SECTION: OUTPUT CONTEXT PACK LAYERS ── */}
      <section id="section-layers" className="border-t border-museum-gray py-20 px-5 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <div className="font-mono-code text-[11px] uppercase tracking-wider text-primary font-semibold mb-2">
              {C.layers.badge}
            </div>
            <h2 className="font-display-xl text-3xl sm:text-4xl font-bold text-on-background tracking-tight mb-3">
              {C.layers.h2}
            </h2>
            <p className="text-sm sm:text-base text-secondary leading-relaxed">{C.layers.sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
            {C.layers.items.map((item, i) => (
              <div
                key={i}
                className="bg-surface-container-lowest border border-museum-gray rounded-xl p-6 flex flex-col"
              >
                <div className="flex items-baseline justify-between mb-4">
                  <span className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-secondary">
                    {item.tier}
                  </span>
                  <span className="font-mono-code text-2xl font-bold text-primary tabular-nums">
                    {item.files}
                  </span>
                </div>
                <h3 className="text-base font-bold text-on-background mb-2">{item.label}</h3>
                <p className="text-xs text-secondary leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SECTION: PRICING ── */}
      <section id="section-pricing" className="border-t border-museum-gray bg-surface py-20 px-5 lg:px-10">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl">
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-primary font-semibold mb-2">
                {C.pricing.badge}
              </div>
              <h2 className="font-display-xl text-3xl sm:text-4xl font-bold text-on-background tracking-tight mb-2">
                {C.pricing.h2}
              </h2>
              <p className="text-sm text-secondary">{C.pricing.sub}</p>
            </div>

            <div className="inline-flex items-center bg-surface-container border border-museum-gray rounded-lg p-1 self-start">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  !annual ? 'bg-surface-container-lowest text-on-background font-semibold border border-museum-gray' : 'text-secondary'
                }`}
              >
                {C.pricing.monthly}
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  annual ? 'bg-surface-container-lowest text-on-background font-semibold border border-museum-gray' : 'text-secondary'
                }`}
              >
                {C.pricing.annual} · {C.pricing.annualSave}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {C.pricing.tiers.map((tier) => (
              <div
                key={tier.id}
                className={`bg-surface-container-lowest border rounded-xl p-7 flex flex-col ${
                  tier.popular ? 'border-primary' : 'border-museum-gray'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono-code text-xs font-bold uppercase tracking-wider text-on-background">
                    {tier.label}
                  </span>
                  {tier.popular && (
                    <span className="font-mono-code text-[10px] font-semibold uppercase text-primary">
                      Rekomendasi
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="font-display-xl text-4xl font-bold text-on-background tabular-nums">
                    {tier.price === 0 ? (lang === 'id' ? 'Gratis' : 'Free') : `$${price(tier)}`}
                  </span>
                  {tier.period && <span className="font-mono-code text-xs text-secondary">{tier.period}</span>}
                </div>

                <p className="text-xs text-secondary mb-6 leading-relaxed">{tier.tagline}</p>

                <button
                  type="button"
                  onClick={() => onStartStudio()}
                  className={`w-full py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer mb-6 ${
                    tier.popular
                      ? 'bg-primary hover:bg-primary-accent text-white'
                      : 'bg-on-background hover:bg-on-background/90 text-white'
                  }`}
                >
                  {tier.cta}
                </button>

                <ul className="space-y-2.5 pt-4 border-t border-museum-gray text-xs text-on-background">
                  {tier.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SECTION: BYOK PROVIDERS ── */}
      <section id="section-providers" className="border-t border-museum-gray py-16 px-5 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="font-mono-code text-[11px] uppercase tracking-wider text-primary font-semibold mb-1">
                {C.providers.badge}
              </div>
              <h2 className="font-display-xl text-2xl sm:text-3xl font-bold text-on-background">
                {lang === 'id' ? 'Ekosistem BYOK Kompatibel' : 'Compatible BYOK Ecosystem'}
              </h2>
            </div>
            <p className="text-xs text-secondary max-w-md">{C.providers.note}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {C.providers.items.map((item, i) => (
              <div
                key={i}
                className="border border-museum-gray bg-surface-container-lowest rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="text-sm font-bold text-on-background">{item.name}</div>
                <div className="font-mono-code text-[10px] uppercase text-secondary">
                  {item.note || 'BYOK Key'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER (Includes Language Toggle out of Top Bar) ── */}
      <footer className="border-t border-museum-gray bg-surface py-10 px-5 lg:px-10 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 text-xs text-secondary">
          <div className="flex items-center gap-4">
            <span className="font-mono-code text-[11px]">© 2026 Mantra Forge</span>
            <span className="text-museum-gray">·</span>
            <div className="inline-flex items-center gap-1" aria-label="Language">
              {['id', 'en'].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono-code uppercase cursor-pointer ${
                    lang === l ? 'bg-on-background text-white font-semibold' : 'text-secondary hover:text-on-background'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <nav className="flex flex-wrap gap-x-6 gap-y-2 font-mono-code text-[11px]" aria-label="Footer">
            <button
              type="button"
              onClick={onNavigateDocs}
              className="hover:text-primary transition-colors cursor-pointer bg-transparent border-0 p-0 text-secondary"
            >
              Docs
            </button>
            {SEO_FOOTER_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-primary transition-colors">
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </main>
  );
}
