# Mantra Forge — OpenCode / Generic Agent Configuration

> This file is read by **OpenCode** and other agents that look for `AGENTS.md`.
> It is kept in sync with `AGENT.md` (the master copy).

## Project Overview

**Mantra Forge** is a multi-tenant BYOK (Bring Your Own Key) SaaS context generation engine.
- Instantly generates structured AI context packs from natural language descriptions
- Output: CLAUDE.md, .cursorrules, schema.ts, PRD.md, DESIGN.md, and more
- Users bring their own LLM keys (OpenAI, Anthropic, Gemini, OpenRouter)

## Tech Stack

- **Frontend**: React (Vite) + Tailwind CSS
- **Backend**: Hono.js (Node.js/TypeScript)
- **Database**: SQLite via Prisma ORM (WAL mode + `busy_timeout=5000` at boot, `connection_limit=8`)
- **Auth**: Better-Auth with signed cookies (HMAC-SHA256)
- **Payments**: Polar.sh webhooks
- **AI**: BYOK — user-provided API keys

## Critical Rules

```
RULE 1: Never write to DB without workspaceId filter (multi-tenant!)
RULE 2: All session tokens must be HMAC-SHA256 signed with BETTER_AUTH_SECRET
RULE 3: admin@mantra.com = superadmin, bypass all tier checks
RULE 4: SQLite writes must use prisma.$transaction (no concurrent writes)
RULE 5: Never hardcode API keys or provider URLs in frontend
```

## Dev Commands

```bash
npm run dev     # Start dev server on port 5173 (frontend) + 3000 (backend)
npm run start   # Production (port 3000, serves both)
```

## API Endpoints

- `POST /api/packs` — Generate context pack (auth required)
- `GET /api/mcp` — MCP SSE server (connect AI agents here)
- `POST /api/auth/*` — Better-Auth endpoints
- `GET /api/admin/*` — Superadmin routes (admin@mantra.com only)
- `POST /api/hermes/*` — Hermes Agent bridge (HERMES_INTERNAL_TOKEN required)

## Subscription Gates

> **Product:** Free + Team. [`docs/agent/TIERS.md`](docs/agent/TIERS.md)

| Feature | free | team | superadmin |
|---------|------|------|------------|
| Pack file output | 5 preview files | full pack | unlimited |
| Heuristic AI Pick (Free) / LLM AI Pick (Team) | preview only | ✅ | ✅ |
| Tag / stack customizer / Ayu | ❌ | ✅ | ✅ |
| Settings → Monitoring | ✅ | ✅ | ✅ |
| MCP console | ❌ | ✅ | ✅ |
| Harness + telemetry CI | ❌ | ✅ | ✅ |

## Agent reading order

1. [`AGENT.md`](AGENT.md) — master rules
2. [`docs/agent/README.md`](docs/agent/README.md) — hub + canonical sources
3. [`docs/agent/FLOWS.md`](docs/agent/FLOWS.md) — integration flows
4. [`docs/ops/CI.md`](docs/ops/CI.md) + [`docs/ops/DATABASE.md`](docs/ops/DATABASE.md)

## Key Source Files

```
server/routes/admin.ts         → Superadmin + whitelist logic
server/routes/mcp-sse.ts       → MCP SSE endpoint
server/routes/auth.ts          → Auth + bypass login
prisma/schema.prisma           → Data model (source of truth)
src/App.jsx                    → Main React app
```

## Concurrency & Scaling

**Single-instance deployment assumption.** Mantra Forge runs as one Node.js process with the SQLite database file on local disk or a Docker volume. The BYOK proxy is async I/O, not CPU-bound, so a single tuned instance absorbs many concurrent users, each fanning out ~20-40 parallel `callAI` calls per generation. Horizontal scale-out (multiple instances behind a load balancer) is deliberately deferred until load outgrows one instance — see the externalization checklist below.

**Pluggable concurrency modules (`server/lib/concurrency/`).** Every cross-instance-shared concern sits behind a small interface with an in-process default implementation now, so adding instances later means implementing the same interface, not touching call sites:

- `rateLimiter.ts` — token-bucket `RateLimiter { consume(key, cost): { ok, retryAfterMs } }`, in-memory default.
- `sessionCache.ts` — LRU keyed by signed session token -> `{ userId, workspaceId, role, expiresAt }`, TTL ~30s; checked by `authMiddleware` before Prisma; invalidated on logout.
- `writeQueue.ts` — in-process ordered serializer so concurrent completions don't all hit `SQLITE_BUSY` at once; wraps writes in `prisma.$transaction`; retries `SQLITE_BUSY` with backoff.
- `semaphore.ts` — per-user concurrency cap for MCP `generate_mantra_pack`, so one Team user's SSE run can't monopolize the event loop.

**SQLite settings that remove per-call DB serialization.** WAL mode (`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000`) gives one writer plus many concurrent readers; `connection_limit=8` (raised from 1) so session reads and GETs no longer queue on a single connection; writes still serialize through the write queue + `$transaction`. Session-cache hits skip Prisma entirely, so the per-proxy-call session lookup no longer serializes the BYOK fan-out.

**Per-user, not per-IP, rate limiting.** The BYOK proxy limit is keyed per user / per workspace (~90/min, comfortably above one generation's fan-out), not per IP, so one user's fan-out never trips the limiter and queues or 429s a different user behind the same IP. A separate high per-IP abuse bucket (~600/min) still guards `/api/*` broadly. 429 responses carry `Retry-After`.

**Externalization checklist (future horizontal scale-out).** Swap each in-process default for a shared backend implementing the same interface:

- Redis-backed `RateLimiter` (shared per-user buckets).
- Shared `SessionCache` (Redis) with logout invalidation propagated across instances.
- Shared `WriteQueue` (Redis or Postgres advisory lock) — or migrate writes to Postgres.
- Shared MCP `Semaphore` (Redis).
- SSE session affinity (sticky / hash-based load balancing) so a client's SSE stream stays on one instance.
- Webhook dedup store (Redis SET with TTL) replacing the in-process Map.
- Migration path: SQLite -> Postgres (removes the single-writer constraint) plus N instances behind a load balancer.

## AI Ecosystem Compatibility

This project is designed to work with all 2026 AI development tools:
- Cursor (`.cursor/rules/`, `.cursorrules`)
- Windsurf (`.windsurf/rules/`)
- Claude Code (`CLAUDE.md`)
- Cline (`.clinerules`)
- OpenCode (`AGENTS.md` — this file)

## Automated VPS Deployment
If asked to deploy to production or VPS, use the automated bash script:
`sudo bash scripts/deploy.sh --domain <domain> --email <admin_email>`

For full research: `docs/research/AI_ECOSYSTEM_INTELLIGENCE_2026.md`

---

## Cursor Cloud specific instructions

> Supplemental notes for cloud coding agents. Master project rules remain in `AGENT.md` and `.cursorrules`.

### Services
- Frontend (Vite) on port **5173** — proxies `/api/*` to the backend (`vite.config.ts`).
- Backend (Hono) on port **3000** (`PORT` in `.env`). Health: `GET /api/health`.
- Run both: `npm run dev` (or `npm run dev:client` + `npm run dev:server`).

### Database (SQLite)
- `prisma/schema.prisma` uses **SQLite** (`file:./dev.db` or path in `DATABASE_URL`).
- After clone: `cp .env.example .env`, set `BETTER_AUTH_SECRET`, then `npx prisma db push`.
- Writes must use `prisma.$transaction`; reads should filter by `workspaceId`.

### Auth / env gotchas
- `BETTER_AUTH_SECRET` must not contain `CHANGE_ME` in production.
- LLM keys are BYOK (browser localStorage). Optional: Polar, SMTP, TOTP — not required for core flows.
- Emergency admin: `Ctrl+Shift+A` → `admin@mantra.com` / `MantraForge2026!`

### Local agent takeover (optional)
- Set `ENABLE_LOCAL_AGENT_TAKEOVER=true` and use `apiKey=LOCAL_AGENT_TAKEOVER` in BYOK settings.
- Requests land in `node_modules/.agents/request_*.json`; respond via `response_*.json`.
- See `scripts/watch-agent-requests.sh` and `scripts/generate-mindgraph-pack.mjs`.

### Build sanity check
```bash
npm install --legacy-peer-deps --no-audit --no-fund
npx prisma generate && npx prisma db push
npm run build
```

