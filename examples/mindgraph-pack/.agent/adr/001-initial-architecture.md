---
type: ADR
project: MindGraph
id: 001
title: Initial Architecture
status: Accepted
date: 2026-06-30
---

# ADR-001 — Initial Architecture for MindGraph

## Context

MindGraph is an ADHD-friendly note-taking app that recalls users' memories and connects related notes through a per-user knowledge graph. The MVP targets < 100 users on a Render free/starter tier budget. The architecture must support:

1. **Zero-friction capture** of text / voice / image notes (< 5s from app-open to saved)
2. **Hybrid semantic + conceptual graph recall** (sub-800ms p95 search latency)
3. **Daily proactive resurface** of forgotten notes (per-user, at user-chosen hour)
4. **ADHD-friendly UX** (calm, low-noise, no streaks)
5. **Multi-tenant isolation** (every user's data is private; vector search must never leak across users)
6. **Sub-$50/mo operating cost at launch** (founder-funded, not venture-backed)

## Decision

### Frontend: React 19 + Vite 8

**Chosen over Next.js** because:
- MindGraph is a single-tenant-per-user authenticated app — no SEO, no SSR, no public marketing pages in the MVP
- Vite's HMR is faster than Next's dev server, improving dev velocity
- No Next.js server-action / RSC complexity needed for a personal CRUD app
- Smaller bundle (~150KB vs ~250KB for Next)

**Trade-offs accepted:** No SSR means no SEO for user content — acceptable since all content is private. Post-MVP marketing site will be a separate Next.js app.

### Backend: Hono 4 on Node 22

**Chosen over Next.js API Routes / Fastify / Express** because:
- We already chose Vite (not Next) for the frontend, so Next API Routes is not an option
- Hono is web-standard (works on Render, Cloudflare Workers, Bun) — portability insurance
- Smaller surface area than Fastify; faster cold-start than Express
- Hono's `streamText` helper is convenient for the LLM streaming responses (post-MVP BYOK chat)

**Trade-offs accepted:** Smaller ecosystem than Express; some middleware needs to be hand-written.

### Database: PostgreSQL 16 + Prisma 5 + pgvector

**Chosen over (a) SQLite, (b) Postgres + Drizzle, (c) Postgres + separate Qdrant vector DB** because:
- pgvector keeps embeddings next to relational data — one service to operate, one backup, one connection pool
- At < 100 users, pgvector's ivfflat index is more than fast enough; Qdrant is operation overhead without payoff
- Prisma's type-safe client + migration story is more mature than Drizzle's at the time of writing
- Postgres 16 has `pg_trgm` for keyword fallback search in the same DB

**Trade-offs accepted:** pgvector is slightly slower than dedicated vector DBs at > 1M vectors — acceptable at MVP scale. Prisma's runtime is heavier than Drizzle's — acceptable for a small app.

### Auth: Better Auth 1.6 with email/password + WebAuthn passkeys

**Chosen over Clerk / Auth0 / Supabase Auth** because:
- No vendor lock-in; user data stays in our Postgres
- HMAC-SHA256 signed session cookies (no third-party session service)
- WebAuthn passkeys are first-class — critical for ADHD users who forget passwords
- $0/mo (Clerk is $25/mo+ at 100 users)

**Trade-offs accepted:** More setup than Clerk; we maintain the auth code. Worth it for cost + data ownership.

### AI Integration: Direct OpenAI API calls (no LangChain)

**Chosen over LangChain / LlamaIndex** because:
- MVP needs exactly 3 calls: embeddings (`text-embedding-3-large`), concept extraction (`gpt-4o-mini`), voice transcription (`whisper-1`)
- Each is a single `fetch()` — no orchestration framework needed
- LangChain's abstraction costs ~50KB bundle + lock-in to their prompt format

**Trade-offs accepted:** When we add RAG / agentic features (post-MVP), we may revisit LangChain or LlamaIndex. For MVP, direct calls keep the bundle small and the code obvious.

### State Management: Zustand 5

**Chosen over Redux Toolkit / React Context / TanStack Query** because:
- App has 3 client-side state slices: notes list, recall search, UI/focus mode — Zustand handles this in ~50 LOC
- No server cache complexity (TanStack Query is overkill; we invalidate on mutation)
- No provider boilerplate (React Context requires tree-wide re-render for any state change)

**Trade-offs accepted:** No devtools as polished as Redux Toolkit — acceptable.

### UI: Shadcn/UI + Tailwind 4 + Framer Motion 12

**Chosen over MUI / Chakra / Radix-only** because:
- Shadcn/UI is copy-paste, not a runtime dependency — full control, no version lock-in
- Tailwind 4's CSS-first config matches the design tokens system (see `.agent/design-system/tokens.md`)
- Framer Motion's spring physics are required by the ADHD-friendly motion rule

**Trade-offs accepted:** More setup than MUI; we assemble primitives. Worth it for the calm, custom aesthetic.

### Deployment: Render (web service + managed Postgres + cron)

**Chosen over Vercel / Cloudflare Workers / VPS** because:
- Render has managed Postgres with pgvector add-on — one-click
- Cron jobs are first-class (needed for daily recall)
- $14/mo entry point (Starter web + Starter Postgres) fits the budget
- Vercel has no Postgres-with-pgvector; Cloudflare Workers can't run Prisma easily; VPS is operating overhead

**Trade-offs accepted:** Render's free tier spins down after 15 min inactivity — paying $7/mo for Starter avoids this.

## Consequences

### Positive
- Single-language codebase (TypeScript end-to-end) — types flow from Prisma to React props
- Single database to operate (Postgres + pgvector + pg_trgm) — one backup, one connection pool
- Total operating cost at 100 users: ~$25/mo (Render Starter web + Starter Postgres + OpenAI ~$10)
- Calm UX is achievable with the chosen UI stack (Framer Motion springs, calm tokens)

### Negative
- No SSR → no SEO for marketing pages (mitigation: separate Next.js marketing site post-MVP)
- pgvector scaling ceiling at ~1M vectors per table (mitigation: migrate to Qdrant when we approach 500k)
- Better Auth requires more code than Clerk (mitigation: well-documented patterns; see `.agent/api/security.md`)
- Direct OpenAI calls mean we own retry / error handling (mitigation: robust retry queue per `.agent/architecture/data-flow.md`)

### Risks
- **pgvector performance at scale** — mitigated by ivfflat tuning plan in `.agent/data/schema.md`
- **OpenAI cost spike** — mitigated by per-user monthly cap on free tier + BYOK embedding model post-MVP
- **ADHD UX backlash if motion is too flashy** — mitigated by motion rules in `.agent/design-system/tokens.md` and lint rule against CSS `steps()` animations

## Alternatives Considered

### Alternative A: Next.js + Supabase + Auth0
- Pros: Faster MVP; Supabase has pgvector; Auth0 is turnkey.
- Cons: Auth0 is $25/mo+ at scale; Supabase vendor lock-in; Next.js bundle is 100KB heavier for no SSR benefit.
- **Rejected** for cost + bundle size + lock-in.

### Alternative B: Hono + SQLite + Turso
- Pros: $0/mo at any scale; SQLite is simpler.
- Cons: SQLite has no pgvector — would require a separate vector DB, breaking the "one DB" principle. Turso adds latency for embedded reads.
- **Rejected** because the whole value prop is in-vector-search recall, which requires pgvector or a separate vector DB.

### Alternative C: Cloudflare Workers + D1 + Vectorize
- Pros: Edge runtime is fast; $5/mo flat.
- Cons: Prisma doesn't run on Workers' runtime; Better Auth requires a Node-compatible runtime; pgvector → Vectorize means a second service to operate.
- **Rejected** for runtime incompatibility + operational complexity.

## Follow-on ADRs (post-MVP)

- ADR-002: Self-hosted BGE embeddings vs OpenAI (cost ceiling)
- ADR-003: Qdrant vs Postgres-only at 500k notes
- ADR-004: PWA offline strategy for mobile capture
- ADR-005: pgcrypto envelope encryption for note bodies (GDPR-strict markets)

---
*Generated by Mantra Forge. To revisit this decision, open a new ADR in `.agent/adr/` referencing this one.*
