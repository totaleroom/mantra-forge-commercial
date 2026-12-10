import { Hono } from 'hono';
import { and, asc, count, desc, eq } from 'drizzle-orm';
import { changelogEntry, db, docPage } from '../db/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { isSuperAdminUser } from '../lib/superadmin.js';
import { resolveUserTier } from '../lib/tierResolver.js';
import { SEED_CHANGELOG, SEED_DOC_PAGES } from '../data/documentationSeed.js';
import { logSystemEventSync } from '../lib/systemLogger.js';
import { enqueueWrite } from '../lib/concurrency/writeQueue.js';

export const docsRouter = new Hono<{ Variables: { user: any } }>();

const DOCS_SEED_VERSION = '1.4.0';
let docsSeedSyncedVersion: string | null = null;
let docsSeedPromise: Promise<void> | null = null;

function canReadAudience(userTier: string, audience: string) {
  if (audience === 'all') return true;
  if (audience === 'team') return userTier === 'team' || userTier === 'admin';
  if (audience === 'admin') return userTier === 'admin';
  return true;
}

async function runDocsSeed(): Promise<void> {
  if (docsSeedSyncedVersion === DOCS_SEED_VERSION) return;

  for (const page of SEED_DOC_PAGES) {
    await enqueueWrite(async () =>
      db.transaction((tx) => {
        tx.insert(docPage)
          .values({
            slug: page.slug,
            title: page.title,
            category: page.category,
            audience: page.audience,
            content: page.content,
            sortOrder: page.sortOrder,
            published: true,
          })
          .onConflictDoUpdate({
            target: docPage.slug,
            set: {
              title: page.title,
              category: page.category,
              audience: page.audience,
              content: page.content,
              sortOrder: page.sortOrder,
              published: true,
            },
          })
          .run();
      })
    );
  }

  for (const entry of SEED_CHANGELOG) {
    await enqueueWrite(async () =>
      db.transaction((tx) => {
        const existing = tx
          .select({ id: changelogEntry.id })
          .from(changelogEntry)
          .where(eq(changelogEntry.version, entry.version))
          .get();
        if (!existing) {
          tx.insert(changelogEntry)
            .values({
              version: entry.version,
              title: entry.title,
              body: entry.body,
              category: entry.category,
              publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : new Date(),
            })
            .run();
        }
      })
    );
  }

  docsSeedSyncedVersion = DOCS_SEED_VERSION;
  console.log('[Docs] Platform documentation seed synced');
}

async function ensureDocsSeeded(): Promise<void> {
  if (docsSeedSyncedVersion === DOCS_SEED_VERSION) return;
  if (!docsSeedPromise) {
    docsSeedPromise = runDocsSeed().finally(() => {
      docsSeedPromise = null;
    });
  }
  await docsSeedPromise;
}

export function warmDocsSeed(): void {
  void ensureDocsSeeded().catch((err) => {
    console.error('[Docs] Boot seed failed:', err instanceof Error ? err.message : err);
  });
}

function docsError(c: any, err: unknown, context: string) {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  console.error(`[Docs] ${context}:`, message);
  let userId: string | null = null;
  try {
    userId = c.get('user')?.id ?? null;
  } catch {}
  logSystemEventSync({
    level: 'error',
    source: 'docs',
    message: `${context}: ${message}`,
    stack: stack || null,
    path: c.req.path,
    userId,
  });
  if (message.includes('doc_page') || message.includes('no such table')) {
    return c.json(
      {
        error: 'Documentation database not ready. Run: bun run db:push',
        detail: message,
      },
      503
    );
  }
  return c.json({ error: message || 'Internal server error' }, 500);
}

docsRouter.get('/api/docs/pages', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    await ensureDocsSeeded();

    const category = c.req.query('category');
    const userTier = resolveUserTier(user);

    const conditions = [eq(docPage.published, true)];
    if (category) conditions.push(eq(docPage.category, category));

    const pages = db
      .select({
        id: docPage.id,
        slug: docPage.slug,
        title: docPage.title,
        category: docPage.category,
        audience: docPage.audience,
        sortOrder: docPage.sortOrder,
        updatedAt: docPage.updatedAt,
      })
      .from(docPage)
      .where(and(...conditions))
      .orderBy(asc(docPage.category), asc(docPage.sortOrder), asc(docPage.title))
      .all();

    const filtered = pages.filter((p) => canReadAudience(userTier, p.audience));
    return c.json({ pages: filtered, userTier });
  } catch (err) {
    return docsError(c, err, 'GET /api/docs/pages');
  }
});

docsRouter.get('/api/docs/pages/:slug', authMiddleware, async (c) => {
  try {
    const user = c.get('user');
    const slug = c.req.param('slug');
    await ensureDocsSeeded();

    const page = db.select().from(docPage).where(eq(docPage.slug, slug)).get();
    if (!page || !page.published) {
      return c.json({ error: 'Not found' }, 404);
    }

    const userTier = resolveUserTier(user);
    if (!canReadAudience(userTier, page.audience)) {
      return c.json({ error: 'Forbidden — upgrade to Team tier' }, 403);
    }

    return c.json({ page });
  } catch (err) {
    return docsError(c, err, 'GET /api/docs/pages/:slug');
  }
});

docsRouter.post('/api/docs/pages', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json<Record<string, any>>();
  const slug = String(body.slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!slug || !body.title || !body.content) {
    return c.json({ error: 'slug, title, and content are required' }, 400);
  }

  const page = db.transaction((tx) =>
    tx
      .insert(docPage)
      .values({
        slug,
        title: body.title,
        category: body.category || 'wiki',
        audience: body.audience || 'all',
        content: body.content,
        sortOrder: body.sortOrder ?? 100,
        published: body.published !== false,
        createdBy: user.id,
      })
      .returning()
      .get()
  );

  return c.json({ page });
});

docsRouter.patch('/api/docs/pages/:slug', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const slug = c.req.param('slug');
  const body = await c.req.json<Record<string, any>>();

  const existing = db.select().from(docPage).where(eq(docPage.slug, slug)).get();
  if (!existing) {
    return c.json({ error: 'Not found' }, 404);
  }

  const page = db
    .update(docPage)
    .set({
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.audience !== undefined ? { audience: body.audience } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.published !== undefined ? { published: body.published } : {}),
    })
    .where(eq(docPage.slug, slug))
    .returning()
    .get();

  return c.json({ page });
});

docsRouter.delete('/api/docs/pages/:slug', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const slug = c.req.param('slug');
  try {
    db.delete(docPage).where(eq(docPage.slug, slug)).run();
  } catch {}
  return c.json({ success: true });
});

docsRouter.get('/api/docs/changelog', authMiddleware, async (c) => {
  try {
    await ensureDocsSeeded();

    const entries = db
      .select()
      .from(changelogEntry)
      .orderBy(desc(changelogEntry.publishedAt))
      .all();

    return c.json({ entries });
  } catch (err) {
    return docsError(c, err, 'GET /api/docs/changelog');
  }
});

docsRouter.post('/api/docs/changelog', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json<Record<string, any>>();
  if (!body.version || !body.title || !body.body) {
    return c.json({ error: 'version, title, and body are required' }, 400);
  }

  const entry = db
    .insert(changelogEntry)
    .values({
      version: body.version,
      title: body.title,
      body: body.body,
      category: body.category || 'release',
      publishedAt: body.publishedAt ? new Date(body.publishedAt) : new Date(),
    })
    .returning()
    .get();

  return c.json({ entry });
});

docsRouter.patch('/api/docs/changelog/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const id = c.req.param('id');
  const body = await c.req.json<Record<string, any>>();

  const entry = db
    .update(changelogEntry)
    .set({
      ...(body.version !== undefined ? { version: body.version } : {}),
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.body !== undefined ? { body: body.body } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.publishedAt !== undefined ? { publishedAt: new Date(body.publishedAt) } : {}),
    })
    .where(eq(changelogEntry.id, id))
    .returning()
    .get();

  return c.json({ entry });
});

docsRouter.post('/api/docs/reseed', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
  const row = db.select({ cnt: count() }).from(docPage).get();
  const docCount = row?.cnt ?? 0;

  if (docCount > 0 && !body.force) {
    return c.json({ error: 'Docs already seeded. Pass force:true to replace.' }, 400);
  }

  if (body.force) {
    db.transaction((tx) => {
      tx.delete(changelogEntry).run();
      tx.delete(docPage).run();
    });
    docsSeedSyncedVersion = null;
  }

  await ensureDocsSeeded();
  return c.json({ success: true });
});
