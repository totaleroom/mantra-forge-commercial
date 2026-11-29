# Mantra Forge — Claude Code Configuration

> This file is read by **Claude Code** as the project constitution.
> It is kept in sync with `AGENT.md` (the master copy).

## Quick Start for Claude Code

This is a multi-tenant SaaS app: **Mantra Forge Context Engine**.
- Stack: Hono (Node.js) + Vite React + Prisma + SQLite + Better-Auth
- Purpose: Generate structured AI context packs (CLAUDE.md, .cursorrules, schema.ts, etc.) for AI coding agents

## Non-Negotiable Rules

1. **Never hallucinate packages** — only use what's in `package.json`
2. **Always filter by `workspaceId`** on DB queries — multi-tenant boundary is sacred
3. **Sign all session cookies** with HMAC-SHA256 using `BETTER_AUTH_SECRET`
4. **Admin whitelist**: `admin@mantra.com` always gets full access
5. **SQLite concurrency**: always use `prisma.$transaction` for writes, never parallel writes

## Critical Commands

```bash
npm run dev               # Start dev server (frontend + backend)
npm run build             # Build production assets
npm run start             # Production server
npx prisma db push        # Push schema to SQLite
docker compose up         # Start via Docker (Universal Deployment)
```

## Deployment & Philosophy

1. **Universal Deployment**: Mantra Forge is designed to run ANYWHERE. It supports Docker, Render.com, Cloudflare Pages, Vercel, and bare-metal VPS.
2. **Zero-Config & Parameter-Rich**: It runs zero-config locally with SQLite, but is highly configurable via `.env` for production.
3. **BYOK Security**: AI Provider keys are NEVER stored on the server. They are injected client-side.

## Concurrency & Scaling

**Single-instance assumption.** Mantra Forge runs as one Node.js process with the SQLite file on disk or a Docker volume. The BYOK proxy is async I/O (not CPU-bound), so one tuned instance absorbs many concurrent users each fanning out ~20-40 parallel `callAI` calls. Horizontal scale-out is deferred until load outgrows a single instance.

**Pluggable concurrency modules (`server/lib/concurrency/`)** — each concern has an interface with an in-process default now and a swappable shared (Redis/Postgres) implementation later:

- `rateLimiter.ts` — per-user token bucket (`consume(key, cost) -> { ok, retryAfterMs }`).
- `sessionCache.ts` — LRU session cache (TTL ~30s) checked in `authMiddleware` before Prisma; invalidated on logout.
- `writeQueue.ts` — in-process ordered write serializer; writes wrapped in `prisma.$transaction`; `SQLITE_BUSY` retry/backoff.
- `semaphore.ts` — per-user cap on MCP `generate_mantra_pack`.

**DB settings that remove per-call serialization.** WAL mode (`journal_mode=WAL`, `busy_timeout=5000`) = one writer + many concurrent readers; `connection_limit=8` (raised from 1) so session reads / GETs don't queue on one connection; writes still serialize via the write queue + `$transaction`. Session-cache hits skip Prisma entirely, so the per-proxy-call session lookup no longer serializes the BYOK fan-out.

**Per-user, not per-IP, rate limiting.** The BYOK proxy bucket is keyed per user / per workspace (~90/min), so one user's fan-out never queues or 429s another user behind the same IP. A separate high per-IP abuse bucket (~600/min) still guards `/api/*`. 429s include `Retry-After`.

**Externalization checklist (future scale-out):**

- Redis-backed `RateLimiter` (shared per-user buckets).
- Shared `SessionCache` (Redis) with cross-instance logout invalidation.
- Shared `WriteQueue` (Redis / Postgres advisory lock) — or migrate writes to Postgres.
- Shared MCP `Semaphore` (Redis).
- SSE session affinity (sticky / hash-based load balancing).
- Webhook dedup store (Redis SET + TTL) replacing the in-process Map.
- Migration path: SQLite -> Postgres (removes single-writer) + N instances behind a load balancer.

## Key Files

- `server/routes/auth.ts` — Better-Auth + TOTP + Emergency bypass login
- `prisma/schema.prisma` — Single source of truth for all data models
- `src/App.jsx` — Main React App
- `AGENT.md` — Full AI instructions (read this too!)

## Automated VPS Deployment
If asked to deploy to production or a VPS, use the automated bash script instead of manual configurations:
`sudo bash scripts/deploy.sh --domain <domain> --email <admin_email>`

## MCP Integration

This project runs its own MCP server at `/api/mcp`. Connect Claude Code to it:
```bash
# In claude settings or MCP config
url: http://localhost:3000/api/mcp
```

## Subscription Tiers

> **Product:** Free + Team. [`docs/agent/TIERS.md`](docs/agent/TIERS.md)

- **Free**: 5 preview files; heuristic AI Pick; no tag pills or MCP console
- **Team**: Full pack, LLM AI Pick (`canRunLlmTagPick`), Project IR, Ayu, MCP, harness, telemetry CI
- **Settings → Monitoring**: health panel + local 3-day pack audit (all signed-in users)
- **Superadmin** (`admin@mantra.com`): bypasses all gates

Docs follow the running app — not the original PRD plan.

## Agent reading order

1. [`AGENT.md`](AGENT.md)
2. [`docs/agent/README.md`](docs/agent/README.md)
3. [`docs/ops/CI.md`](docs/ops/CI.md) + [`docs/ops/DATABASE.md`](docs/ops/DATABASE.md)

For full architecture details: see `ARCHITECTURE.md`
For full product spec: see `PRD.md`
For AI ecosystem research: see `docs/research/AI_ECOSYSTEM_INTELLIGENCE_2026.md`
