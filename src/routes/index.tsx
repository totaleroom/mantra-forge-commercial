import { Link, createFileRoute } from '@tanstack/react-router';
import { ArrowRight, BookOpen, Check, Globe, Sparkles, Terminal } from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { useAuth } from '../context/AuthContext.js';
import { LANDING_COPY } from '../data/landingCopy.js';
import { DEMO_SCENARIOS } from '../lib/studioV3Engine.js';

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  const { user, isSuperAdmin } = useAuth();
  const [lang, setLang] = useState<'id' | 'en'>('id');
  const [annual, setAnnual] = useState(true);
  const copy = LANDING_COPY[lang];

  return (
    <div className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#eae7e7] bg-[#fcf9f8]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="hover:opacity-85">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-[#444748] md:flex">
            <a href="#how-it-works" className="hover:text-[#1c1b1b]">
              {copy.nav.howItWorks}
            </a>
            <a href="#pricing" className="hover:text-[#1c1b1b]">
              {copy.nav.pricing}
            </a>
            <a href="#providers" className="hover:text-[#1c1b1b]">
              {copy.nav.providers}
            </a>
            <Link to="/docs" className="hover:text-[#1c1b1b]">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'id' ? 'en' : 'id'))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#444748] hover:bg-[#f0eded]"
            >
              <Globe className="h-3 w-3" />
              {lang.toUpperCase()}
            </button>

            {user ? (
              <Link
                to="/studio"
                search={{ demo: 'saas-crm' }}
                className="rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-1.5 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
              >
                {isSuperAdmin ? 'Studio (Admin)' : 'Studio'}
              </Link>
            ) : (
              <Link
                to="/signin"
                className="rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-1.5 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
              >
                {copy.nav.signIn}
              </Link>
            )}

            <Link
              to="/studio"
              search={{ demo: 'saas-crm' }}
              className="rounded-lg bg-[#FF4400] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#FF5511]"
            >
              {copy.nav.startFree}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="museum-grid border-b border-[#eae7e7]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-22">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#eae7e7] bg-[#ffffff] px-3 py-1 font-mono text-[11px] font-semibold text-[#444748]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF4400]" />
              Mantra Forge v3.0 · TanStack Start · Bun · Drizzle ORM · oRPC
            </span>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#1c1b1b] sm:text-5xl leading-[1.12]">
              {copy.hero.h1a}
              <br />
              <span className="text-[#444748]">{copy.hero.h1b}</span>
              <br />
              <span className="text-[#FF4400]">{copy.hero.h1accent}</span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[#444748]">{copy.hero.sub}</p>

            {/* Dual Honest CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/studio"
                search={{ demo: 'saas-crm' }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF4400] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#FF5511]"
              >
                {copy.hero.cta1}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/studio"
                search={{ mode: 'byok' }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#1c1b1b] bg-[#ffffff] px-5 py-3 text-sm font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
              >
                {copy.hero.cta2}
              </Link>

              <Link
                to="/docs"
                className="inline-flex items-center gap-1.5 px-3 py-3 text-xs font-semibold text-[#444748] hover:text-[#1c1b1b]"
              >
                <BookOpen className="h-4 w-4" />
                Baca Dokumentasi
              </Link>
            </div>
          </div>

          {/* Stats bar */}
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {copy.stats.map((st) => (
              <div
                key={st.label}
                className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 shadow-2xs"
              >
                <div className="font-mono text-2xl font-extrabold text-[#1c1b1b]">{st.num}</div>
                <div className="mt-1 text-xs font-bold text-[#1c1b1b]">{st.label}</div>
                <div className="mt-1 text-xs text-[#6b6969]">{st.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Instant Demo Scenarios */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
              Demo Instan Tanpa API Key
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
              Pilih blueprint dan uji 5 tahap Studio langsung di browser
            </h2>
          </div>
          <Link
            to="/studio"
            search={{ demo: 'saas-crm' }}
            className="text-xs font-semibold text-[#FF4400] hover:underline"
          >
            Buka Studio V3 -&gt;
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {DEMO_SCENARIOS.map((sc) => (
            <Link
              key={sc.id}
              to="/studio"
              search={{ demo: sc.id }}
              className="hover-lift flex flex-col justify-between rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 hover:border-[#1c1b1b]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#FF4400]">
                    {sc.label}
                  </span>
                  <Terminal className="h-3.5 w-3.5 text-[#6b6969]" />
                </div>
                <h3 className="text-base font-bold text-[#1c1b1b]">{sc.projectName}</h3>
                <p className="text-xs leading-relaxed text-[#444748]">{sc.oneLiner}</p>
              </div>
              <div className="mt-4 border-t border-[#f0eded] pt-3 font-mono text-[10px] text-[#6b6969]">
                {sc.stack.frontend} · {sc.stack.database}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-[#eae7e7] bg-[#ffffff] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
              {copy.how.badge}
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">{copy.how.h2}</h2>
            <p className="mt-2 text-sm text-[#444748]">{copy.how.sub}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {copy.how.steps.map((s) => (
              <div
                key={s.icon}
                className="rounded-2xl border border-[#eae7e7] bg-[#fcf9f8] p-5 space-y-2"
              >
                <span className="font-mono text-xs font-bold" style={{ color: s.c }}>
                  STEP {s.icon}
                </span>
                <h3 className="text-sm font-bold text-[#1c1b1b]">{s.title}</h3>
                <p className="text-xs leading-relaxed text-[#444748]">{s.body}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#eae7e7] bg-[#1c1b1b] p-5 text-white">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#FF4400]">
              {copy.how.insight.label}
            </div>
            <p className="mt-1.5 text-sm text-stone-200">{copy.how.insight.body}</p>
          </div>
        </div>
      </section>

      {/* Common Workflows */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-6">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            {copy.proof.badge}
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">{copy.proof.h2}</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {copy.proof.items.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-1.5"
            >
              <h3 className="text-sm font-bold text-[#1c1b1b]">{item.title}</h3>
              <p className="text-xs leading-relaxed text-[#444748]">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-[#eae7e7] bg-[#ffffff] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
                {copy.pricing.badge}
              </span>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
                {copy.pricing.h2}
              </h2>
              <p className="mt-1 text-sm text-[#444748]">{copy.pricing.sub}</p>
            </div>

            <div className="inline-flex rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`rounded-lg px-3 py-1.5 ${
                  !annual ? 'bg-[#1c1b1b] text-white' : 'text-[#444748]'
                }`}
              >
                {copy.pricing.monthly}
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`rounded-lg px-3 py-1.5 ${
                  annual ? 'bg-[#1c1b1b] text-white' : 'text-[#444748]'
                }`}
              >
                {copy.pricing.annual} {copy.pricing.annualSave}
              </button>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {copy.pricing.tiers.map((tier) => {
              const displayPrice =
                tier.price === 0
                  ? '$0'
                  : `$${annual ? (tier.price * 0.8).toFixed(1) : tier.price.toFixed(1)}`;
              return (
                <div
                  key={tier.id}
                  className={`flex flex-col justify-between rounded-2xl border p-6 ${
                    tier.popular
                      ? 'border-[#1c1b1b] bg-[#fcf9f8] shadow-sm'
                      : 'border-[#eae7e7] bg-[#ffffff]'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-[#1c1b1b]">{tier.label}</h3>
                      {tier.popular && (
                        <span className="rounded-full bg-[#FF4400] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                          TEAM
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-[#1c1b1b]">{displayPrice}</span>
                      {tier.period && <span className="text-xs text-[#6b6969]">{tier.period}</span>}
                    </div>
                    <p className="text-xs text-[#444748]">{tier.tagline}</p>

                    <ul className="space-y-2 pt-2">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-[#1c1b1b]">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803d]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2 border-t border-[#eae7e7] pt-4">
                    <Link
                      to={tier.id === 'free' ? '/studio' : '/signup'}
                      search={tier.id === 'free' ? { demo: 'saas-crm' } : undefined}
                      className={`block w-full rounded-xl py-2.5 text-center text-xs font-semibold ${
                        tier.popular
                          ? 'bg-[#FF4400] text-white hover:bg-[#FF5511]'
                          : 'bg-[#1c1b1b] text-white hover:opacity-90'
                      }`}
                    >
                      {tier.cta}
                    </Link>
                    <p className="text-[11px] text-[#6b6969]">{tier.hint}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-center text-xs text-[#6b6969]">{copy.pricing.footer}</p>
        </div>
      </section>

      {/* Providers */}
      <section id="providers" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[#1c1b1b]">
          {copy.providers.badge}
        </div>
        <div className="flex flex-wrap gap-2">
          {copy.providers.items.map((p) => (
            <span
              key={p.name}
              className="rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-1.5 text-xs font-semibold text-[#1c1b1b]"
            >
              {p.name}
            </span>
          ))}
        </div>
        <p className="text-xs text-[#6b6969]">{copy.providers.note}</p>
      </section>

      {/* Footer CTA */}
      <footer className="border-t border-[#eae7e7] bg-[#ffffff] py-12">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
          <div>
            <h2 className="text-xl font-bold text-[#1c1b1b]">{copy.finalCta.h2}</h2>
            <p className="mt-1 text-xs text-[#444748]">{copy.finalCta.sub}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/studio"
              search={{ demo: 'saas-crm' }}
              className="rounded-xl bg-[#FF4400] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#FF5511]"
            >
              {copy.finalCta.cta}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
