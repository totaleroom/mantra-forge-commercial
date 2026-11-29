# 📋 PRD.md — Product Requirements Document

> **This document describes the product as shipped.** When behavior in the repo differs from an older plan, **the application wins** — update this file to match code (`landingCopy.js`, `tierFileGate.js`, etc.). Future work lives in [`ROADMAP.md`](./ROADMAP.md).

## 1. Problem Statement

Every new AI coding session starts from zero context. Models guess architectures, invent dependencies, and break database/API/UI alignment. Writing proper context docs takes days.

**Mantra Forge** turns a plain-language product idea into a **synergistic agentic engineering pack** — PRD, schema spec, IDE rules, build order, and runnable boilerplate — so senior developers and AI coding agents know exactly what to build.

## 2. Target Users

| Persona | Need | How Mantra Forge helps |
|---------|------|------------------------|
| **Non-technical creator** | Describe idea without jargon | Plain-language input → `AGENT_HANDOFF.md` for their developer |
| **Vibecoder** | Guardrails so AI doesn't hallucinate | `.cursor/rules/`, `CLAUDE.md`, anti-patterns |
| **Senior developer** | Skip 4 hours of scaffolding docs | Zip with aligned DB + API + UI specs + `package.json` |
| **AI agent (Cursor, Claude Code)** | Structured context | `.agent/INDEX.md` + phased build-order |

## 3. Core User Flow (3 steps)

1. **Describe** — User writes what they want to build (min 15 characters).
2. **Stack** — User picks tech via **AI Pick** (default), **Golden Path**, **Customize**, or **Ayu Architect** (**Team**). The stack resolver ensures database, API protocol, and frontend choices stay synergistic.
3. **Generate** — BYOK LLM generates knowledge docs; template engine produces runnable boilerplate. User downloads ZIP and opens in their IDE.

## 4. Subscription Tiers

**Two customer plans:** Free and Team (`src/data/landingCopy.js`).

| Feature | Free | Team ($8.80/mo on landing) |
|---------|------|----------------------------|
| Files per generation | 5 preview files | Full pack (~25–35) |
| AI Pick stack | Heuristic preview (`stackResolver.js`) | LLM AI Pick + tag pills (`canRunLlmTagPick`) |
| Golden Paths / Customize tags | ❌ | ✅ |
| Ayu Architect | ❌ | ✅ |
| Runnable boilerplate | ❌ | ✅ |
| IDE rule files | ❌ | ✅ |
| Build-order phases | ❌ | ✅ |
| Pack history | Local 3-day | Cloud 3-day |
| MCP server (live + file) | ❌ | ✅ |
| Self-learning harness | ❌ | ✅ |
| Telemetry CI | ❌ | ✅ |

Billing via **Mayar.id** (preferred for ID) and [Polar.sh](https://polar.sh) (fallback) webhooks. Mayar webhooks require `MAYAR_WEBHOOK_SECRET` (`X-Mayar-Secret` or `Authorization: Bearer`). WhatsApp/GOWA inbound is Hermes-gated. Superadmin (`admin@mantra.com`) bypasses gates — not a purchasable tier.

## 5. Technical Constraints

- **BYOK:** API keys in browser localStorage only — never stored server-side.
- **Database:** SQLite dev (WAL mode + `busy_timeout=5000`, `connection_limit=8`); PostgreSQL for production. Writes serialize through an in-process `WriteQueue` + `prisma.$transaction`.
- **Multi-tenant:** All workspace queries filter by `workspaceId`.
- **Auth:** Better Auth with HMAC-SHA256 signed session cookies; session lookups cached in an LRU `SessionCache` (TTL ~30s) invalidated on logout.
- **Generation:** Hybrid pipeline — deterministic templates for code files, LLM for product/architecture docs.

## 6. MVP Features (shipped)

| Feature | Tier | Status |
|---------|------|--------|
| Landing + workspace UI | All | ✅ |
| Stack customizer | Heuristic AI Pick (Free) / full customizer (Team) | ✅ |
| Synergistic stack resolver | All | ✅ |
| Project IR (schema + Prisma sync) | Team | ✅ |
| Settings Monitoring (health + audit) | All signed-in | ✅ |
| Ayu Architect modal | Team | ✅ |
| Better Auth + workspaces | User | ✅ |
| Mayar + Polar billing | System | ✅ |
| WhatsApp / GOWA inbound (Hermes) | System | ✅ |
| MCP SSE endpoint | Team | ✅ |
| Zip export with folder structure | Team | ✅ |

## 7. Future Development

All post-MVP features (Forge Daemon, self-healing harness, vibe-to-code sandbox, telemetry) are specified in **[`ROADMAP.md`](./ROADMAP.md)** with phased delivery targets. Do not treat ARCHITECTURE.md §5 aspirational diagrams as shipped functionality.

---

*Emergency admin: `admin@mantra.com` · Ctrl+Shift+A bypass · See `AGENT.md` for engineering rules.*
