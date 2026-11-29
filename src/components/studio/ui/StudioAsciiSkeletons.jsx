import React from 'react';
import { AsciiReveal, AsciiSkeleton } from 'ascii-reveal';

/**
 * Mantra Forge Warm Light wrapper around AsciiReveal.
 * Keeps screen-reader text intact, respects prefers-reduced-motion, and decodes immediately in Studio steps.
 */
export function StudioAsciiReveal({
  loading = false,
  preset = 'decode',
  duration = 'fast',
  revealOnMount = false,
  className = '',
  children,
}) {
  return (
    <AsciiReveal
      loading={loading}
      preset={preset}
      duration={duration}
      revealOnMount={revealOnMount}
      lazy={false}
      fallback
      className={`mantra-ascii-theme ${className}`.trim()}
    >
      {children}
    </AsciiReveal>
  );
}

/**
 * Step 1: 2x2 ASCII Skeleton matching BYOK Opening Discovery Questions cards.
 */
export function Step1QuestionsAsciiSkeleton() {
  return (
    <div
      className="mantra-ascii-theme w-full bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
      aria-busy="true"
      aria-label="Menyusun pertanyaan awal BYOK"
    >
      <div className="flex items-center justify-between gap-2 border-b border-museum-gray/60 pb-2.5">
        <span className="text-xs font-body-md font-bold text-on-background">
          Model BYOK sedang menyusun pertanyaan awal...
        </span>
        <div className="w-28">
          <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl bg-surface-container border border-museum-gray space-y-3"
          >
            <AsciiSkeleton variant="scan" lines={1} widths={[32]} />
            <AsciiSkeleton variant="dither" lines={2} widths={[92, 68]} />
            <div className="grid grid-cols-3 gap-2">
              <AsciiSkeleton variant="braille" lines={1} widths={[100]} />
              <AsciiSkeleton variant="braille" lines={1} widths={[100]} />
              <AsciiSkeleton variant="braille" lines={1} widths={[100]} />
            </div>
            <AsciiSkeleton variant="dither" lines={1} widths={[100]} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Step 2: Full-page ASCII Skeleton matching Socratic Grill questionnaire.
 */
export function Step2GrillAsciiSkeleton() {
  return (
    <div
      className="mantra-ascii-theme bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-6 space-y-6 shadow-md"
      aria-busy="true"
      aria-label="Menyusun pertanyaan Socratic Grill"
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-body-md font-semibold text-primary">
            Model BYOK sedang menyusun pertanyaan Grill-Me...
          </span>
          <div className="w-36">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
        </div>
        <AsciiSkeleton variant="terminal" lines={1} widths={[100]} />
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-32">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
          <div className="w-40">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
        </div>

        <AsciiSkeleton variant="dither" lines={2} widths={[88, 62]} />
        <AsciiSkeleton variant="braille" lines={2} widths={[95, 74]} />

        <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70">
          <AsciiSkeleton variant="scan" lines={1} widths={[82]} />
        </div>

        <div className="grid grid-cols-1 gap-2.5 pt-1">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-museum-gray bg-surface-container space-y-2"
            >
              <AsciiSkeleton variant="dither" lines={1} widths={[48]} />
              <AsciiSkeleton variant="braille" lines={1} widths={[86]} />
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-museum-gray/60 flex items-center justify-between gap-3">
        <div className="w-28">
          <AsciiSkeleton variant="dither" lines={1} widths={[100]} />
        </div>
        <div className="flex items-center gap-2">
          <div className="w-32">
            <AsciiSkeleton variant="dither" lines={1} widths={[100]} />
          </div>
          <div className="w-36">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 2.5: ASCII Skeleton matching PRD Markdown generation.
 */
export function Step2PrdAsciiSkeleton() {
  return (
    <div
      className="mantra-ascii-theme p-4 rounded-xl border border-museum-gray bg-surface-container space-y-5"
      aria-busy="true"
      aria-label="Menyusun dokumen PRD"
    >
      <div className="flex items-center justify-between gap-2 border-b border-museum-gray/60 pb-2.5">
        <span className="text-xs font-body-md font-semibold text-primary">
          Menyusun PRD Markdown dari keputusan Grill-Me...
        </span>
        <div className="w-28">
          <AsciiSkeleton variant="terminal" lines={1} widths={[100]} />
        </div>
      </div>

      <div className="space-y-2">
        <AsciiSkeleton variant="terminal" lines={3} widths={[45, 72, 58]} />
      </div>

      <div className="space-y-2">
        <AsciiSkeleton variant="scan" lines={3} widths={[95, 88, 70]} />
      </div>

      <div className="rounded-lg border border-museum-gray bg-surface-container-lowest p-3 space-y-2">
        <AsciiSkeleton variant="dither" lines={4} widths={[96, 90, 92, 84]} />
      </div>

      <div className="space-y-2">
        <AsciiSkeleton variant="braille" lines={4} widths={[92, 86, 78, 64]} />
      </div>
    </div>
  );
}

/**
 * Step 3: 12-column Split View ASCII Skeleton matching DAG Architecture + Live Mockup synthesis.
 */
export function Step3SynthesisAsciiSkeleton() {
  return (
    <div
      className="mantra-ascii-theme flex-1 w-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-background"
      aria-busy="true"
      aria-label="Mensintesis arsitektur, dokumentasi, dan Live Mockup"
    >
      {/* Left 5 columns: DAG Architecture Skeleton */}
      <div className="lg:col-span-5 h-full border-r border-museum-gray bg-surface flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 py-2 bg-surface-container-lowest border-b border-museum-gray flex items-center justify-between text-xs">
          <span className="font-semibold text-on-background">Interactive Runtime DAG</span>
          <div className="w-28">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
        </div>
        <div className="flex-1 p-5 space-y-4 overflow-hidden">
          <div className="grid grid-cols-2 gap-3">
            {['Frontend View', 'API Gateway', 'Auth & Tenancy', 'Project IR DB'].map((label) => (
              <div
                key={label}
                className="p-3.5 rounded-xl border border-museum-gray bg-surface-container-lowest space-y-2"
              >
                <div className="text-[11px] font-mono-code text-primary font-semibold">{label}</div>
                <AsciiSkeleton variant="dither" lines={2} widths={[88, 66]} />
              </div>
            ))}
          </div>
          <div className="p-4 rounded-xl border border-museum-gray bg-surface-container-lowest space-y-2.5">
            <AsciiSkeleton variant="terminal" lines={1} widths={[48]} />
            <AsciiSkeleton variant="braille" lines={4} widths={[95, 88, 90, 72]} />
          </div>
        </div>
      </div>

      {/* Right 7 columns: Live Mockup + Pipeline Status Skeleton */}
      <div className="lg:col-span-7 h-full bg-surface-container-lowest flex flex-col overflow-hidden">
        <div className="shrink-0 px-4 py-2.5 bg-surface border-b border-museum-gray flex items-center justify-between gap-2">
          <span className="text-xs font-body-md font-semibold text-primary">
            Mensintesis Project IR, 29 Berkas Handoff &amp; Live Mockup...
          </span>
          <div className="w-24">
            <AsciiSkeleton variant="scan" lines={1} widths={[100]} />
          </div>
        </div>

        <div className="flex-1 p-5 grid grid-cols-12 gap-4 overflow-hidden">
          <div className="col-span-4 rounded-xl border border-museum-gray bg-surface-container p-3 space-y-2.5">
            <AsciiSkeleton variant="scan" lines={1} widths={[80]} />
            <AsciiSkeleton variant="braille" lines={5} widths={[90, 75, 85, 70, 82]} />
          </div>
          <div className="col-span-8 space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-3 rounded-xl border border-museum-gray bg-surface-container space-y-2">
                  <AsciiSkeleton variant="scan" lines={1} widths={[65]} />
                  <AsciiSkeleton variant="dither" lines={1} widths={[45]} />
                </div>
              ))}
            </div>
            <div className="p-3.5 rounded-xl border border-museum-gray bg-surface-container space-y-2.5">
              <AsciiSkeleton variant="dither" lines={5} widths={[96, 90, 94, 86, 78]} />
            </div>
          </div>
        </div>

        <div className="shrink-0 px-4 py-2.5 border-t border-museum-gray bg-surface-container/60 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-code text-secondary">
          <span>1. ProjectMeta &amp; IR</span>
          <span>2. Scaffold &amp; Docs</span>
          <span>3. Live Mockup</span>
          <span>4. Contract Check</span>
        </div>
      </div>
    </div>
  );
}
