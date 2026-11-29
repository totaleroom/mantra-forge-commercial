# Mantra Forge — Product Roadmap

> **Status:** Living document — **future** work only. For what ships today, see `PRD.md`, `docs/agent/TIERS.md`, and the codebase.  
> **Last updated:** June 2026

---

## Vision

Mantra Forge is the **handoff layer** between plain-language product ideas and production-grade agentic engineering. A non-technical founder describes what they want; a senior developer (or AI coding agent) receives a **synergistic, commercial-ready context pack** where database, API, and UI specifications already align.

---

## What Exists Today (v1.0)

| Area | Status | Notes |
|------|--------|-------|
| Plain-language idea input | ✅ | Min 15 chars, optional doc scrape |
| **Stack customizer** | ✅ | Heuristic AI Pick (Free); LLM AI Pick + Golden Paths + Customize + Ayu (Team) |
| **Project IR pipeline** | ✅ | Deterministic schema.md + Prisma after Phase 1 (\`projectIR.js\`) |
| **Settings Monitoring** | ✅ | Health panel, workspace capabilities, local pack audit |
| **Synergistic stack resolver** | ✅ | Fills "Let AI Decide", aligns DB + API + UI |
| **Deterministic scaffold engine** | ✅ | `package.json`, harness, MCP template, build-order, sync script |
| **3-phase generation** | ✅ | Blueprint → scaffold templates → LLM knowledge docs |
| BYOK LLM calls | ✅ | Keys stay in browser |
| Multi-tenant auth | ✅ | Better Auth + workspaces |
| Polar.sh billing | ✅ | Free / Team |
| MCP SSE server | ✅ | IDE integration endpoint |
| Zip export | ✅ | Full folder structure download |
| **Persona prompt split** | ✅ | `FORGE_ENGINEER_BASE` / `FORGE_AESTHETIC` — non-UI roles no longer carry aesthetic bias |
| **Quality scoring & validation** | ✅ | `validator.js` — build-order consistency, Prisma & `package.json` parse, weighted `score/100` + `gradeLabel` badge in `ResultView` |
| **Agent-grounding MCP tools** | ✅ | Generated MCP server exposes `get_build_order`, `get_conventions`, `validate_against_schema`, `next_phase`; build-order uses `- [ ] Run: … → expect …` exit criteria |
| **Stack-aware scaffolding** | ✅ | `pickStack` → `orm` (Prisma/Drizzle) + `authVariant` (Better/Clerk/None); Drizzle & Clerk templates, vertical-slice branching, `@modelcontextprotocol/sdk` always in deps |
| **Concurrency & scaling (single-instance)** | ✅ | Pluggable `rateLimiter` / `sessionCache` / `writeQueue` / `semaphore`; WAL + `busy_timeout=5000`; `connection_limit=8`; per-user/per-IP rate limiting; per-user MCP semaphore; `GET /api/admin/concurrency` observability |

### Subscription tiers (current — see `landingCopy.js`)

| | Free | Team |
|---|------|------|
| **Purpose** | Validate output quality | Full agentic pack + runtime |
| **Files generated** | 5 preview files | ~25–35 files + harness |
| **Stack customization** | Heuristic AI Pick preview | LLM AI Pick, Golden Paths, Customize, Ayu |
| **Runnable boilerplate** | ❌ | ✅ |
| **MCP console + server file** | ❌ | ✅ |
| **Self-learning harness + telemetry CI** | ❌ | ✅ |
| **Pack history** | Local 3-day | Cloud 3-day |

---

## User workflow (streamlined)

```
┌─────────────────────────────────────────────────────────────┐
│ ① DESCRIBE — plain language idea in the prompt box          │
├─────────────────────────────────────────────────────────────┤
│ ② STACK — AI Pick | Golden Path | Customize | Ask Ayu       │
│           → resolver ensures DB · API · UI synergy            │
├─────────────────────────────────────────────────────────────┤
│ ③ GENERATE — download ZIP → open in Cursor / Claude Code    │
│           → senior dev or AI agent follows build-order      │
└─────────────────────────────────────────────────────────────┘
```

**For non-technical users:** Describe the product. Use AI Pick. Share the ZIP with your developer.

**For senior developers:** Review `AGENT_HANDOFF.md` + `.agent/INDEX.md`, run `npm install && npm run dev`, execute build-order phases.

**For AI agents:** Read `.agent/INDEX.md` first; never hallucinate packages outside `package.json`.

---

## Phase 2 — Near-term (Q3 2026)

### P2.1 Commercial cohesion
- [/] **Schema ↔ API ↔ UI contract validator** — partial: `src/lib/validator.js` now runs `checkBuildOrderConsistency`, `checkPrismaParses`, `checkPackageJsonParses`, and a weighted `score/100` + `gradeLabel`. Full cross-file entity-reference contract (schema ↔ API ↔ UI) still TBD.
- [ ] **OpenAPI stub generation** from `api/internal-conventions.md`
- [ ] **Prisma schema auto-sync** from `.agent/data/schema.md` (deterministic, not LLM)

### P2.2 Ayu Architect v2
- [ ] Structured blueprint JSON output (not just chat text) → direct tag injection
- [ ] English + Indonesian bilingual mode toggle
- [ ] Free tier: 3-question Ayu trial (conversion funnel)

### P2.3 Onboarding & conversion
- [ ] In-app Team upgrade modal with file diff preview (Free 5 vs Team ~25–35)
- [ ] One-click "email pack to developer" share link
- [ ] Guided first-run tour (3 steps)

### P2.4 Export & init
- [ ] `npx create-mantra-app` CLI from generated ZIP
- [ ] GitHub repo scaffold push (optional OAuth)

---

## Phase 3 — Agentic Development Environment (Q4 2026)

### P3.1 Forge Daemon
- [ ] Local `npx @mantra-forge/daemon` — MCP + ACP bridge
- [ ] Live schema reflection from `prisma/schema.prisma`
- [ ] Inject `.agent/health-report.json` into IDE context

### P3.2 Self-healing harness (Team tier)
- [ ] `.agent/harness.ts` runs `npm run build`, captures errors, retries with LLM loop
- [ ] OMNI log compaction for terminal output
- [ ] Waza-style `/hunt` skill integration

### P3.3 Vibe-to-code sandbox
- [ ] Sandpack / WebContainer live preview of generated UI
- [ ] Click-to-edit component → AI patch → refresh

---

## Phase 4 — Platform & scale (2027)

- [ ] Passkey auth (Better Auth WebAuthn plugin)
- [ ] Team workspaces with client reviewer preview (no local dev required)
- [ ] Self-Architecting Telemetry (SAT) — codebase broadcasts health to daemon
- [ ] Marketplace for Golden Path templates
- [ ] White-label context engine for agencies

---

## Technical debt & quality

| Item | Priority |
|------|----------|
| Unit tests for `stackResolver.js` + `scaffoldEngine.js` | High |
| Consolidate `GeneratingView.jsx` legacy path | Medium |
| E2E test: idea → generate → zip contains valid `package.json` | High |
| PostgreSQL production schema parity with SQLite | Medium |
| Concurrency externalization (Redis `RateLimiter`/`SessionCache`/`Semaphore`/`WriteQueue`) — swap points already in `server/lib/concurrency/` | Low |
| Full cross-file contract validator (schema ↔ API ↔ UI entity references) | Medium |

---

## How to use this document

- **Product decisions** → check tier table and Phase 2 scope first
- **New features** → add to appropriate phase with acceptance criteria before coding
- **AI agents** → implement Phase 2 items in order; do not skip to Phase 4 without P2/P3 foundations

See also: `PRD.md` (current product spec), `ARCHITECTURE.md` (system design), `AGENT.md` (AI agent rules).
