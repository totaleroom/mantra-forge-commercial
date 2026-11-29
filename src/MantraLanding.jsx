import { useState } from "react";
import MantraWorkflowEnhanced from "./MantraWorkflowEnhanced";
import MantraAudioEngine from "./components/MantraAudioEngine";
import LandingHeroDemo from "./components/landing/LandingHeroDemo";
import { LANDING_COPY } from "./data/landingCopy";
import { SEO_FOOTER_LINKS, SEO_FAQ } from "./data/seoConstants";
import { Menu, X } from "lucide-react";

export default function MantraLanding({ session, onStartWorkspace }) {
  const [lang, setLang] = useState("en");
  const [annual, setAnnual] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const C = LANDING_COPY[lang];
  const price = (t) => annual && t.price > 0 ? (t.price * 0.8).toFixed(2) : t.price.toFixed(2);

  return (
    <main itemScope itemType="http://schema.org/SoftwareApplication" className="bg-background text-on-background min-h-screen flex flex-col font-body-md overflow-x-hidden selection:bg-primary-fixed selection:text-on-primary-fixed selection:bg-ambient-glow antialiased">
      <meta itemProp="name" content="Mantra Forge" />
      <meta itemProp="applicationCategory" content="DeveloperApplication" />
      <MantraAudioEngine />

      {/* ── NAVIGATION BAR ── */}
      <nav className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl border-b border-museum-gray px-margin-page py-4 flex justify-between items-center transition-all duration-300">
        <div className="flex items-center gap-4">
          <div className="font-display-xl text-primary text-2xl tracking-tighter font-semibold select-none flex items-center gap-2">
            {/* Custom Mantra Crown SVG Logo */}
            <svg viewBox="0 0 512 512" style={{width: 24, height: 24, verticalAlign: 'middle'}} fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M 100,380 L 100,180 L 200,240 L 256,160 L 312,240 L 412,180 L 412,380 L 350,330 L 256,380 L 162,330 Z" fill="#FF4400" />
              <path d="M 380,60 L 386,95 L 415,80 L 392,100 L 420,120 L 386,105 L 380,140 L 374,105 L 340,120 L 368,100 L 345,80 L 374,95 Z" fill="#F7D060" />
            </svg>
            Mantra
          </div>
          <span className="font-mono-code text-[9px] text-secondary/60 bg-museum-gray px-2.5 py-1 rounded border border-museum-gray/30 translate-y-[2px] hidden sm:inline-block uppercase font-bold tracking-wider">Mantra for Vibecoder</span>
        </div>

        <div className="flex items-center gap-8">
          <div className="hidden md:flex landing-nav-links-desktop gap-6 items-center">
            <a href="#section-how" onMouseEnter={() => window.__MantraAudio?.playSound("hover")} onClick={() => window.__MantraAudio?.playSound("click")} className="nav-link font-label-caps text-xs tracking-widest text-secondary hover:text-primary transition-colors">{C.nav.howItWorks}</a>
            <a href="#section-pricing" onMouseEnter={() => window.__MantraAudio?.playSound("hover")} onClick={() => window.__MantraAudio?.playSound("click")} className="nav-link font-label-caps text-xs tracking-widest text-secondary hover:text-primary transition-colors">{C.nav.pricing}</a>
            <a href="#section-providers" onMouseEnter={() => window.__MantraAudio?.playSound("hover")} onClick={() => window.__MantraAudio?.playSound("click")} className="nav-link font-label-caps text-xs tracking-widest text-secondary hover:text-primary transition-colors">{C.nav.providers}</a>
          </div>

          <button
            type="button"
            className="landing-mobile-menu-btn"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileNavOpen((o) => !o)}
          >
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {/* Language toggle */}
          <div className="flex gap-1 bg-museum-gray/80 border border-museum-gray/30 rounded-lg p-1">
            {["en", "id"].map(l => (
              <button 
                key={l} 
                onMouseEnter={() => window.__MantraAudio?.playSound("hover")}
                onClick={() => { window.__MantraAudio?.playSound("click"); setLang(l); }} 
                className={`min-h-[44px] min-w-[44px] px-3 py-2 rounded text-[10px] font-mono-code font-bold cursor-pointer transition-all duration-300 ${lang === l ? 'bg-surface border border-museum-gray/40 shadow-sm text-primary' : 'text-secondary/50 border border-transparent'}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onMouseEnter={() => window.__MantraAudio?.playSound("hover")}
            onClick={() => { window.__MantraAudio?.playSound("click"); onStartWorkspace(); }}
            className="bg-on-background text-on-secondary font-mono-code text-[11px] px-4 py-2.5 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/navbtn"
          >
            <span className="relative z-10">
              {session ? (lang === 'en' ? 'Open Workspace →' : 'Buka Workspace →') : C.nav.startFree}
            </span>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/navbtn:translate-x-full transition-transform duration-1000" />
          </button>
        </div>
      </nav>

      <div className={`landing-mobile-drawer${mobileNavOpen ? ' is-open' : ''}`}>
        <a href="#section-how" onClick={() => { setMobileNavOpen(false); window.__MantraAudio?.playSound("click"); }}>{C.nav.howItWorks}</a>
        <a href="#section-pricing" onClick={() => { setMobileNavOpen(false); window.__MantraAudio?.playSound("click"); }}>{C.nav.pricing}</a>
        <a href="#section-providers" onClick={() => { setMobileNavOpen(false); window.__MantraAudio?.playSound("click"); }}>{C.nav.providers}</a>
      </div>

      {/* ── HERO SECTION ── */}
      <section className="landing-section px-margin-page pt-[140px] pb-16 max-w-container-max mx-auto w-full relative z-10 flex flex-col items-center">
        {/* Fading grid lines background */}
        <div className="absolute inset-0 grid-pattern pointer-events-none z-0 opacity-40"></div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-16 gap-y-12 items-start w-full relative z-10 mt-4">
          
          {/* Left Column */}
          <div className="flex flex-col items-start lg:col-span-7">
            <h1 className="font-display-xl text-[48px] sm:text-[68px] lg:text-[76px] leading-[1.05] text-on-background tracking-tight font-medium mb-6 motion-fade-up">
              {C.hero.h1a}<br/>
              {C.hero.h1b}
            </h1>
            <p className="font-display-xl text-[24px] sm:text-[32px] text-primary italic font-normal tracking-wide mt-2 mb-6 border-b border-museum-gray/60 pb-4 w-full motion-fade-up motion-delay-1">
              {C.hero.h1accent}
            </p>

            <p className="font-body-md text-secondary leading-relaxed text-base lg:text-lg mb-8 max-w-[480px] motion-fade-up motion-delay-2">
              {C.hero.sub}
            </p>

            <div className="flex flex-wrap gap-4 mb-8 motion-fade-up motion-delay-3">
              <button onClick={onStartWorkspace} className="bg-on-background text-on-secondary font-mono-code text-xs px-8 py-4 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/cta">
                <span className="relative z-10 uppercase tracking-widest">{C.hero.cta1}</span>
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/cta:translate-x-full transition-transform duration-1000"></div>
              </button>
              <a href="#section-how" className="border border-museum-gray font-mono-code text-xs px-8 py-4 rounded-lg hover:bg-museum-gray transition-all text-secondary hover:text-on-background uppercase tracking-widest flex items-center justify-center">
                {C.hero.cta2}
              </a>
            </div>

            {/* Grid Stats */}
            <div className="w-full border-t border-b border-museum-gray/80 py-6 my-6 grid grid-cols-2 gap-x-12 gap-y-6">
              {C.stats.map((s, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <span className="font-mono-code text-[9px] text-secondary/50 uppercase tracking-widest font-bold">Statistic 0{i + 1}</span>
                  <span className="font-display-xl text-[38px] font-medium text-primary leading-none my-1 select-all">{s.num}</span>
                  <span className="font-body-sm text-[13px] text-on-background font-bold leading-tight">{s.label}</span>
                  <span className="font-mono-code text-[10px] text-secondary/70 leading-normal">{s.sub}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column — workspace-aligned live preview */}
          <div className="w-full lg:col-span-5 relative group mt-4 lg:mt-0">
            <div className="absolute -inset-4 bg-ambient-glow opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-1000 pointer-events-none rounded-[32px]" />
            <LandingHeroDemo />
          </div>
        </div>
      </section>

      {/* ── SECTION: WHY IT WORKS ── */}
      <section id="section-how" className="landing-section px-margin-page py-24 max-w-container-max mx-auto w-full relative z-10 border-t border-museum-gray/60">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="font-label-caps text-xs text-secondary/60 uppercase tracking-widest font-semibold mb-3">{C.how.badge}</div>
          <h2 className="font-display-xl text-[36px] sm:text-[48px] text-on-background font-medium mb-6 max-w-3xl leading-snug">{C.how.h2}</h2>
          <p className="font-body-md text-secondary max-w-2xl text-base sm:text-lg leading-relaxed">{C.how.sub}</p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {C.how.steps.map((s, i) => (
            <div key={i} className="border border-museum-gray bg-surface-container-lowest/60 backdrop-blur-xl rounded-2xl p-6 flex flex-col relative group overflow-hidden">
              <div className="absolute top-0 right-0 p-4 font-mono-code text-secondary/15 text-5xl font-bold transition-colors group-hover:text-primary/10 select-none">
                {s.icon}
              </div>
              <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider mb-6" style={{ color: s.c }}>
                Step {s.icon}
              </div>
              <h3 className="font-body-md text-on-background font-semibold text-base mb-3">{s.title}</h3>
              <p className="font-body-sm text-[13px] text-secondary leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        {/* Interactive horizontal workflow graph */}
        <div className="w-full mb-16 fade-up">
          <MantraWorkflowEnhanced />
        </div>

        {/* Tactical insight board */}
        <div className="border border-museum-gray bg-surface-container-lowest/80 backdrop-blur-xl rounded-2xl p-8 relative flex flex-col md:flex-row gap-6 items-start">
          <div className="font-mono-code text-[11px] font-bold text-primary bg-primary/10 px-3 py-1.5 rounded-full border border-primary/20 select-none flex-shrink-0 uppercase tracking-wider">
            {C.how.insight.label}
          </div>
          <p className="font-body-md text-on-background leading-relaxed text-sm sm:text-base max-w-4xl m-0">
            {C.how.insight.body}
          </p>
        </div>
      </section>

      {/* ── SECTION: WHAT YOU GET ── */}
      <section className="landing-section px-margin-page py-24 max-w-container-max mx-auto w-full relative z-10 border-t border-museum-gray/60 bg-museum-gray/25">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="font-label-caps text-xs text-secondary/60 uppercase tracking-widest font-semibold mb-3">{C.layers.badge}</div>
          <h2 className="font-display-xl text-[36px] sm:text-[48px] text-on-background font-medium mb-6 max-w-3xl leading-snug">{C.layers.h2}</h2>
          <p className="font-body-md text-secondary max-w-xl text-base leading-relaxed">{C.layers.sub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {C.layers.items.map((item, i) => (
            <div key={i} className="border bg-surface-container-lowest/70 backdrop-blur-xl rounded-2xl p-6 flex flex-col relative group transition-all duration-300" style={{ borderTop: `4px solid ${item.color}`, borderColor: `${item.color}25` }}>
              <div className="flex justify-between items-start mb-6">
                <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded uppercase select-none" style={{ color: item.color, background: `${item.color}15` }}>
                  {item.tier}
                </span>
                <span className="font-mono-code text-3xl font-extrabold" style={{ color: item.color }}>
                  {item.files}
                </span>
              </div>
              <h3 className="font-body-md text-on-background font-bold text-base mb-2">{item.label}</h3>
              <p className="font-body-sm text-[13px] text-secondary leading-relaxed flex-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SECTION: SUBSCRIPTION PRICING ── */}
      <section id="section-pricing" itemProp="offers" itemScope itemType="http://schema.org/Offer" className="landing-section px-margin-page py-24 max-w-container-max mx-auto w-full relative z-10 border-t border-museum-gray/60">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="font-label-caps text-xs text-secondary/60 uppercase tracking-widest font-semibold mb-3">{C.pricing.badge}</div>
          <h2 className="font-display-xl text-[36px] sm:text-[48px] text-on-background font-medium mb-6 max-w-3xl leading-snug">{C.pricing.h2}</h2>
          <p className="font-body-md text-secondary max-w-xl text-base leading-relaxed mb-8">{C.pricing.sub}</p>
          
          <div className="flex items-center gap-3 bg-museum-gray/80 border border-museum-gray/40 rounded-xl p-1.5 select-none shadow-sm">
            <span className={`text-xs font-mono-code font-bold uppercase transition-colors px-3 py-1 cursor-pointer ${!annual ? 'bg-surface text-primary border border-museum-gray/30 rounded-lg shadow-sm' : 'text-secondary/50'}`} onClick={() => setAnnual(false)}>
              {C.pricing.monthly}
            </span>
            <span className={`text-xs font-mono-code font-bold uppercase transition-colors px-3 py-1 cursor-pointer flex items-center gap-1.5 ${annual ? 'bg-surface text-primary border border-museum-gray/30 rounded-lg shadow-sm' : 'text-secondary/50'}`} onClick={() => setAnnual(true)}>
              {C.pricing.annual}
              <span className="bg-primary/10 border border-primary/20 text-primary font-mono-code text-[9px] font-bold px-1.5 py-0.5 rounded-full select-none">{C.pricing.annualSave}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto mb-16">
          {C.pricing.tiers.map((tier) => (
            <div 
              key={tier.id} 
              className={`border rounded-2xl bg-surface-container-lowest/80 backdrop-blur-xl p-8 relative flex flex-col hover:border-primary/40 transition-colors duration-300 ${tier.popular ? 'border-primary shadow-[0_0_24px_rgba(255,81,18,0.06)]' : 'border-museum-gray'}`}
            >
              {tier.popular && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-primary text-on-secondary font-mono-code text-[9px] font-bold tracking-widest px-3 py-1 rounded-full border border-primary/20 uppercase select-none">
                  CURATED SELECTION
                </div>
              )}
              
              <div className="font-mono-code text-[11px] font-bold uppercase mb-4" style={{ color: tier.accent }}>{tier.label}</div>
              <div className="flex items-baseline gap-1 mb-2">
                <span className="font-display-xl text-[44px] font-medium leading-none text-on-background select-all">
                  {tier.price === 0 ? (lang === "id" ? "Gratis" : "Free") : `$${price(tier)}`}
                </span>
                {tier.period && <span className="font-mono-code text-xs text-secondary">{tier.period}</span>}
              </div>
              {annual && tier.price > 0 && <div className="font-mono-code text-[9px] text-secondary/50 uppercase mb-4">Normally ${tier.price}/mo</div>}
              <div className="font-body-sm text-[12px] text-secondary leading-relaxed mb-6">{tier.tagline}</div>
              {tier.hint && <div className="font-body-sm text-[11px] text-primary italic leading-relaxed bg-primary/5 px-3 py-2 rounded-lg border border-primary/10 mb-6">{tier.hint}</div>}

              <button 
                onClick={onStartWorkspace}
                className="w-full py-3.5 rounded-lg font-mono-code text-xs uppercase tracking-widest font-semibold cursor-pointer transition-colors duration-300 mb-8"
                style={{ 
                  background: tier.popular ? 'var(--color-primary)' : 'var(--color-on-background)',
                  color: 'var(--color-on-secondary)'
                }}
              >
                {tier.cta}
              </button>

              <div className="border-t border-museum-gray/60 pt-6 flex-1 flex flex-col gap-3">
                {tier.features.map((f, i) => (
                  <div key={i} className="flex gap-2 items-start leading-snug">
                    <span className="material-symbols-outlined text-[14px] text-primary mt-0.5">check</span>
                    <span className="font-body-sm text-[12px] text-on-background">{f}</span>
                  </div>
                ))}
                {tier.limits && tier.limits.map((l, i) => (
                  <div key={i} className="flex gap-2 items-start leading-snug opacity-40">
                    <span className="material-symbols-outlined text-[14px] mt-0.5">close</span>
                    <span className="font-body-sm text-[12px] text-secondary line-through">{l}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="text-center font-mono-code text-[11px] text-secondary/50 uppercase tracking-widest">
          {C.pricing.footer}
        </div>
      </section>

      {/* ── SECTION: AI PROVIDERS ── */}
      <section id="section-providers" className="landing-section px-margin-page py-24 max-w-container-max mx-auto w-full relative z-10 border-t border-museum-gray/60">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="font-label-caps text-xs text-secondary/60 uppercase tracking-widest font-semibold mb-3">{C.providers.badge}</div>
          <h2 className="font-display-xl text-[36px] sm:text-[48px] text-on-background font-medium mb-6 max-w-3xl leading-snug">Compatible Ecosystem</h2>
          <p className="font-body-md text-secondary max-w-xl text-base leading-relaxed">{C.providers.note}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {C.providers.items.map((item, i) => (
            <div key={i} className="border border-museum-gray bg-surface-container-lowest/60 backdrop-blur-xl rounded-xl p-4 flex flex-col justify-between group hover:border-primary/20 transition-all duration-300">
              <div className="flex justify-between items-start mb-6">
                <span className="font-mono-code text-[18px] font-bold" style={{ color: item.color }}>{item.icon}</span>
                <span className="font-body-sm text-[13px] text-on-background font-semibold">{item.name}</span>
              </div>
              <span className="font-mono-code text-[9px] text-secondary/60 uppercase tracking-wider select-none leading-none">
                {item.note || "Standard Key"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── SECTION: USE CASES ── */}
      <section className="px-margin-page py-24 max-w-container-max mx-auto w-full relative z-10 border-t border-museum-gray/60 bg-museum-gray/10">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="font-label-caps text-xs text-secondary/60 uppercase tracking-widest font-semibold mb-3">{C.proof.badge}</div>
          <h2 className="font-display-xl text-[36px] sm:text-[48px] text-on-background font-medium leading-snug">{C.proof.h2}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {C.proof.items.map((item, i) => (
            <div key={i} className="border border-museum-gray bg-surface-container-lowest/70 backdrop-blur-xl rounded-2xl p-6 flex flex-col min-h-[200px] justify-between relative group">
              <div className="font-mono-code text-[10px] font-bold text-primary uppercase tracking-wider mb-3">
                {String(i + 1).padStart(2, '0')}
              </div>
              <h3 className="font-body-md text-on-background font-semibold text-sm mb-3">{item.title}</h3>
              <p className="font-body-sm text-[13px] text-secondary leading-relaxed flex-1 m-0">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SECTION: FINAL CALL TO ACTION ── */}
      <section 
        className="py-32 w-full relative overflow-hidden flex flex-col items-center text-center border-t border-museum-gray/60" 
        style={{ backgroundColor: '#fcf9f8', minHeight: '400px' }}
      >
        <div className="relative z-10 max-w-3xl px-6 flex flex-col items-center">
          <h2 className="font-display-xl text-[36px] sm:text-[56px] text-on-background font-medium mb-6 leading-tight max-w-2xl">
            {C.finalCta.h2}
          </h2>
          <p className="font-body-md text-secondary max-w-lg mb-8 leading-relaxed text-base sm:text-lg">
            {C.finalCta.sub}
          </p>

          <button onClick={onStartWorkspace} className="bg-on-background text-on-secondary font-mono-code text-xs px-10 py-5 rounded-lg hover:bg-liquid-chrome hover:text-on-background hover:scale-105 transition-all duration-300 font-semibold cursor-pointer shadow-sm relative overflow-hidden group/finalcta mb-4">
            <span className="relative z-10 uppercase tracking-widest">{C.finalCta.cta}</span>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/finalcta:translate-x-full transition-transform duration-1000"></div>
          </button>
          <div className="font-mono-code text-[10px] text-secondary/60 uppercase tracking-widest select-none mt-2">
            {C.finalCta.hint}
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-museum-gray/60 py-12 px-margin-page bg-surface relative z-10 select-none">
        <div className="max-w-container-max mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 text-[11px] font-mono-code text-secondary/60">
          <span>© 2026 Mantra Inc. · ALL RIGHTS RESERVED.</span>
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            {SEO_FOOTER_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="hover:text-primary transition-colors"
                onMouseEnter={() => window.__MantraAudio?.playSound('hover')}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </footer>

    </main>
  );
}
