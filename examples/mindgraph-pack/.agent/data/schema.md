---
type: DATABASE_SPEC
project: MindGraph
database: PostgreSQL 16 + pgvector
---

# MindGraph — Database Schema Specification

> Logical schema spec. The physical source of truth is `prisma/schema.prisma`. If this doc and the Prisma file disagree, the Prisma file wins for runtime; this doc must be updated in the same PR.

## 1. Extensions

- `pgvector` — vector type for embeddings (3072-dim for `text-embedding-3-large`)
- `pg_trgm` — trigram index for keyword fallback search on `Note.body`
- `btree_gin` — composite GIN indexes on tags (post-MVP)

## 2. Tables

### 2.1 `User` — account holder

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | `@id @default(cuid())` |
| `email` | `string` | UNIQUE, NOT NULL | `z.string().email()` |
| `name` | `string?` | nullable | `z.string().min(1).max(80)` |
| `emailVerified` | `boolean` | default `false` | set by Better Auth on verify |
| `image` | `string?` | nullable | avatar URL |
| `role` | `enum` | default `'member'` | `'admin' \| 'member'` |
| `subscriptionTier` | `enum` | default `'free'` | `'free' \| 'pro' \| 'team'` |
| `subscriptionStatus` | `enum` | default `'active'` | `'active' \| 'canceled' \| 'past_due'` |
| `focusModeEnabled` | `boolean` | default `true` | ADHD UX preference |
| `dailyRecallHour` | `int?` | 0–23 | local hour for daily resurface |
| `mcpToken` | `string?` | UNIQUE | for MCP integration (post-MVP) |
| `createdAt` | `datetime` | default `now()` | |
| `updatedAt` | `datetime` | `@updatedAt` | |

**Indexes:** `email` (unique), `subscriptionTier`

### 2.2 `Note` — a captured thought

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `userId` | `string` (cuid) | FK → `User.id`, NOT NULL | **multi-tenant boundary** |
| `body` | `text` | NOT NULL, max 8000 | `z.string().min(1).max(8000)` |
| `source` | `enum` | NOT NULL | `'text' \| 'voice' \| 'image'` |
| `capturedAt` | `datetime` | NOT NULL | may differ from `createdAt` for offline mobile |
| `isPinned` | `boolean` | default `false` | pinned bypasses daily recall prioritization |
| `isArchived` | `boolean` | default `false` | soft archive |
| `status` | `enum` | default `'PERSISTED'` | `'PERSISTED' \| 'EMBEDDING_QUEUED' \| 'EMBEDDED' \| 'CONCEPT_EXTRACTED' \| 'READY' \| 'EMBEDDING_FAILED'` |
| `embeddingError` | `string?` | nullable | last error message |
| `nextRetryAt` | `datetime?` | nullable | for retry queue |
| `createdAt` | `datetime` | default `now()` | |
| `updatedAt` | `datetime` | `@updatedAt` | |

**Indexes:** `userId`, `(userId, capturedAt DESC)`, `(userId, status)`, `body` GIN trigram

### 2.3 `Concept` — a node in the user's knowledge graph

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `userId` | `string` (cuid) | FK → `User.id`, NOT NULL | **multi-tenant boundary** |
| `label` | `string` | NOT NULL, max 80 | human-readable concept |
| `slug` | `string` | NOT NULL, regex `^[a-z0-9-]+$` | stable slug |
| `color` | `string?` | regex `^#?[0-9a-fA-F]{6}$` | optional hex color for graph viz |
| `createdAt` | `datetime` | default `now()` | |

**Indexes:** `(userId, slug)` unique, `(userId, label)`

### 2.4 `ConceptLink` — edge between two concepts (undirected, stored as bidirectional)

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `userId` | `string` (cuid) | FK → `User.id`, NOT NULL | **multi-tenant boundary** |
| `conceptAId` | `string` (cuid) | FK → `Concept.id`, NOT NULL | |
| `conceptBId` | `string` (cuid) | FK → `Concept.id`, NOT NULL | |
| `weight` | `float` | 0..1, NOT NULL | co-occurrence strength |
| `createdAt` | `datetime` | default `now()` | |
| `updatedAt` | `datetime` | `@updatedAt` | |

**Constraints:** `conceptAId < conceptBId` (enforced in app code to dedup bidirectional edges), unique `(userId, conceptAId, conceptBId)`

**Indexes:** `(userId, conceptAId)`, `(userId, conceptBId)`, `(userId, weight DESC)`

### 2.5 `NoteConcept` — join table: a note mentions a concept

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `noteId` | `string` (cuid) | FK → `Note.id` ON DELETE CASCADE, NOT NULL | |
| `conceptId` | `string` (cuid) | FK → `Concept.id` ON DELETE CASCADE, NOT NULL | |
| `userId` | `string` (cuid) | NOT NULL | **multi-tenant boundary** (denormalized for fast filter) |
| `salience` | `float` | 0..1, default 0.5 | how strongly the concept relates to this note |
| `createdAt` | `datetime` | default `now()` | |

**Indexes:** `(userId, conceptId)`, `(noteId, conceptId)` unique

### 2.6 `Embedding` — vector embedding of a note (1:1 with Note)

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `noteId` | `string` (cuid) | FK → `Note.id` ON DELETE CASCADE, UNIQUE, NOT NULL | 1:1 with Note |
| `userId` | `string` (cuid) | NOT NULL | **multi-tenant boundary** (denormalized for fast filter) |
| `model` | `string` | NOT NULL | e.g. `'text-embedding-3-large'` |
| `vector` | `vector(3072)` | NOT NULL | pgvector column |
| `createdAt` | `datetime` | default `now()` | |

**Indexes:** `ivfflat` on `vector` with `lists=100`, `probes=10` (tune after first 10k notes); `(userId)` for filter before vector search

### 2.7 `RecallSession` — daily resurface snapshot

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | `string` (cuid) | PK | |
| `userId` | `string` (cuid) | FK → `User.id`, NOT NULL | **multi-tenant boundary** |
| `sessionDate` | `datetime` | NOT NULL | midnight UTC of the day |
| `noteIds` | `json` | NOT NULL | array of 5–10 Note ids |
| `openedCount` | `int` | default 0 | engagement metric |
| `dismissedCount` | `int` | default 0 | engagement metric |
| `createdAt` | `datetime` | default `now()` | |

**Indexes:** `(userId, sessionDate)` unique (idempotent cron)

### 2.8 Better Auth tables (managed by Better Auth)

`Session`, `Account`, `Verification` — schemas generated by Better Auth. Don't modify directly. See [Better Auth Prisma adapter docs](https://www.better-auth.com/docs/adapters/prisma).

### 2.9 Post-MVP tables (not in MVP scope)

- `Workspace`, `Member` — for Team tier shared graphs
- `AuditLog` — for compliance
- `WebhookEvent` — for Polar.sh idempotency

## 3. Multi-Tenancy Rules

1. **Every tenant-bound table has `userId`.** No exceptions.
2. **Every Prisma query filters by `userId`.** ESLint rule `@mantra/require-user-filter` (post-MVP) enforces this.
3. **Vector search pre-filters by `userId`:**
   ```sql
   SELECT note_id FROM embeddings
   WHERE user_id = $1
   ORDER BY vector <=> $2
   LIMIT 20;
   ```
   Without the `user_id` filter, vector search would surface other users' notes — critical security bug.
4. **Denormalized `userId` on `Embedding` and `NoteConcept`** — avoids joins during vector search and graph expansion.

## 4. Vector Index Tuning

- `ivfflat` with `lists = sqrt(rows)` — start at 100, retune at 10k, 100k, 1M rows.
- `probes = 10` for recall-heavy workloads (MindGraph is recall-heavy).
- Rebuild index after large bulk imports: `CREATE INDEX … ON embeddings USING ivfflat (vector vector_cosine_ops) WITH (lists = 100);`

## 5. Data Retention

- `Note`: kept indefinitely unless user deletes.
- `Embedding`: deleted when note is deleted (CASCADE).
- `RecallSession`: kept for 90 days, then aggregated into a daily engagement summary and the session rows are purged.
- `Session` (Better Auth): expires after 7 days; Better Auth cleans up.

## 6. Backup Strategy (Render)

- **Managed Postgres automated backups**: daily snapshots, 7-day retention.
- **pgvector**: included in the snapshot.
- **Point-in-time recovery**: 7-day window (Render Pro plan).
- **Restore test**: monthly job restores the latest snapshot to a staging DB and runs the smoke suite.

---
*Generated by Mantra Forge. Prisma schema at `prisma/schema.prisma` is the physical source of truth.*
