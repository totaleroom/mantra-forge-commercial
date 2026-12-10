# Mantra Forge v3.0 — Design System (DESIGN.md)

## 1. Visual Identity ("Warm Museum Modernist")

- **Palette**:
  - Background / Canvas: `#fcf9f8`
  - Elevated Surface / Cards: `#ffffff`
  - Secondary Container: `#f0eded` / `#f6f3f2`
  - Hairline Borders: `#eae7e7`
  - Ink Primary: `#1c1b1b`
  - Ink Secondary / Muted: `#444748` / `#6b6969`
  - Accent Brand Orange: `#FF4400` (Hover: `#FF5511`)
  - Semantic Status: Success `#15803d`, Error `#b91c1c`, Warning `#9a3412`
- **Typography**:
  - Sans: `Plus Jakarta Sans`, `Inter`, system sans-serif
  - Mono / Code / Technical Metadata: `JetBrains Mono`, monospace
  - Tabular numeric discipline (`tabular-nums`) for telemetry, file counts, quality scores, and latency metrics.

## 2. UI Components & Interaction Principles

- **Headless Accessible Primitives**: Built with `@base-ui/react/dialog` and `@base-ui/react/tabs`, avoiding custom ad-hoc modal focus traps or ARIA tablist rewrites.
- **Reduced Motion**: Root app wraps `<MotionConfig reducedMotion="user">` (`motion/react`).
- **Top-Layer Overscroll Containment**: Dialog viewports and modals apply `overscroll-behavior: contain` (`src/index.css`).
- **Deferred Interactive Validation**: Forms (`ValidationField`) place structural constraint hints permanently ABOVE inputs so mobile software keyboards and password autofill never cover rules, while showing validation errors only post-blur or post-submit (`:user-invalid`, `aria-invalid`, `role="alert"`).
- **Pointer & Mobile Hygiene**:
  - Hover elevation (`hover-lift`) strictly scoped behind `@media (hover: hover)`.
  - Coarse pointers enforce `min-height: 44px` interactive targets.
  - Mobile viewport inputs enforce `font-size: 16px` to suppress automatic viewport zoom on focus.

## 3. Core User Flows

- `/` — Bilingual landing page (`id`/`en`), honest dual CTAs (`Coba Demo Instan` -> `/studio?demo=saas-crm`, `Mulai dengan BYOK AI` -> `/studio?mode=byok`), 4 instant demo blueprint cards, pricing tiers, and provider matrix.
- `/studio` — 5-Stage Studio V3 (`1. Brief`, `2. Grill Me`, `3. Stack & PRD`, `4. Bundle & Code`, `5. Preview`), collapsible `VerboseTracePanel`, lazy CodeMirror 6 SSR-safe editor, command palette (`Ctrl/Cmd+K`), BYOK modal, Cloud Packs drawer, Settings modal, and GitHub push modal.
- `/docs` — Public documentation & changelog hub fed by Drizzle `doc_page` & `changelog_entry` via oRPC.
- `/admin` — Superadmin operations cockpit protected by role + session guards.
