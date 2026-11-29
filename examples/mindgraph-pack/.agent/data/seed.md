---
type: DB_DATA_SEED
project: MindGraph
skill: Waza
---

# MindGraph — Database Seeding Manual

> Waza-style skill execution steps for applying seed records to a fresh MindGraph database. The seed script is `prisma/seed.ts`; run it via `npm run db:seed`.

## Skill: Seed MindGraph dev database

### Outcome Contract
After executing this skill, the local `mindgraph_dev` database contains:
- 2 users (1 free tier, 1 admin)
- 20 notes per user with varied sources and timestamps
- ~30 concepts and ~60 concept links per user
- Embeddings for all notes (real OpenAI embeddings if `OPENAI_API_KEY` is set; deterministic random vectors otherwise)
- 3 recall sessions per user (last 3 days)

### Use When
- Fresh clone — initial database setup after `prisma db push`
- Integration test setup — `prisma migrate reset && npm run db:seed`
- Demo / staging — populate a Render preview env with realistic data

### Done When
- `npm run db:seed` exits 0
- `SELECT count(*) FROM notes` returns 40
- `SELECT count(*) FROM embeddings` returns 40
- `SELECT count(*) FROM recall_sessions` returns 6

## Execution Steps

1. **Reset the database** (dev only — never on production):
   ```bash
   npx prisma migrate reset --force --skip-generate
   ```
   This drops all data and re-applies migrations.

2. **Enable pgvector extension** (idempotent):
   ```bash
   npx prisma db execute --stdin <<< "CREATE EXTENSION IF NOT EXISTS vector;"
   npx prisma db execute --stdin <<< "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
   ```

3. **Run the seed**:
   ```bash
   npm run db:seed
   ```
   The script (`prisma/seed.ts`):
   - Upserts 2 users via `prisma.user.upsert` (idempotent on email)
   - Generates 20 notes per user with bodies drawn from a fixture set (see `prisma/seed-data.ts`)
   - For each note, calls `embedNote()` — real OpenAI call if `OPENAI_API_KEY` set, else `randomVector(3072)` deterministic from note.id hash
   - Extracts concepts via `extractConcepts()` — real OpenAI if key set, else fixture concepts
   - Inserts `NoteConcept`, `ConceptLink` rows with computed weights
   - Generates 3 `RecallSession` rows per user (last 3 days)

4. **Verify the seed**:
   ```bash
   npx prisma studio
   ```
   Open `http://localhost:5555` and confirm tables are populated.

## Seed Script Skeleton

```ts
// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import { embedNote } from '../server/lib/embeddings.js';
import { extractConcepts } from '../server/lib/concepts.js';
import { fixtureUsers, fixtureNotes } from './seed-data.js';

const prisma = new PrismaClient();

async function main() {
  for (const u of fixtureUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, emailVerified: true },
    });

    for (const n of fixtureNotes) {
      const note = await prisma.note.create({
        data: { ...n, userId: user.id, status: 'READY' },
      });

      const embedding = await embedNote(note.body); // real or random
      await prisma.embedding.create({
        data: { noteId: note.id, userId: user.id, model: 'text-embedding-3-large', vector: embedding },
      });

      const concepts = await extractConcepts(note.body); // real or fixture
      for (const c of concepts) {
        const concept = await prisma.concept.upsert({
          where: { userId_slug: { userId: user.id, slug: slugify(c.label) } },
          update: {},
          create: { userId: user.id, label: c.label, slug: slugify(c.label) },
        });
        await prisma.noteConcept.create({
          data: { noteId: note.id, conceptId: concept.id, userId: user.id, salience: c.salience },
        });
      }
    }

    // Generate 3 recall sessions
    for (let d = 0; d < 3; d++) {
      const sessionDate = new Date();
      sessionDate.setHours(0, 0, 0, 0);
      sessionDate.setDate(sessionDate.getDate() - d);
      const noteIds = await prisma.note.findMany({ where: { userId: user.id }, take: 7, orderBy: { capturedAt: 'desc' } });
      await prisma.recallSession.upsert({
        where: { userId_sessionDate: { userId: user.id, sessionDate } },
        update: {},
        create: { userId: user.id, sessionDate, noteIds: JSON.stringify(noteIds.map(n => n.id)) },
      });
    }
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
```

## Fixture Data (`prisma/seed-data.ts`)

20 notes per user, varied sources and timestamps. Examples:

- "That idea about a calm focus mode for the capture screen" — text, 2 days ago
- "Voice memo: I keep losing threads when I have too many tabs open" — voice, 5 days ago
- "Sketch of the graph viz layout — force-directed, max 200 nodes" — image, 1 week ago
- "Conversation with Sam about ADHD-friendly reminders — gentle, no streaks" — text, 10 days ago
- "Dreamt about a library where books resurface themselves" — text, 2 weeks ago
- (15 more — see `prisma/seed-data.ts`)

## Costs

- With `OPENAI_API_KEY` set: ~$0.10 for 40 embeddings + 40 concept extractions.
- Without: deterministic random vectors; tests still pass (vector search returns arbitrary but consistent results).

## Idempotency

The seed is idempotent on user email and concept slug. Running it twice produces the same row counts (upserts). Notes are not upserted — running twice creates duplicate notes. **For clean re-seed, run `prisma migrate reset` first.**

## CI Integration

GitHub Actions runs the seed against a disposable Postgres service container before the test suite:
```yaml
- run: npm run db:seed
  env:
    DATABASE_URL: postgresql://postgres:postgres@localhost:5432/mindgraph_test
    OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }} # optional; tests use mock if absent
```

---
*Generated by Mantra Forge. Waza skill format — see `.agent/skills/session-orchestration.skill.md` for the framework.*
