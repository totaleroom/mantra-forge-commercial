---
description: Windsurf Cascade rules for Mantra Forge — multi-tenant BYOK SaaS context engine.
---

# Mantra Forge — Windsurf Rules

## Project Identity
Mantra Forge is a multi-tenant BYOK SaaS that generates AI context packs. Users bring their own LLM keys. Context packs are structured documents that help AI agents work accurately without hallucinations.

## Stack Quick Reference
- Frontend: React + Vite (TypeScript)
- Backend: Hono.js (TypeScript, port 3000)
- DB: SQLite via Prisma (WAL mode + `busy_timeout=5000` at boot, `connection_limit=8`)
- Auth: Better-Auth with HMAC-SHA256 signed cookies; LRU `SessionCache` (TTL ~30s) checked before Better-Auth/Prisma, invalidated on logout
- Payments: Polar.sh

## Critical Rules

**DATABASE**: Every query that touches workspace data MUST have `workspaceId` in the WHERE clause. No exceptions.

**AUTH**: Session tokens in cookies must be signed as `<token>.<signature>` using HMAC-SHA256 with `BETTER_AUTH_SECRET`. The user `admin@mantra.com` is superadmin — never gate them behind tier checks.

**CONCURRENCY**: Single-writer SQLite (WAL = one writer + many concurrent readers). Route all writes through `server/lib/concurrency/writeQueue.ts` (`enqueueWrite(() => prisma.$transaction(...))`) which serializes writes in-process and retries `SQLITE_BUSY`/`P2034`/`P2024` with backoff. Per-user/per-IP rate limiters and a per-user MCP generation semaphore live in `server/lib/concurrency/`. Never write in parallel.

**FRONTEND**: No large static data arrays in JSX files. All constants go in `src/data/` directory.

## Tier Permissions

> Product: **Free + Team** — see `docs/agent/TIERS.md`

| Tier | Pack output | Tag / stack | MCP console |
|------|-------------|-------------|-------------|
| free | 5 preview files | ❌ | ❌ |
| team | full pack | ✅ | ✅ |
| superadmin | unlimited | ✅ | ✅ |

## MCP Server
Available at `/api/mcp` — SSE transport. **Team** tier and superadmin.

## Key File Locations
```
server/routes/admin.ts     → Admin access control (admin@mantra.com whitelisted)
server/routes/mcp-sse.ts   → MCP endpoint
server/routes/auth.ts      → Auth + bypass login
prisma/schema.prisma       → Data model (source of truth)
src/App.jsx                → Main React application
docs/                      → All documentation
```

## Recovery
If confused: Read `AGENT.md` section 1 and 4. Keep it minimal. Don't invent packages.
