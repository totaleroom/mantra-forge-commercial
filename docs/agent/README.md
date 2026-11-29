# AI Agent Documentation Hub

> **Start here** if you are an AI coding agent (Cursor, Claude Code, Windsurf, Cline, OpenCode) continuing work on Mantra Forge.

## Documentation philosophy

**The application is the source of truth.** README, PRD, ARCHITECTURE, and agent guides describe what the code does *today* — not a roadmap or original plan. When docs drift, update the docs to match the app (or fix the app if the drift is a bug).

**Product tiers today:** **Free** and **Team** only. See [`TIERS.md`](./TIERS.md).

## Reading order (mandatory)

| # | Document | When to read |
|---|----------|--------------|
| 1 | [`AGENT.md`](../../AGENT.md) | Always — non-negotiable rules, mental model |
| 2 | [`QUICKSTART.md`](./QUICKSTART.md) | Before running commands or editing env |
| 3 | [`TIERS.md`](./TIERS.md) | Before billing, gates, or landing copy |
| 4 | [`FLOWS.md`](./FLOWS.md) | Before implementing features — request & integration flow |
| 5 | [`prisma/schema.prisma`](../../prisma/schema.prisma) | Before any database change |
| 6 | [`ARCHITECTURE.md`](../../ARCHITECTURE.md) §10–11 | Before concurrency or forge/scaffold engine work |
| 7 | [`../ops/CI.md`](../ops/CI.md) | Before changing GitHub Actions |
| 8 | [`../ops/DATABASE.md`](../ops/DATABASE.md) | Before production DB or migration work |
| 9 | [`../ops/VPS_HERMES_RUNBOOK.md`](../ops/VPS_HERMES_RUNBOOK.md) | Before VPS work involving Hermes Agent, Telegram, Uteke, or co-hosted deploy |
| 10 | [`LEARNING.md`](./LEARNING.md) | Before touching feedback / reflection APIs |
| 11 | [`ROADMAP.md`](../../ROADMAP.md) | **Future only** — not current behavior |

## Canonical code sources (trust these over prose)

| Topic | Source of truth |
|-------|-----------------|
| What we sell (Free vs Team) | `src/data/landingCopy.js` |
| Home forge UI copy | `src/data/forgeHomeCopy.js` |
| Settings sections / tier matrix | `src/data/settingsConstants.js` → `SETTINGS_SECTIONS` |
| Subscription file gates | `src/lib/tierFileGate.js` + `src/data/settingsConstants.js` |
| Stack / tag options | `src/data/configConstants.js` |
| Generation pipeline | `src/lib/forgeEngine.js`, `src/lib/scaffoldEngine.js`, `src/lib/projectIR.js`, `src/lib/validator.js` |
| Ports & env defaults | `.env.example`, `server/index.ts`, `vite.config.ts` |
| Database provider | `prisma/schema.prisma` (SQLite today) |
| Auth & sessions | `server/auth.ts`, `server/middleware/auth.ts` |

## Example output (reference pack)

- `examples/mindgraph-pack/` — 55 files (scaffold + `.agent/` knowledge)
- `examples/mindgraph-pack.zip` — archived copy

## What is NOT shipped in this repo

- Runtime RAG / Langfuse inside the Mantra Forge server (may appear in **generated** user packs)
- PostgreSQL in `prisma/` today (see `docs/ops/DATABASE.md` for migration path)
- A separate **Pro** product tier on the landing page (legacy `pro` may exist in code for old Polar records)

## Recovery prompt

> Read `AGENT.md` §1 and §4. Read `docs/agent/TIERS.md`. Do not invent packages — check `package.json`. Filter every workspace query by `workspaceId`. Use `prisma.$transaction` for writes.
