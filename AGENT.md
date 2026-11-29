# 🤖 AGENT.md — Developer AI System Prompt
## 📄 Kompatibel dengan: Cursor Agent, Claude Code, Windsurf Cascade, Cline, OpenCode, Antigravity

> [!IMPORTANT]
> **Cross-Tool Compatibility**: File ini dibaca oleh berbagai AI agent dengan nama berbeda:
> - **Claude Code** membacanya sebagai `CLAUDE.md`
> - **OpenCode** membacanya sebagai `AGENTS.md`  
> - **Cursor** membacanya sebagai bagian dari `.cursor/rules/`
> - **Windsurf** membacanya sebagai bagian dari `.windsurf/rules/`
> - **Cline** membacanya sebagai `.clinerules`
>
> Semua file tersebut di-symlink atau di-copy ke root untuk kompatibilitas penuh.

This file is the single source of truth for all AI coding agents (Antigravity, Claude Code, Cursor, Windsurf, Cline, OpenCode) working on **MANTRA Context Engine**.
Read this file before making any changes to understand the folder structures, schema constraints, and business logic.

---

## 1. MENTAL MODEL

Mantra is a multi-tenant, Bring-Your-Own-Key (BYOK) context generation engine.
- Users bring their own API keys (OpenAI, Anthropic, Gemini, OpenRouter) to execute cost-free LLM generations directly in the browser (or proxied).
- The Hono server validates user authentication, handles **Mayar.id** (preferred for ID) and **Polar.sh** (fallback) payment webhooks, WhatsApp/GOWA inbound (Hermes-gated), limits workspace usage, and stores generated pack histories securely in a SQLite database.
- **Filosofi Inti**: "The codebase itself is an active participant in development." — Context files are not just documentation, they ARE the product.

---

## 2. HIERARKI KEKUATAN KONTEKS (Context Strength Hierarchy)

Always write and compile **Types/Schemas** before writing implementation details.
1. **Types / Prisma Schema** (Sources of Truth)
2. **Permission Matrices** (Access boundaries)
3. **Key State Machines** (Flow transitions)
4. **Behavioral Code Patterns**

---

## 3. FILE SYSTEM & CODE STRUCTURE

```
projects/
├── prisma/
│   └── schema.prisma        # SQLite Single Source of Truth
├── server/
│   ├── routes/
│   │   ├── auth.ts          # Better-Auth Adapter
│   │   ├── admin.ts         # Superadmin Console & Diagnostics
│   │   ├── hermes-internal.ts # Native Hermes Agent Bridge
│   │   ├── mcp-sse.ts       # MCP SSE Server Endpoint (/api/mcp)
│   │   └── packs.ts         # Context Generation Logic
│   ├── lib/concurrency/     # Pluggable rateLimiter / sessionCache / writeQueue / semaphore
│   ├── middleware/auth.ts   # Session cache lookup before Better-Auth/Prisma
│   └── auth.ts              # Better-Auth + WAL/busy_timeout Pragmas at boot
├── docs/
│   ├── agent/               # AI agent onboarding hub (START HERE)
│   │   ├── README.md        # Reading order
│   │   ├── QUICKSTART.md    # Local setup
│   │   ├── TIERS.md         # Subscription gates (code-aligned)
│   │   ├── FLOWS.md         # Integration flows
│   │   └── LEARNING.md      # Feedback / self-learning loop
│   ├── ops/
│   │   ├── CI.md            # GitHub Actions
│   │   └── DATABASE.md      # SQLite → Postgres path
│   ├── research/
│   │   └── AI_ECOSYSTEM_INTELLIGENCE_2026.md
│   ├── CONTRIBUTING.md
│   ├── SECURITY.md
│   └── DEEP_ANALYSIS_REPORT.md
├── AGENT.md                 # This file (AI instructions, cross-tool compatible)
├── CLAUDE.md                # Symlink/copy for Claude Code compatibility
├── AGENTS.md                # Symlink/copy for OpenCode compatibility
├── PRD.md                   # Product Specs
├── .cursorrules             # Legacy Cursor rules (still supported)
├── .cursor/rules/           # Modern Cursor .mdc rules (preferred)
├── .windsurf/rules/         # Windsurf Cascade rules
└── ARCHITECTURE.md          # Systems design documentation
```

---

## 4. CRITICAL CODING RULES

> [!CRITICAL]
> - **WhatsApp Provider Isolation**: Business logic WhatsApp harus melalui interface `WhatsAppProvider` (Go) atau handler universal di Node. Dilarang keras hardcoding API Key Gowa/Evolution di frontend.
> - **Multi-Tenant Boundary**: Every query to database tables that inherit from a workspace MUST filter by `workspaceId`. Cross-workspace leaking is a severe security breach!
> - **SaaS Gates**: Two customer plans — **Free** (5 preview files, heuristic stack) and **Team** (full pack). Free keys: `agent_handoff`, `agent_index`, `agents_md`, `prd`, `schema_md`. Tag pills, LLM AI Pick (`canRunLlmTagPick`), Ayu, and MCP require **Team**. UI copy: `src/data/forgeHomeCopy.js`. See `docs/agent/TIERS.md` and `src/data/landingCopy.js`.
> - **Hermes Bridge**: Endpoint `/api/hermes/*` hanya untuk komunikasi internal agent. Gunakan `HERMES_INTERNAL_TOKEN` untuk autentikasi.
> - **Signed Cookie Authentication**: When programmatically creating sessions (e.g. bypass logins or CLI scripts), the session token cookie MUST be signed using HMAC-SHA256 (with `BETTER_AUTH_SECRET` as the key) and set as `<token>.<signature>`. Plaintext tokens in cookies will be rejected by Better-Auth's session retriever.
> - **Admin Whitelist**: `admin@mantra.com` adalah superadmin dengan akses penuh tanpa batasan tier. Emergency bypass via `Ctrl+Shift+A` dengan password `MantraForge2026!` memberikan akses full admin.

---

## 5. MCP SERVER INTEGRATION

Mantra Forge memiliki MCP SSE Server di `/api/mcp`. AI agents dapat terhubung ke server ini:

```json
// Untuk Cursor Settings > MCP > Add Server:
{
  "mcpServers": {
    "mantra-forge": {
      "url": "http://localhost:3000/api/mcp",
      "headers": {
        "Authorization": "Bearer <user-session-token>"
      }
    }
  }
}
```

---

## 6. TIER SUBSCRIPTION PERMISSIONS

> **Product:** Free + Team only. Full detail: [`docs/agent/TIERS.md`](docs/agent/TIERS.md) — aligned to `landingCopy.js`, `tierFileGate.js`, `settingsConstants.js`.

| Feature | Free | Team | Superadmin |
|---------|------|------|------------|
| Pack file output | **5 preview files** | Full pack (~25–35 files) | Unlimited |
| Tag pills / stack customizer / Ayu / LLM AI Pick | ❌ | ✅ | ✅ |
| Settings → Monitoring (health + audit) | ✅ | ✅ | ✅ |
| MCP SSE console (`/api/mcp`) | ❌ | ✅ | ✅ |
| Self-learning harness + telemetry CI | ❌ | ✅ | ✅ |
| Pack history | local 3-day | cloud 3-day | ✅ |

Legacy `pro` may appear in DB/webhooks — not a separate product tier; see `TIERS.md`.

## 6c. Settings modal (user-facing)

Sections from `src/data/settingsConstants.js` → `SETTINGS_SECTIONS`:

- **Account** — profile, billing (Free vs Team), notifications
- **Workspace** — Forge capabilities matrix, BYOK providers, generation tuning
- **Integrations** — backend URL, MCP server token
- **Monitoring** — system health (`GET /api/health`), local 3-day pack audit
- **Superadmin** — admin console, engine flags, platform docs (admin only)

Home tier messaging lives in `src/data/forgeHomeCopy.js` — do not duplicate large copy blocks in JSX.

---

## 6b. AGENT READING ORDER (before coding)

1. This file (`AGENT.md`) — §1 and §4
2. [`docs/agent/README.md`](docs/agent/README.md)
3. [`docs/agent/QUICKSTART.md`](docs/agent/QUICKSTART.md)
4. [`prisma/schema.prisma`](prisma/schema.prisma) before any DB change
5. [`docs/ops/CI.md`](docs/ops/CI.md) / [`docs/ops/DATABASE.md`](docs/ops/DATABASE.md) before deploy or migration work

---

## 7. RECOVERY PROMPT (When you drift)

If you are stuck, confused, or generating overly complex code:
> *"Read AGENT.md section 1 and 4. Keep it minimal. Do not invent packages. Stick to type interfaces. Compile schema first."*

---

## 8. EKOSISTEM AI TOOLS (Context untuk AI Agents)

Mantra Forge dirancang untuk berinteroperasi dengan seluruh ekosistem AI development tools 2026:

- **Generates for**: Cursor, Windsurf, Claude Code, Cline, OpenCode, Devin
- **Exposes MCP at**: `/api/mcp` (SSE transport)
- **Context format**: 3-Tier (Session → Knowledge → Skills)
- **Output formats**: `.cursorrules`, `.mdc`, `CLAUDE.md`, `AGENTS.md`, `.clinerules`

Baca `docs/research/AI_ECOSYSTEM_INTELLIGENCE_2026.md` untuk landscape lengkap.

---

## 9. AUTOMATED DEPLOYMENT (VPS)

When requested to deploy Mantra Forge to a VPS or production environment, use the automated bash script located at `scripts/deploy.sh`.
Do not attempt to write custom deployment pipelines; the script is fully agentic and handles Nginx, PM2, SQLite setup, and SSL automatically.

**Usage over SSH:**
```bash
sudo bash scripts/deploy.sh --domain <target_domain> --email <admin_email>
```
If deploying locally to test production builds: `npm run start`

---

## 10. CONCURRENCY & SCALING

**Single-instance deployment assumption.** Mantra Forge runs as one Node.js process with the SQLite database file on local disk or a Docker volume. The BYOK proxy is async I/O, not CPU-bound, so a single tuned instance absorbs many concurrent users, each fanning out ~20-40 parallel `callAI` calls per generation. Horizontal scale-out (multiple instances behind a load balancer) is deliberately deferred until load outgrows one instance — see the externalization checklist below.

**Pluggable concurrency modules (`server/lib/concurrency/`).** Every cross-instance-shared concern sits behind a small interface with an in-process default implementation now, so adding instances later means implementing the same interface, not touching call sites. Each module exposes `getStats()` aggregated by `GET /api/admin/concurrency` (superadmin only):

- `rateLimiter.ts` — token-bucket `RateLimiter { consume(key, cost): { ok, retryAfterMs } }`. `aiProxyLimiter` per-user/per-workspace (~90/min) on `/api/chatbot/query` & `/api/hermes/scaffold`; `abuseLimiter` per-IP (~600/min) on all `/api/*`. 429 + `Retry-After`.
- `sessionCache.ts` — LRU keyed by signed session token (TTL ~30s, max 2000); checked by `authMiddleware` before Better-Auth/Prisma; invalidated on logout via `sessionLogoutInvalidator` on `/api/auth/sign-out`.
- `writeQueue.ts` — in-process ordered serializer; wraps writes in `prisma.$transaction` (`packs.ts`, `telemetry.ts`, `presets.ts`); retries `SQLITE_BUSY` / Prisma `P2034` / `P2024` with exponential backoff.
- `semaphore.ts` — per-user cap (`withSlot(userId, 1, …)`) on MCP `generate_mantra_pack`, so one Team user's SSE run can't monopolize the event loop.

**SQLite settings that remove per-call DB serialization.** WAL mode (`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000`) applied at boot in `server/auth.ts` via `prisma.$queryRawUnsafe` (NOT `$executeRawUnsafe` — `PRAGMA journal_mode=WAL` returns a row). `connection_limit=8` (raised from 1) so session reads and GETs no longer queue on a single connection; writes still serialize through the write queue + `$transaction`. Session-cache hits skip Prisma entirely.

**Externalization checklist (future horizontal scale-out).** Swap each in-process default for a shared backend implementing the same interface:

- Redis-backed `RateLimiter` (shared per-user buckets).
- Shared `SessionCache` (Redis) with logout invalidation propagated across instances.
- Shared `WriteQueue` (Redis or Postgres advisory lock) — or migrate writes to Postgres.
- Shared MCP `Semaphore` (Redis).
- SSE session affinity (sticky / hash-based load balancing) so a client's SSE stream stays on one instance.
- Webhook dedup store (Redis SET with TTL) replacing the in-process Map.
- Migration path: SQLite -> Postgres (removes the single-writer constraint) plus N instances behind a load balancer.
