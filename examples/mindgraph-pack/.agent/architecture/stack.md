---
type: SYSTEM_DEFINITION
project: MindGraph
layer: architecture
---

# MindGraph — Tech Stack

> Synergistic stack for an ADHD-friendly note-taking app with semantic + conceptual graph memory. Locked here so AI agents never invent alternatives mid-build.

## Stack Map

| Layer | Technology | Why |
|-------|------------|-----|
| Frontend | **React 19 + Vite 8** | SPA-friendly, fast HMR, no SSR complexity for an authenticated personal app |
| Language | **TypeScript 6** (strict) | End-to-end type safety from Prisma schema to React props |
| Backend | **Hono 4** | Lightweight, web-standard, fits Render's Node runtime |
| API Protocol | **REST** + Zod | Simple, cacheable, easy to mock; Zod schemas shared between client and server |
| Database | **PostgreSQL 16** + **Prisma 5** | Relational + pgvector for embeddings; Prisma for type-safe queries |
| Vector Search | **pgvector** with ivfflat index | Embeddings live next to relational data — no separate vector DB to operate |
| Auth | **Better Auth 1.6** | HMAC-SHA256 signed cookies, email/password + WebAuthn passkeys, no vendor lock-in |
| State (client) | **Zustand 5** | Minimal boilerplate, works without React Query ceremony for an app this size |
| Forms | **React Hook Form 7** + **Zod 4** | Type-safe validation; same Zod schemas reused from the API |
| UI Library | **Shadcn/UI** + **Tailwind 4** | Copy-paste components, no runtime dependency, fully themeable for calm UX |
| Animation | **Framer Motion 12** | Spring-based, gentle motion — required by ADHD-friendly UX rule |
| AI Integration | **Direct API Call** to OpenAI | BYOK originally; for MVP, server-side OpenAI key (text-embedding-3-large, GPT-4o-mini, Whisper) |
| Caching | **None** | Postgres + Prisma connection pool is sufficient at < 100 users; add Valkey post-MVP |
| Background Jobs | **Render Cron** + in-process queue | Daily recall cron + embedding retry queue |
| Deployment | **Render** (web service + managed Postgres) | One-click pgvector add-on, ephemeral filesystem, $7/mo entry point |
| Tooling | **ESLint 9 + Prettier 3 + Vitest 2** | Flat config, fast tests, no Babel |
| Process Mgmt | **PM2** (only when self-hosting on VPS) | Production deploy script uses `scripts/deploy.sh` |

## Synergy Notes

- **Prisma + pgvector**: Prisma 5 supports `Unsupported("vector(3072)")` for the Embedding entity. Raw queries for vector search use `prisma.$queryRaw` with the `<=>` (cosine distance) operator.
- **Zod + Prisma**: Generate Zod schemas from Prisma models via `zod-prisma-types` (post-MVP) or hand-maintain for MVP. Either way, the API validates request bodies with the same schemas the client uses.
- **Better Auth + Render**: Render's managed Postgres works with Better Auth's Prisma adapter out of the box. Sessions are stored in the `Session` table; cookies are signed with `BETTER_AUTH_SECRET`.
- **Direct OpenAI calls + Render cron**: No LangChain needed for MVP — `fetch('https://api.openai.com/v1/embeddings', …)` is enough. Cron runs daily recall via `tsx scripts/daily-recall.ts`.

## Anti-Synergy (avoid these combinations)

- ❌ Don't pair Next.js + Hono — they overlap on server routing. Pick one. **We picked Hono.**
- ❌ Don't add Redis for caching at < 100 users — it's operating cost without payoff.
- ❌ Don't use Drizzle alongside Prisma — pick one ORM. **We picked Prisma.**
- ❌ Don't store embeddings in a separate vector DB (Qdrant, Pinecone) — pgvector keeps them next to the notes and saves an entire service to operate.

## Scaling Path (post-MVP)

| Trigger | Action |
|---------|--------|
| > 100 users | Add Render Postgres high-availability plan; switch to PgBouncer connection pooler |
| > 1k users | Move embeddings to a dedicated Qdrant cluster; keep concept graph in Postgres |
| > 10k users | Shard by userId; introduce read replicas for recall search |
| Embedding cost > $200/mo | Switch to a smaller embedding model (text-embedding-3-small) or self-host BGE |

## Hosting Topology (MVP)

```
[Browser / PWA] ──HTTPS──> [Render Web Service: Hono on Node 22]
                                    │
                                    ├─── [Render Managed Postgres 16 + pgvector]
                                    ├─── [OpenAI API: embeddings + GPT-4o-mini + Whisper]
                                    └─── [Render Cron: daily-recall.ts at user-chosen hours]
```

## Environment Surface (see `.agent/infra/environment.md` for full list)

- `DATABASE_URL` — Render Postgres connection string
- `BETTER_AUTH_SECRET` — 32+ char random; signs session cookies
- `OPENAI_API_KEY` — server-side; used for embeddings, concept extraction, Whisper
- `PORT` — Render injects; bind `0.0.0.0:$PORT`

---
*Locked by Mantra Forge. Any change here requires updating `.agent/data/schema.md` and re-running `python scripts/sync-agent-context.py`.*
