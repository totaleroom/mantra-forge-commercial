# CLAUDE.md — Mantra Forge v3.0

Canonical rules live in [`AGENT.md`](AGENT.md) and [`SPEC.md`](SPEC.md).

## Architecture Summary

- **Frontend / SSR**: TanStack Start + React 19.3 + Vite 8.4 + Base UI + Tailwind CSS 4.3 + Motion 12 + CodeMirror 6 (`src/router.tsx`, `src/server.ts`, `src/routes/`, `src/components/`, `src/hooks/useStudioState.ts`). Strictly pure TypeScript (`"allowJs": false`).
- **Backend / RPC**: Bun 1.4 production entrypoint (`server.ts`) mounting Hono 5 + typed oRPC (`/rpc/*`) + OpenAPI 3.1 (`/api/openapi.json`) + MCP (`/mcp`) + `/p/:slug` hosted previews (`server/app.ts`, `server/orpc.ts`, `server/routes/`, `server/services/`).
- **Database**: SQLite WAL via `bun:sqlite` + Drizzle ORM (`server/db/schema.ts`, `server/db/index.ts`, 20 tables) serialized via `WriteQueue`.
- **Security**: Better Auth `HttpOnly` signed sessions, `accountStatus` enforcement, SSRF guards, non-root container runtime (`uid=1000`), and `sandbox="allow-scripts allow-forms"` previews.

## Verification Commands

```bash
bun run format
bun run check
bun run build
```
