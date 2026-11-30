# Mantra Forge — Master Engineering & Agent Rules (v3)

> Single source of truth for all AI coding agents working in this repository (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.clinerules`, `.cursor/rules/*`, and `.windsurf/rules/*` mirror this constitution).

## 1. Product Identity (General-Purpose)

**Mantra Forge** is a general-purpose, multi-tenant **BYOK Architecture Studio & AI Agent Handoff Engine**.
It is NOT tied to any single vertical or example app — any product brief (SaaS, E-Commerce, Healthcare, Fintech, Logistics, EdTech, Mobile, Internal Ops, Project Management, Developer Tools, etc.) flows through a 5-stage pipeline:

1. **Brief & BYOK AI** (`/studio` Stage 1) — General-purpose brief input + optional cross-domain example presets + verified BYOK provider/model connection.
2. **Deep Grill Me** (Stage 2) — Model-agnostic agentic interrogation using domain analysis tools, structured thinking, and quality loops with live verbose progress streaming.
3. **AI Pick Stack & Comprehensive PRD** (Stage 3) — Sequential tool-assisted thinking + self-critique looping pipeline that produces a cohesive, rationale-backed tech stack and an audited, production-ready `PRD.md`.
4. **Full Agent Bundle (15+ Files)** (Stage 4) — `HANDOFF.md`, `AGENTS.md`, `CLAUDE.md`, `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `BUILD_ORDER.md`, `TESTING_PLAN.md`, `DEPLOYMENT.md`, `prisma/schema.prisma`, `.agent/api/openapi.yaml`, starter code, and contextual BYOK patching.
5. **Interactive Preview & Hybrid InstaBox VPS Bridge** (Stage 5) — Sandboxed HTML5 preview derived from Project IR + hybrid temporary preview deployment (CLI / HTTPS API / tarball) with 24h TTL.

## 2. Core Routes

- `/` — Landing page & interactive showcase
- `/studio` — Unified Studio V3 5-stage workspace
- `/admin` — Superadmin Dashboard (User Activation, Roles, Tiers, Telemetry, System Diagnostics)
- `/docs` — Public documentation & changelog
- `/signin`, `/signup`, `/forgot-password`, `/reset-password` — Authentication views

## 3. Model-Agnostic Tooling, Thinking & Looping Rules

Every LLM invocation (whether frontier reasoning models or smaller/faster OpenAI-compatible, Anthropic, Gemini, Groq, DeepSeek, OpenRouter, or custom models) MUST be supported by the server-side orchestration engine (`server/lib/agenticReasoningEngine.ts`):

1. **Deterministic Tool Grounding**: Run server-side domain & architecture tools (`extractDomainProfile`, `evaluateStackMatrix`, `auditStackCohesion`, `auditPrdCompleteness`) before and after model generation.
2. **Structured Thinking & Critique Loops**: Never trust a single raw model pass. Audit structured outputs against explicit completeness criteria; when score < threshold or required sections are missing, run a targeted refinement loop with exact critique feedback.
3. **Resilient Parsing & Graceful Recovery**: Strip `<think>` blocks, repair broken JSON, and never discard validated earlier-pass work if a follow-up refinement call times out or hits rate limits.
4. **Mandatory Live Verbose Feedback**: Long-running AI operations MUST stream verbose step-by-step progress (`init`, `tool`, `thinking`, `loop`, `validate`, `done`, `error`) via SSE with keep-alive heartbeats so users never stare at a static screen or suffer silent gateway timeouts.

## 4. Non-Negotiable Security & Data Invariants

1. **Multi-Tenant Isolation**: Always filter workspace-scoped reads and writes by verified `workspaceId` (or `userId` for personal scope). Never fall back to an admin workspace for guests.
2. **Signed HttpOnly Sessions**: All session cookies use Better-Auth HMAC-SHA256 signatures with `BETTER_AUTH_SECRET` (`HttpOnly`, plus `SameSite=None; Secure; Partitioned` on HTTPS preview/iframe requests). Never store session tokens in `localStorage`.
3. **Superadmin & User Activation RBAC**:
   - Whitelisted superadmins (`yuradhyan@gmail.com`, `admin@mantra.com`, plus `process.env.SUPERADMIN_EMAILS`) are always active `admin`/`team` accounts and cannot be demoted, suspended, or deleted.
   - Never hardcode admin passwords or API keys anywhere in source code, rules, or docs.
   - All `/api/admin/*` routes enforce server-side `authMiddleware` + `isSuperAdminUser` checks.
   - Suspended or pending (`accountStatus !== "active"`) non-superadmin accounts are blocked from protected mutations until activated by an Admin.
4. **Serialized SQLite Writes**: Wrap multi-step SQLite writes in `enqueueWrite(() => prisma.$transaction(...))` with WAL mode and `busy_timeout=5000`.
5. **Sandboxed Previews**: Any `iframe` rendering generated `srcDoc` HTML MUST use `sandbox="allow-scripts allow-forms"` without `allow-same-origin`.
6. **SSRF & Outbound URL Guard**: Validate all user-supplied outbound URLs (BYOK base URLs, VPS probes) through `resolveOutboundBase` / `isSafeUrl`.
7. **Timing-Safe Secrets**: Verify webhook/admin tokens with `crypto.timingSafeEqual`.

## 5. Code Modularity & Cleanliness

- Keep pure logic (domain tools, scoring, validation, IR builders) in dedicated modules under `server/lib/` and `src/lib/` with unit tests.
- Keep static presets, copy, and lookup tables in `src/data/`, never bloated inside JSX views.
- Only import dependencies explicitly listed in `package.json`.

## 6. Verification Gate

Before finishing any change, verify:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
