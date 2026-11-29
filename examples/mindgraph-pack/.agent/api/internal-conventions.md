---
type: API_SCHEMA
project: MindGraph
layer: api
protocol: REST
---

# MindGraph — API Internal Conventions

> Route map, payload formats, status codes, and standard envelopes for the MindGraph REST API. All request bodies validated with Zod; all responses use the standard envelope.

## 1. Base URL

- Dev: `http://localhost:3001/api`
- Prod: `https://mindgraph.app/api`

## 2. Standard Response Envelope

Every response (success or error) uses one of these shapes:

```ts
type ApiSuccess<T> = { data: T; error: null };
type ApiError = { data: null; error: { code: string; message: string; details?: unknown } };
type ApiResponse<T> = ApiSuccess<T> | ApiError;
```

**Success example:**
```json
{ "data": { "id": "cmr…", "body": "focus mode idea", "status": "READY" }, "error": null }
```

**Error example:**
```json
{ "data": null, "error": { "code": "FREE_LIMIT", "message": "200 notes / month on free tier", "details": { "used": 200, "limit": 200 } } }
```

## 3. Status Codes

| Code | Used for |
|------|----------|
| 200  | Success on read, update |
| 201  | Resource created |
| 204  | Success with no body (rare) |
| 400  | Zod validation failure |
| 401  | No session, or session invalid |
| 403  | Authenticated but not allowed (e.g., wrong tier) |
| 404  | Resource not found, or found but not owned by caller |
| 409  | Conflict (e.g., duplicate passkey enrollment) |
| 402  | Tier limit reached (payment required) |
| 429  | Rate limited |
| 500  | Server error (never leak internal details) |
| 502  | Upstream (OpenAI) error |
| 504  | Upstream timeout |

## 4. Routes

### 4.1 Auth (Better Auth — mounted at `/api/auth/*`)

| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/api/auth/sign-up/email` | `{ email, password, name }` | `{ data: { user, session }, error: null }` |
| POST | `/api/auth/sign-in/email` | `{ email, password }` | `{ data: { user, session }, error: null }` |
| POST | `/api/auth/sign-out` | `{}` | `204` |
| POST | `/api/auth/forget-password` | `{ email, redirectTo }` | `200` |
| POST | `/api/auth/reset-password` | `{ token, newPassword }` | `200` |
| POST | `/api/auth/passkey/start` | `{}` | `{ data: { challenge, rpId, userHandle } }` |
| POST | `/api/auth/passkey/finish` | `{ attestation, clientData }` | `200` |
| GET  | `/api/auth/get-session` | — | `{ data: { user, session } \| null }` |

### 4.2 Notes

| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/api/notes` | `{ body, source, capturedAt? }` | `201 { data: Note }` |
| GET  | `/api/notes` | query: `?limit=20&cursor=…` | `200 { data: Note[], nextCursor }` |
| GET  | `/api/notes/:id` | — | `200 { data: Note }` |
| PATCH | `/api/notes/:id` | `{ body?, isPinned?, isArchived? }` | `200 { data: Note }` |
| DELETE | `/api/notes/:id` | — | `204` |

**Zod schemas:**
```ts
const noteCreateSchema = z.object({
  body: z.string().min(1).max(8000),
  source: z.enum(['text', 'voice', 'image']),
  capturedAt: z.coerce.date().optional(),
});
const noteUpdateSchema = z.object({
  body: z.string().min(1).max(8000).optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});
```

### 4.3 Recall (search)

| Method | Path | Body / Query | Returns |
|--------|------|--------------|---------|
| POST | `/api/recall` | `{ query, limit? }` | `200 { data: RecallResult[] }` |
| GET  | `/api/recall/daily` | — | `200 { data: RecallSession }` |
| POST | `/api/recall/daily/:id/open` | `{ noteId }` | `200 { data: RecallSession }` (increments `openedCount`) |
| POST | `/api/recall/daily/:id/dismiss` | `{ noteId }` | `200 { data: RecallSession }` |

**RecallResult:**
```ts
type RecallResult = {
  note: Note;
  score: number;        // 0..1, weighted blend
  matchedConcepts: { id: string; label: string; salience: number }[];
  debug?: { semanticScore: number; graphScore: number }; // only in dev mode
};
```

### 4.4 Concepts (graph)

| Method | Path | Body | Returns |
|--------|------|------|---------|
| GET  | `/api/concepts` | query: `?limit=200` | `200 { data: Concept[] }` |
| GET  | `/api/concepts/:id/neighbors` | — | `200 { data: { concepts: Concept[], links: ConceptLink[] } }` |
| PATCH | `/api/concepts/:id` | `{ label?, color? }` | `200 { data: Concept }` |
| DELETE | `/api/concepts/:id` | — | `204` (also deletes links + noteConcept rows) |

### 4.5 Admin (superadmin only)

See `server/routes/admin.ts`. All `/api/admin/*` routes require `user.role === 'admin'` or `user.email` in superadmin whitelist.

## 5. Pagination

Cursor-based, never offset. Cursor is a base64-encoded JSON of `{ capturedAt, id }` (lexicographic ordering on `(capturedAt DESC, id DESC)`).

```ts
type Paginated<T> = { data: T[]; nextCursor: string | null };
```

## 6. Idempotency

For POST endpoints that create resources, clients may send `Idempotency-Key` header. The server caches the response for 24h; same key returns the cached response. Used for note creation (mobile offline retry).

## 7. Errors by Code

| Code | Meaning | HTTP |
|------|---------|------|
| `VALIDATION` | Zod parse failed | 400 |
| `UNAUTHENTICATED` | No session | 401 |
| `FORBIDDEN` | Wrong role or tier | 403 |
| `NOT_FOUND` | Resource missing or not owned | 404 |
| `CONFLICT` | Duplicate (e.g., passkey) | 409 |
| `FREE_LIMIT` | Tier limit reached | 402 |
| `RATE_LIMITED` | Too many requests | 429 |
| `UPSTREAM` | OpenAI / Whisper error | 502 |
| `UPSTREAM_TIMEOUT` | OpenAI timeout | 504 |
| `INTERNAL` | Unexpected server error | 500 |

## 8. Rate Limit Headers

```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
X-RateLimit-Reset: 1782791423
```

## 9. Validation Pattern (route handler)

```ts
import { z } from 'zod';
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import { ApiError, ApiSuccess } from '../lib/envelope.js';

const notesRouter = new Hono<{ Variables: { user: User } }>();
const noteCreateSchema = z.object({ /* … */ });

notesRouter.post('/api/notes', authMiddleware, async (c) => {
  const user = c.get('user');
  const parsed = noteCreateSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return c.json(ApiError('VALIDATION', parsed.error.issues[0]?.message ?? 'Invalid body'), 400);
  }
  const note = await prisma.note.create({ data: { ...parsed.data, userId: user.id } });
  // enqueue embedAndExtract(note.id) — async
  return c.json(ApiSuccess(note), 201);
});
```

## 10. OpenAPI (post-MVP)

For MVP, this document is the API contract. Post-MVP: generate OpenAPI from Zod schemas via `zod-openapi`; expose `/api/openapi.json` and `/api/docs`.

---
*Locked by Mantra Forge. Routes are mocked in `tests/recall.test.ts` — keep them in sync.*
