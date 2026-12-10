# Mantra Forge v3.0 — Builder & Agent Handoff (HANDOFF.md)

## 1. Purpose

This repository ships as a portable cross-builder codebase (`SPEC.md`, `DESIGN.md`, `HANDOFF.md`, `AGENTS.md`, `CLAUDE.md`) runnable locally, in CI, or inside multi-stage Docker containers using Bun 1.4+.

## 2. Architecture Layout

- `server.ts` — Production entrypoint (initializes SQLite WAL + 20 Drizzle tables, seeds docs/changelog, runs `ensureSuperadminBootstrapped`, mounts `apiApp`, serves immutable `/assets/*` and static files from `dist/client`, and forwards page requests to `dist/server/server.js`).
- `server/app.ts` — Hono 5 API + oRPC (`/rpc/*`) + OpenAPI (`/api/openapi.json`) + Auth + Studio + Previews (`/p/:slug`) + Admin + Billing + MCP app instance.
- `server/orpc.ts` — Strongly typed oRPC router (`health`, `packs`, `previews`, `docs`, `admin`) consumed directly by `src/lib/orpc.ts`.
- `server/db/` — Drizzle ORM SQLite schema (`schema.ts`) and synchronized write helpers (`index.ts`).
- `src/` — Pure strict TypeScript TanStack Start frontend (`src/router.tsx`, `src/server.ts`, `src/routes/*.tsx`, `src/components/`, `src/hooks/useStudioState.ts`, `src/lib/`, `src/data/`).
- `tests/` — Vitest 5.1 pure TypeScript test suites running against `:memory:` SQLite without external API keys.

## 3. Local Setup & Verification

```bash
bun install
cp .env.example .env
bun run dev:server   # API + oRPC server on :3000
bun run dev          # Vite + TanStack Start dev server on :5173 (proxies /api, /rpc, /mcp, /p)
```

Production build & run:

```bash
bun run check        # check:types, check:lint, format:check, test
bun run build
bun run start
```

## 4. Non-Negotiable Constraints for Next Agents

- Keep `"allowJs": false` across `src/` and `server/`; do not introduce `.js` or `.jsx` source files.
- Never import `server/app.ts` or `bun:sqlite` into client/SSR Vite modules (`src/server.ts` stays isolated from backend DB drivers).
- Keep preview iframes and `/p/:slug` responses locked to `sandbox allow-scripts allow-forms` (never `allow-same-origin`).
- Never store user BYOK API keys or GitHub PATs in SQLite tables or server logs.
- Serialize multi-step SQLite writes through `enqueueWrite(() => db.transaction(...))`.
