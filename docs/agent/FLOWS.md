# Development & Integration Flows

## End-to-end: context pack generation

```mermaid
sequenceDiagram
  participant User
  participant UI as React (Vite)
  participant API as Hono /api
  participant LLM as BYOK Provider
  participant IR as Project IR
  participant DB as SQLite (Prisma)

  User->>UI: Idea + stack tags + BYOK key
  UI->>API: POST /api/chatbot/query (Phase 1 meta)
  API->>LLM: Proxy (temperature forwarded)
  LLM-->>API: Blueprint JSON
  UI->>IR: buildProjectIR(meta, tags)
  IR-->>UI: emit prisma_schema + schema_md (deterministic)
  UI->>UI: scaffoldEngine (templates + vertical slice from IR)
  loop Phase 2 / 3
    UI->>API: POST /api/chatbot/query (per file)
    API->>LLM: Proxy
    LLM-->>API: Markdown / code
  end
  UI->>UI: validatePack + IR consistency + boot gate
  UI->>API: POST /api/packs (enqueueWrite + transaction)
  API->>DB: ContextPack + files (workspaceId scoped)
```

**Project IR** (`src/lib/projectIR.js`) is the schema source of truth after Phase 1. It emits `prisma/schema.prisma` and `.agent/data/schema.md` deterministically so LLM prose cannot drift from codegen.

## Home workspace UI flow

1. **Directives** — idea + optional doc scrape (min 15 chars)
2. **Configure Environment** — stack summary; Free gets heuristic AI Pick; Team gets LLM AI Pick (`canRunLlmTagPick`), Golden Paths, Customize pills, and **one** Ayu Architect CTA
3. **Learning Center** (🧠) — Team: pill explanations; Free: empty-state hint pointing to Team upgrade
4. **Generate** → Result view → ZIP / MCP sync / history

Tier copy is centralized in `src/data/forgeHomeCopy.js`.

## Settings modal flow

Grouped sections (`SETTINGS_SECTIONS` in `settingsConstants.js`):

| Section | Tabs | Purpose |
|---------|------|---------|
| Account | Profile, Billing, Notifications | Identity & plan |
| Workspace | Forge capabilities, AI providers, Generation tuning | BYOK + tier matrix |
| Integrations | Backend connection, MCP server | API base URL + agent bridge |
| Monitoring | System health, Local pack audit | `/api/health`, IndexedDB 3-day pack index |
| Superadmin | Admin console, Engine flags, Platform docs | `admin@mantra.com` only |

Panels: `HealthMonitorPanel`, `WorkspaceOverviewPanel`, `WorkspaceAuditPanel` (see `src/components/SettingsModal/`).

### Phase breakdown

| Phase | Engine | LLM? | Output |
|-------|--------|------|--------|
| 1 | `forgeEngine` meta prompt | Yes | Blueprint JSON (entities, tags) |
| 1.5 | `scaffoldEngine` | No | `package.json`, prisma, routes, IDE rules |
| 2 | `forgeEngine` per-file prompts | Yes | `.agent/*` knowledge docs |
| 3 | Optional extras | Yes | RAG, tailwind, skills |
| Post | `validator.js` | No | Score badge, warnings |

## Auth flow

1. Better-Auth handles sign-up/sign-in at `/api/auth/*`
2. Session cookie format: `<token>.<hmac-sha256-signature>` using `BETTER_AUTH_SECRET`
3. `authMiddleware` checks LRU `sessionCache` then Prisma
4. Workspace membership determines `workspaceId` for all pack queries

## MCP integration flow

1. **Team** user connects AI tool to `GET http://localhost:3000/api/mcp` (SSE)
2. Token: user `mcpToken` or session auth
3. `POST /api/mcp/active-pack` syncs browser pack → server store (per user)
4. MCP tools read active pack resources (`mantra://project/...`)
5. `generate_mantra_pack` uses per-user semaphore (`server/lib/concurrency/semaphore.ts`)

See [`docs/MCP_CONNECTION_GUIDE.md`](../MCP_CONNECTION_GUIDE.md).

## Hermes internal bridge

- Routes: `POST /api/hermes/*`
- Auth: `HERMES_INTERNAL_TOKEN` header (timing-safe compare)
- Used for scaffold/diagnostics automation — not public

## CI/CD flow (high level)

```
push/PR → lint + typecheck → build:client → (main only) Cloudflare Pages + Docker GHCR
```

Details: [`docs/ops/CI.md`](../ops/CI.md).

## Database evolution flow

```
Local dev: SQLite + prisma db push
CI validate: SQLite file + prisma validate/generate
Production target: PostgreSQL + prisma migrate deploy (when schema supports it)
```

Details: [`docs/ops/DATABASE.md`](../ops/DATABASE.md).

## Where to add a new feature

| Feature type | Start here |
|--------------|------------|
| New generated file type | `src/data/configConstants.js` (FMAP) → `forgeEngine.js` / `scaffoldEngine.js` |
| New API route | `server/routes/*.ts` → mount in `server/index.ts` |
| New tier gate | `tierFileGate.js` + `settingsConstants.js` |
| New LLM provider | `server/routes/chatbot.ts` provider branch |
| Concurrency-sensitive write | Wrap in `enqueueWrite()` from `server/lib/concurrency/writeQueue.ts` |
