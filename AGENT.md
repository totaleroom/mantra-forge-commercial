# Mantra Forge v3.0 — Master Engineering & Agent Rules

> Canonical engineering constitution mirrored by `AGENTS.md` and `CLAUDE.md`.

## 1. Product Identity (General-Purpose)

**Mantra Forge** is a general-purpose, multi-tenant **Cross-Builder AI Context Architect & Preview Sandbox** running on **Bun 1.4, Hono 5, oRPC, TanStack Start + React 19.3, Base UI + Tailwind 4.3, Motion 12, Better Auth 1.6, and Drizzle ORM (SQLite WAL)**.

It supports every software domain cleanly through a unified 5-stage Studio workflow:

1. **Brief (`Stage 1`)** — Domain brief input, Instant Demo scenarios, or live BYOK configuration.
2. **Socratic Grill-Me (`Stage 2`)** — Pass 1 & 2 architectural interrogation locking tenancy, auth, and edge-case rules.
3. **2026 Golden Stack & PRD (`Stage 3`)** — Cohesive stack recommendation (`TanStack Start`, `Bun + Hono + oRPC`, `SQLite/PostgreSQL + Drizzle ORM`, `Better Auth`), trade-offs, and scored `PRD.md`.
4. **Full Cross-Builder Bundle (`Stage 4`)** — `SPEC.md`, `DESIGN.md`, `HANDOFF.md`, `PRD.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `BUILD_ORDER.md`, `TESTING_PLAN.md`, `DEPLOYMENT.md`, `server/db/schema.ts`, `.agent/api/openapi.yaml`, IDE rules, lazy CodeMirror 6 editor, Architecture Graph, and fast surgical patches.
5. **Sandboxed Preview & Agent Handoff (`Stage 5`)** — Interactive preview iframe (`sandbox="allow-scripts allow-forms"`), 24h self-hosted `/p/:slug` publishing, ZIP/`.tar.gz` downloads, one-time PAT GitHub push, Cloud Pack persistence, and MCP (`/mcp`) synchronization.

## 2. Core Routes

- `/` — Interactive landing page (`id`/`en`) with Demo & BYOK launch paths
- `/studio` — 5-Stage Studio V3 workspace
- `/docs` — Public documentation & changelog portal
- `/admin` — Superadmin Telemetry, Users & Activation RBAC, System DAG, Bug Traps, and Feature Flags
- `/signin`, `/signup`, `/forgot-password`, `/reset-password` — Authentication screens

## 3. Non-Negotiable Security & Architecture Invariants

1. **Multi-Tenant Isolation**: Filter workspace reads/writes by verified `workspaceId` or `userId`. Guests calling `/api/packs` or `orpc.packs.list` receive `{ packs: [] }`.
2. **Signed HttpOnly Cookies & RBAC**: Better Auth issues HMAC-SHA256 `HttpOnly` cookies using `BETTER_AUTH_SECRET`. Non-superadmin users require `accountStatus === "active"` for protected mutations. Superadmin emails come from `process.env.SUPERADMIN_EMAILS`.
3. **No Secret Persistence**: Never store BYOK keys or GitHub PATs in SQLite or server logs.
4. **Serialized Drizzle Transactions**: Wrap SQLite write operations via `enqueueWrite(() => db.transaction(...))` with WAL mode and `busy_timeout=5000`.
5. **Isolated Previews & SSRF Protection**: Never add `allow-same-origin` to preview sandboxes or `/p/:slug` CSP headers. Validate custom BYOK base URLs and outbound webhooks through `server/lib/urlGuard.ts`.
6. **SSR Bundle Boundary**: Never import `server/app.ts` or `bun:sqlite` from frontend/SSR modules (`src/`).

## 4. Verification Gate

Before committing or deploying any change, verify every gate passes cleanly:

```bash
bun run check   # tsc --noEmit, oxlint --type-aware, oxfmt --check, vitest run
bun run build   # Vite client + TanStack Start SSR production build
```
