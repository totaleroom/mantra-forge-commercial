---
type: SYSTEM_DEFINITION
project: MindGraph
layer: architecture
---

# MindGraph — Folder Structure

> Standard layout for an ADHD-friendly note-taking app. The `.agent/` directory is the source of truth; the runtime code lives alongside it.

## Tree

```
mindgraph/
├── .agent/                       # Source-of-truth context for AI agents
│   ├── INDEX.md                  # Manifest — read this first
│   ├── product/
│   │   └── product-requirements.md
│   ├── architecture/
│   │   ├── stack.md
│   │   ├── folder-structure.md   # ← this file
│   │   └── data-flow.md
│   ├── conventions/
│   │   ├── code-style.md
│   │   └── anti-patterns.md
│   ├── design-system/
│   │   └── tokens.md
│   ├── data/
│   │   ├── schema.md             # Logical schema spec (Prisma is the physical source)
│   │   └── seed.md
│   ├── api/
│   │   ├── internal-conventions.md
│   │   └── security.md
│   ├── infra/
│   │   ├── environment.md
│   │   ├── deploy.md
│   │   └── ci-cd.md
│   ├── domain/
│   │   └── glossary.md
│   ├── adr/
│   │   └── 001-initial-architecture.md
│   └── build-order/
│       ├── 00-bootstrap.md
│       ├── 01-database.md
│       ├── 02-backend.md
│       └── 03-frontend.md
│
├── prisma/
│   ├── schema.prisma             # Physical DB schema (Postgres + pgvector)
│   ├── migrations/               # Prisma migrate output — committed
│   └── seed.ts                   # Database seeder (tsx)
│
├── server/
│   ├── index.ts                  # Hono app entry — bind 0.0.0.0:$PORT
│   ├── auth.ts                   # Better Auth instance + Prisma adapter
│   ├── lib/
│   │   ├── prisma.ts             # Prisma client singleton
│   │   ├── embeddings.ts         # OpenAI text-embedding-3-large wrapper
│   │   ├── concepts.ts           # GPT-4o-mini concept extractor
│   │   ├── whisper.ts            # Voice transcription client
│   │   ├── recall.ts             # Recall ranking: pgvector + graph expansion
│   │   └── graph.ts              # ConceptLink weight refresh
│   ├── middleware/
│   │   └── auth.ts               # Better Auth session middleware
│   └── routes/
│       ├── auth.ts               # /api/auth/* — Better Auth handler
│       ├── notes.ts              # /api/notes — CRUD + search
│       ├── recall.ts             # /api/recall — semantic + graph search
│       ├── concepts.ts           # /api/concepts — graph CRUD
│       ├── daily.ts              # /api/daily — daily recall session
│       └── webhooks.ts           # /api/webhooks/* — Polar.sh + internal
│
├── src/                          # React + Vite frontend
│   ├── main.tsx                  # Vite entry
│   ├── App.tsx                   # Root + router
│   ├── auth-client.ts            # Better Auth client
│   ├── lib/
│   │   ├── api.ts                # Typed fetch client (zod-validated)
│   │   └── store.ts              # Zustand stores (notes, recall, ui)
│   ├── components/
│   │   ├── ui/                   # Shadcn/UI primitives (Button, Dialog, …)
│   │   ├── CaptureBar.tsx        # Zero-friction note input
│   │   ├── NoteCard.tsx          # Single note display
│   │   ├── RecallSearch.tsx      # Cmd+K recall search
│   │   ├── GraphView.tsx         # Force-directed concept graph (d3-force)
│   │   ├── DailyRecallBanner.tsx # Daily session prompt
│   │   └── FocusMode.tsx         # ADHD-friendly focus wrapper
│   ├── sections/
│   │   ├── Capture.tsx           # Capture flow section
│   │   ├── Recall.tsx            # Search + results section
│   │   ├── Graph.tsx             # Graph viz section
│   │   └── Settings.tsx          # Profile + ADHD preferences
│   ├── content/
│   │   └── copy.ts               # All user-facing strings (no inline copy in JSX)
│   └── styles/
│       └── globals.css           # Tailwind + design tokens
│
├── scripts/
│   ├── sync-agent-context.py     # Compiles CLAUDE.md / .cursor/rules from .agent/
│   ├── daily-recall.ts           # Cron job: generate daily RecallSession per user
│   └── deploy.sh                 # VPS deploy (Nginx + PM2 + Certbot)
│
├── tests/
│   ├── setup.ts                  # Vitest setup (in-memory Postgres or test DB)
│   ├── smoke.test.ts             # Boot + auth + note CRUD smoke
│   ├── recall.test.ts            # Recall precision fixture tests
│   └── embeddings.test.ts        # Embedding + concept extraction contracts
│
├── .github/
│   └── workflows/
│       └── ci.yml                # Lint + typecheck + test on push
│
├── public/                       # Static assets served by Vite
├── index.html                    # Vite HTML entry
├── vite.config.ts
├── tsconfig.json
├── tsconfig.server.json
├── tailwind.config.js
├── package.json
├── .env.example
├── .gitignore
├── CLAUDE.md                     # Compiled from .agent/ — do not edit directly
├── AGENTS.md                     # Compiled from .agent/ — do not edit directly
├── .cursor/rules/                # Compiled Cursor rules — do not edit directly
└── README.md
```

## Rules

1. **No code outside this tree.** AI agents must not invent new top-level directories.
2. **`.agent/` is the source of truth.** If `prisma/schema.prisma` and `.agent/data/schema.md` disagree, the Prisma file wins for runtime but the markdown must be updated within the same PR.
3. **Compiled rule files** (`CLAUDE.md`, `AGENTS.md`, `.cursor/rules/*`, `.windsurfrules`, `.clinerules`) are generated by `scripts/sync-agent-context.py` — never edit them directly.
4. **User-facing strings** live in `src/content/copy.ts` — no inline copy in JSX (ADHD UX rule: copy is product, treat it as data).
5. **No `src/utils/` dumping ground.** Utility functions live in `src/lib/` or `server/lib/` and are named by domain, not by type.
6. **Tests mirror source.** `server/routes/notes.ts` is tested by `tests/notes.test.ts`; `src/components/NoteCard.tsx` is tested by `tests/NoteCard.test.tsx`.

---
*Locked by Mantra Forge. New directories require an ADR.*
