---
type: INSTRUCTION
project: MindGraph
layer: conventions
applies_to: [TypeScript, React, Hono, Prisma]
---

# MindGraph — Code Style

> Strict coding guidelines for TypeScript + React + Hono + Prisma. AI agents MUST follow these. Linter (ESLint 9 + Prettier 3) enforces the mechanical rules; this doc explains the why.

## 1. Naming

| Element | Convention | Example |
|---------|------------|---------|
| Variables, functions | `camelCase` | `const recallResults = await searchNotes(query)` |
| TypeScript types, interfaces | `PascalCase` | `type NoteRecord = { … }` |
| React components | `PascalCase` | `function NoteCard(props: NoteCardProps) { … }` |
| React hooks | `use*` prefix | `function useRecallSession() { … }` |
| Files (components) | `PascalCase.tsx` | `NoteCard.tsx` |
| Files (everything else) | `kebab-case.ts` | `recall-ranker.ts` |
| Constants (true constants) | `UPPER_SNAKE_CASE` | `const MAX_NOTES_PER_RECALL = 10` |
| Database tables | `PascalCase` (Prisma default) | `model Note { … }` |
| Database columns | `camelCase` (Prisma default) | `userId`, `capturedAt` |
| Environment variables | `UPPER_SNAKE_CASE` | `BETTER_AUTH_SECRET`, `OPENAI_API_KEY` |
| Zod schemas | `*Schema` suffix | `const noteCreateSchema = z.object({ … })` |
| API route files | `kebab-case.ts`, resource name | `server/routes/notes.ts` |

## 2. TypeScript

- **Strict mode is non-negotiable.** `tsconfig.json` has `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitReturns": true`.
- **No `any`.** Use `unknown` if you genuinely don't know the type. Narrow with Zod before use.
- **No `as` casts** unless at a type boundary (e.g., parsing a JSON payload from a 3rd-party API). Always pair with a Zod parse.
- **Prefer `type` over `interface`** unless you need declaration merging (you almost never do).
- **All exported functions have explicit return types.** No inference for public API.
- **Branded types for IDs:** `type UserId = string & { __brand: 'UserId' }`. This prevents passing a `NoteId` where a `UserId` is expected.
- **No `enum`.** Use union string literals or `as const` objects. (`type Source = 'text' | 'voice' | 'image'`.)

## 3. React

- **Function components only.** No class components.
- **Hooks at the top.** Always call hooks unconditionally, before any early return.
- **One component per file.** A file may export sub-components only if they're used solely by the main component in that file.
- **Props are typed with a `*Props` type, defined immediately above the component.**
  ```tsx
  type NoteCardProps = { note: NoteRecord; onOpen: (id: NoteId) => void };
  export function NoteCard({ note, onOpen }: NoteCardProps) { … }
  ```
- **No default exports for components.** Named exports only — enables fast refresh and consistent import naming.
- **Effects are a last resort.** Prefer derived state, `useMemo`, or Zustand selectors. Every `useEffect` must have a comment explaining why derived state wasn't enough.
- **Inline styles only for one-off dynamic values** (e.g., positioning based on a measured ref). All else goes through Tailwind classes or `styles/globals.css`.
- **ADHD UX rule**: No flashing animations, no auto-scroll, no auto-advancing carousels. Motion is Framer Motion spring-based only.

## 4. Hono (Backend)

- **One router per resource.** `notes.ts` exports `notesRouter`, mounted in `server/index.ts`.
- **Auth middleware first.** Every route except `/api/auth/*` and `/api/health` uses `authMiddleware`.
- **Validate input with Zod at the route boundary.** No route handler reads `c.req.json()` without parsing through a Zod schema first.
- **Standard response envelope:**
  ```ts
  type ApiSuccess<T> = { data: T; error: null };
  type ApiError = { data: null; error: { code: string; message: string; details?: unknown } };
  type ApiResponse<T> = ApiSuccess<T> | ApiError;
  ```
- **Status codes:**
  - `200` — success
  - `201` — created
  - `400` — validation error
  - `401` — not authenticated
  - `403` — authenticated but not allowed
  - `404` — not found
  - `409` — conflict (e.g., duplicate passkey enrollment)
  - `429` — rate limited
  - `500` — server error (never leak internal details)
- **Every database write uses `prisma.$transaction`.** SQLite concurrency limit is 1; even on Postgres, transactions keep multi-step writes consistent.
- **Background work goes to a queue, not the request handler.** Note creation returns `201` immediately; embedding + concept extraction happen async.

## 5. Prisma

- **`schema.prisma` is the physical source of truth.** `.agent/data/schema.md` is the human-readable spec; if they disagree, fix both in the same PR.
- **Every tenant-bound model has `userId` and an index on it.** No exceptions.
- **Use `@updatedAt` for `updatedAt` fields** — Prisma auto-updates them.
- **Soft delete via `isArchived: Boolean @default(false)`** for Note. Hard delete for User data on user request (GDPR).
- **Vector columns:** `vector Unsupported("vector(3072)")` with `@@index([vector], type: Ivfflat)` in the Embedding model.
- **Migrations are committed.** `prisma migrate dev` generates them; review before committing.
- **No `prisma.$disconnect()` in route handlers.** The singleton client manages connection lifecycle.

## 6. Error Handling

- **Throw typed errors in `server/lib/`, catch them in route handlers.**
  ```ts
  class NotFoundError extends Error { constructor(what: string) { super(`${what} not found`); this.name = 'NotFoundError'; } }
  ```
- **Route handlers convert errors to ApiError envelopes.** Central `errorHandler` middleware in `server/index.ts`.
- **Never `console.log` in production.** Use `console.error` for errors, structured JSON for diagnostics.
- **User-facing error messages are not technical.** "Note not found" not "Row with id=cmr… missing in Notes table".
- **External API errors are wrapped.** OpenAI failures become `EmbeddingError` with `cause` set to the original.

## 7. File Headers

Every TypeScript file starts with a one-line JSDoc comment describing its purpose:
```ts
/**
 * Recall search: pgvector top-K + concept-graph expansion + reranker.
 */
import { prisma } from '../lib/prisma.js';
```

No banner comments, no author tags, no "created on" dates — git tracks that.

## 8. Imports

- **Order:** Node built-ins → external packages → internal (`server/lib`, `src/lib`) → relative (`./`, `../`).
- **No barrel files.** Import directly from the source file.
- **Type-only imports use `import type`.** Helps Vite tree-shake.

## 9. Tests

- **Vitest, colocated in `tests/`.** `tests/notes.test.ts` tests `server/routes/notes.ts`.
- **Test names describe behavior:** `it('returns 401 when no session cookie is present', async () => { … })`.
- **No `expect.anything()`.** Be specific.
- **Use a test database.** `DATABASE_URL` points at `mindgraph_test` in CI. Run `prisma migrate reset` before each suite.
- **Mock OpenAI in unit tests.** Use `vi.mock('../lib/embeddings.js')`. Integration tests use a fixture-canned response.

## 10. Comments

- **Comments explain *why*, not *what*.** The code already says what.
- **No JSDoc on every function.** Only on public API exports that have non-obvious contracts.
- **TODOs have an owner and a ticket:** `// TODO(sam): extract to lib/recall-ranker.ts when graph expansion exceeds 3 hops (#MG-42)`.
- **No commented-out code in committed files.** Delete it; git remembers.

---
*Locked by Mantra Forge. ESLint config lives at `eslint.config.js`; Prettier at `.prettierrc`. Run `npm run lint` before every commit.*
