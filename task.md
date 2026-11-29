# Task Checklist - Phase 5: Modularization & UX Overhaul

This checklist tracks progress as we implement modular components, collapsible sidebar, unified settings, and BYOK overhaul.

## 1. Extract Common Components
- [ ] Create `src/components/Common/Spin.jsx`
- [ ] Create `src/components/Common/Modal.jsx`
- [x] Backend: Add server-side storage for VPS & Coolify config in `config/vps-config.json`
- [x] Backend: Add Hono routes for GET/POST `/api/admin/vps-config`
- [x] Backend: Add Hono routes for verifying VPS & Coolify connectivity
- [x] Frontend: Fix dynamic `API_BASE` pathing in `SettingsModal.jsx`
- [x] Frontend: Load and save VPS/Coolify config from/to backend in `SettingsModal.jsx`
- [x] Frontend: Update verification calls to use backend verify endpoints
- [x] Frontend: Improve settings panel visuals and status badges
- [x] Frontend: Enhance password visibility toggle in details tabPortal
- [x] Verify/update subscription tier checking logic (`src/data/configConstants.js` & `dist-server`)
- [/] Redesign and display premium/free visual badges in Sidebar (`src/components/Sidebar/Sidebar.jsx`)

## 2. Extract Sidebar Component (with Hover & Untouch Collapsing)
- [ ] Create `src/components/Sidebar/Sidebar.jsx`
- [ ] Implement hover list to expand (64px to 260px) and mouse-leave / click-outside to collapse

## 3. Extract Settings & Admin Portal
- [x] Create `src/components/SettingsModal/SettingsModal.jsx`
- [x] Implement AI Settings tab (Configure RTK, Caveman, Caveman Level)
- [x] Implement AI Providers tab (Unified BYOK provider list, auto-fetching, inline tester, clean UX)
- [x] Implement Superadmin Dashboard tab (CLI session generator, SQLite server stats, system prompt editors)

## 4. Extract Workspace Elements
- [x] Create `src/components/Workspace/FileTree.jsx`
- [x] Create `src/components/Workspace/TimelineTree.jsx`
- [x] Create `src/components/Preview/SandboxPreview.jsx` (handles resizable HTML/MD iframe)
- [x] Create `src/components/Chatbot/ChatbotPanel.jsx` (inline markdown, copy/patch code, token saving)

## 5. Extract Frontend Views
- [x] Create `src/views/HomeView.jsx`
- [x] Create `src/views/GeneratingView.jsx`
- [x] Create `src/views/ResultView.jsx` (coordinate resizable columns, remove duplicate preview tab)
- [x] Create `src/views/HistoryView.jsx`

- [x] Refactor `src/AIContextForge.jsx` to load new views and manage global/shared states
- [x] Verify compilation: `npx tsc --noEmit`
- [x] Verify production build: `npm run build`

## 6. SSoT Forge Engine & Rules
- [x] Step 2: Implement prompt templates in forgeEngine.js
  - [x] Add templates for SSoT Brain files (`.agent/INDEX.md`, `prd`, `stack`, `folder-structure`, `data-flow`, `code-style`, `anti-patterns`, `tokens`, `schema.md`, `seed.md`, `internal-conventions`, `security.md`, `environment.md`, `deploy.md`, `ci-cd.md`, `glossary.md`, `001-initial-architecture.md`)
  - [x] Add templates for Build-Order state machine files (`00-bootstrap.md`, `01-database.md`, `02-backend.md`, `03-frontend.md`)
  - [x] Add stand-alone Python compiler script template (`scripts/sync-agent-context.py`)
  - [x] Add scaffold skeleton files (`package.json`, `tsconfig.json`, `tailwind.config.js`, `.env.example`, `layout.tsx`, `page.tsx`, `schema.prisma`, `.gitignore`)
  - [x] Add compiled rule files templates (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.windsurfrules`, `.clinerules`)
- [x] Step 3: Align GenerationContext.jsx
  - [x] Ensure Phase 2 and Phase 3 parallel loops correctly generate new file sets
- [x] Step 4: Update validator.js Lookups
  - [x] Align file keys and validators with new SSoT configuration
- [x] Step 5: Verify & Build
  - [x] Verify successful compilation with `npm run build`
  - [x] Verify standalone compilation script generates rule files

## 7. Lusion Audiovisual Visuals Engine
- [x] Create `src/components/LusionVisualEngine.jsx` containing WebGL 3D glass morphing core and particle drift
- [x] Configure GSAP ScrollTrigger timeline to bind scroll depth to camera paths
- [x] Implement Web Audio navigation synthesizer for hover, click, complete, and compilation states
- [x] Add floating control toggles for sound mute and performance WebGL bypass
- [x] Integrate into `MantraLanding.jsx` and `AIContextForge.jsx` layouts

## 8. Engine Quality Phases 0-3 (Shipped)
- [x] Phase 0 — Split `FORGE_PERSONA` into `FORGE_ENGINEER_BASE` + `FORGE_AESTHETIC` (`src/lib/forgeEngine.js`); non-UI expert roles use base only
- [x] Phase 1 — `validator.js` adds `checkBuildOrderConsistency`, `checkPrismaParses` (via `schema-reflector.js` `parseSchema`), `checkPackageJsonParses`; `getValidationSummary` returns weighted `score/100` + `gradeLabel`; `ResultView.jsx` shows `◆ score/100 · Grade` badge
- [x] Phase 2 — `mcpServerTemplate.js` adds agent-grounding tools `get_build_order`, `get_conventions`, `validate_against_schema`, `next_phase`; `buildBuildOrder` uses `- [ ] Run: … → expect …` exit criteria
- [x] Phase 3 — `scaffoldEngine.js` `pickStack` returns `orm` (prisma/drizzle) + `authVariant` (better/clerk/none); Drizzle codegen (`prismaCodegen.js`), Clerk auth templates, `buildServerLibPrisma` branching, `getScaffoldFilePath` branching, `verticalSliceCodegen.js` Prisma/Drizzle routes, `FileTree.jsx` auth variant, `ResultView.jsx` & `SandboxPreview.jsx` pass `pack.meta?.tags`
- [x] Client — `callAI` 429 retry with bounded backoff + jitter (max 3) honoring `Retry-After` & `AbortController`; `GenerationContext.jsx` non-blocking pack save with `saveStatus` state
- [x] Landing — centralized `src/data/landingCopy.js`, `LandingHeroDemo.jsx`, `MantraWorkflowEnhanced.tsx` 8-phase CSS grid, single primary header CTA

## 9. Concurrency & Scaling (Shipped, Single-Instance)
- [x] `server/lib/concurrency/rateLimiter.ts` — `aiProxyLimiter` (per-user ~90/min) + `abuseLimiter` (per-IP ~600/min); 429 + `Retry-After`; replaced old global per-IP limiter
- [x] `server/lib/concurrency/sessionCache.ts` — LRU (TTL ~30s, max 2000); `authMiddleware` checks cache before Better-Auth/Prisma; `sessionLogoutInvalidator` on `/api/auth/sign-out`
- [x] `server/lib/concurrency/semaphore.ts` — `withSlot(userId, 1, …)` wraps MCP `generate_mantra_pack` in `server/mcp.ts`
- [x] `server/lib/concurrency/writeQueue.ts` — `enqueueWrite(() => prisma.$transaction(...))` in `packs.ts`, `telemetry.ts`, `presets.ts`; retry `SQLITE_BUSY`/`P2034`/`P2024` with backoff
- [x] SQLite tuning — `server/auth.ts` sets `PRAGMA journal_mode=WAL` + `PRAGMA busy_timeout=5000` via `$queryRawUnsafe`; `connection_limit=8` in `.env.example` & `docker-compose.yml`
- [x] Observability — `GET /api/admin/concurrency` (superadmin) aggregates `getStats()` from all four modules
- [ ] Externalization — Redis-backed `RateLimiter`/`SessionCache`/`Semaphore`/`WriteQueue` (swap points exist; deferred until multi-instance)
