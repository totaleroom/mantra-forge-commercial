# Mantra Forge v3.0

**Mantra Forge** is a cross-builder AI context architect and preview sandbox built on **Bun 1.4, Hono 5, oRPC, TanStack Start, React 19, Base UI, Tailwind CSS 4, Better Auth 1.6, and Drizzle ORM (SQLite WAL)**.

It converts product ideas into deterministic Cross-Builder Context Packs (`SPEC.md`, `DESIGN.md`, `HANDOFF.md`, `PRD.md`, Drizzle schemas, OpenAPI 3.1 contracts, IDE rules, and sandboxed HTML5 previews) ready for Google AI Studio, Cursor, Claude Code, Stitch, and MCP agents.

---

## Key Capabilities

- **Instant Zero-Key Demo Mode (`/studio?demo=saas-crm`)**: Complete 5-stage Studio workflow (`Brief`, `Grill Me`, `2026 Golden Stack & PRD`, `Bundle & CodeMirror Editor`, `Preview & Handoff`) runnable immediately in browser without an API key or account.
- **Model-Agnostic BYOK Reasoning (`POST /api/studio/*`)**: Bring your own key (`OpenAI`, `Anthropic`, `Google Gemini`, `OpenRouter`, `Groq`, `DeepSeek`, `Mistral`, `Together`, `Sumopod`, or Custom HTTPS proxy) with deterministic domain analysis, self-critique loops, and real-time SSE traces.
- **Typed oRPC + OpenAPI 3.1 (`/rpc/*`, `/api/openapi.json`)**: Shared end-to-end TypeScript contracts across packs, 24h previews, platform documentation, and admin telemetry.
- **24h Self-Hosted Preview Hosting (`/p/:slug`)**: One-click publish of generated interactive HTML5 prototypes behind strict CSP sandboxing (`sandbox allow-scripts allow-forms`), plus downloadable ZIP and `.tar.gz` archives.
- **Bidirectional Cloud Packs & MCP Bridge (`/mcp`)**: Store, load, and sync packs via SQLite + Drizzle and expose active context bundles over Streamable HTTP MCP or stdio MCP (`server/mcp.ts`).
- **Hardened Auth & Superadmin Cockpit (`/admin`)**: Better Auth `HttpOnly` signed sessions, account activation lifecycle (`active`, `pending`, `suspended`), telemetry, System DAG viewer, bug traps, and runtime feature flags.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Runtime** | Bun 1.4+ |
| **Frontend & SSR** | TanStack Start, React 19.3, Vite 8.4 (Rolldown), Base UI, Tailwind CSS 4.3, Motion 12, CodeMirror 6 |
| **Backend & RPC** | Hono 5, oRPC (`@orpc/server`, `@orpc/openapi`), Zod 4 |
| **Database** | SQLite (WAL mode) + Drizzle ORM 0.45 (`bun:sqlite`) + `WriteQueue` serialization |
| **Authentication** | Better Auth 1.6 (`HttpOnly` HMAC cookies, dynamic reverse-proxy `trustedOrigins`, optional GitHub OAuth & SMTP) |
| **Quality Gate** | TypeScript 7 (`allowJs: false`), Oxlint (`--type-aware`), Oxfmt, Vitest 5.1 |

---

## Quickstart

```bash
bun install
cp .env.example .env

# Run verification gates & production build
bun run check
bun run build

# Start production server (serves SSR, client assets, API, oRPC, previews, MCP on :3000)
bun run start
```

For local development with hot reload:

```bash
bun run dev:server   # Backend API & oRPC server on :3000
bun run dev          # Vite + TanStack Start SSR on :5173
```

---

## Docker Production Deployment

The repository ships a 3-stage `oven/bun:1-slim` `Dockerfile` running as non-root `bun` (`uid=1000`) with built-in CSS asset verification and `/api/health` readiness probes:

```bash
docker compose build
docker compose up -d --wait
```

Ensure `.env` defines a strong 32+ character `BETTER_AUTH_SECRET`, canonical `BETTER_AUTH_URL`, and allowed origins before launching in production.
