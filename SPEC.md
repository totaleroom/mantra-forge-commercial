# Mantra Forge v3.0 — Technical Specification (SPEC.md)

## 1. Architecture Stack (Golden Stack 2026)

| Layer | Technology | Entrypoint / Module |
| --- | --- | --- |
| Runtime & Package Manager | Bun `>=1.4` | `server.ts`, `bun.lock` |
| Web & SSR Framework | TanStack Start + React 19.3 + Vite 8.4 (Rolldown) | `src/router.tsx`, `src/server.ts`, `src/routes/` |
| UI & Styling | Base UI + Tailwind CSS 4.3 (`@tailwindcss/vite`) + Motion 12 + Lucide + CodeMirror 6 | `src/index.css`, `src/components/` |
| API & RPC | Hono 5 + Typed oRPC (`/rpc/*`) + OpenAPI 3.1 (`/api/openapi.json`) + Zod 4 | `server/app.ts`, `server/orpc.ts`, `server/routes/` |
| Database & ORM | SQLite (`bun:sqlite` WAL) + Drizzle ORM 0.45 + Serialized `WriteQueue` | `server/db/schema.ts`, `server/db/index.ts` |
| Authentication & RBAC | Better Auth 1.6 (`HttpOnly` HMAC cookies, `accountStatus` enforcement) | `server/auth.ts`, `server/middleware/auth.ts` |
| Agent Integrations | MCP Streamable HTTP (`/mcp`, `/api/mcp/http`), Stdio MCP, ACP (`POST /api/acp`) | `server/mcp.ts`, `server/routes/mcp-streamable.ts`, `server/routes/acp.ts` |
| Quality Tooling | TypeScript 7 strict (`allowJs: false`), Oxlint (`--type-aware`), Oxfmt, Vitest 5.1 | `package.json`, `tsconfig.json`, `vitest.config.ts` |

## 2. Core Capabilities

1. **Zero-Key Instant Demo Mode (Stages 1–5)**: Users explore Socratic Grill-Me discovery, 2026 Golden Stack & PRD synthesis, Drizzle + OpenAPI + Cross-Builder Pack generation (`SPEC.md`, `DESIGN.md`, `HANDOFF.md`, `server/db/schema.ts`, IDE rules), CodeMirror inspection/patching, and sandboxed HTML5 preview without signing in or supplying an API key.
2. **BYOK Agentic Reasoning Engine**: Authenticated or guest BYOK connections route through `server/routes/studioHarness.ts` and `server/lib/agenticReasoningEngine.ts` with deterministic tool grounding, critique loops, and live SSE traces (`init`, `tool`, `thinking`, `loop`, `validate`, `done`, `error`).
3. **Cloud Pack Persistence & MCP Sync**: Signed-in active accounts persist, load, and delete packs in SQLite (`context_pack` + `generated_file`) via oRPC (`/rpc/packs/*`) and sync active bundles to MCP agents.
4. **24h Self-Hosted Preview Sandbox**: `/api/previews/publish` and `/rpc/previews/publish` store compressed HTML5 bundles (`<=900 KB` gzipped) with 24h TTL served at `GET /p/:slug` under strict `Content-Security-Policy: sandbox allow-scripts allow-forms; default-src 'self' 'unsafe-inline' data: https:; frame-ancestors 'self'`.
5. **Superadmin Cockpit (`/admin`)**: Real-time telemetry, `accountStatus` activation (`active`, `pending`, `suspended`), System DAG inspection, client/server bug trap viewer, and dev/tier feature flags.

## 3. Data Persistence (20 Drizzle SQLite Tables)

- Auth & RBAC: `user`, `session`, `account`, `verification`, `user_intent_profile`
- Workspaces & Packs: `workspace`, `member`, `context_pack`, `generated_file`, `preset`, `learning_feedback`, `whatsapp_contact`
- Documentation & Ops: `doc_page`, `doc_audit_log`, `changelog_entry`, `deployment_record`, `generation_log`, `system_event`, `system_metric`
- Hosted Previews: `preview_deployment`

## 4. Verification Commands

```bash
bun run check   # check:types && check:lint && format:check && test
bun run build   # Vite client + TanStack Start SSR production bundle
bun run start   # Launch production Bun server on PORT (default 3000)
```
