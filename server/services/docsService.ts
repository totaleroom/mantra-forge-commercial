import { and, asc, desc, eq } from 'drizzle-orm';
import { SEED_CHANGELOG, SEED_DOC_PAGES } from '../data/documentationSeed.js';
import { changelogEntry, db, docPage } from '../db/index.js';
import { enqueueWrite } from '../lib/concurrency/writeQueue.js';
import { resolveUserTier } from '../lib/tierResolver.js';

export class DocsServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 404) {
    super(message);
    this.name = 'DocsServiceError';
    this.status = status;
  }
}

const DOCS_SEED_VERSION = '3.0.0';
let docsSeedSyncedVersion: string | null = null;
let docsSeedPromise: Promise<void> | null = null;

export function canReadDocAudience(userTier: string, audience: string): boolean {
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
}

export async function ensureDocsSeeded(): Promise<void> {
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

export async function listDocPages(
  options: {
    user?: unknown;
    category?: string;
    search?: string;
  } = {}
) {
  await ensureDocsSeeded();
  const userTier = options.user ? resolveUserTier(options.user as any) : 'free';

  const conditions = [eq(docPage.published, true)];
  if (options.category && options.category !== 'all') {
    conditions.push(eq(docPage.category, options.category));
  }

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

  const searchLow = options.search?.trim().toLowerCase() || '';
  const filtered = pages.filter((p) => {
    if (!canReadDocAudience(userTier, p.audience)) return false;
    if (searchLow) {
      return (
        p.title.toLowerCase().includes(searchLow) ||
        p.slug.toLowerCase().includes(searchLow) ||
        p.category.toLowerCase().includes(searchLow)
      );
    }
    return true;
  });

  return { pages: filtered, userTier };
}

export async function getDocPageBySlug(options: { user?: unknown; slug: string }) {
  await ensureDocsSeeded();
  const page = db.select().from(docPage).where(eq(docPage.slug, options.slug)).get();
  if (!page || !page.published) {
    throw new DocsServiceError('Not found', 404);
  }
  const userTier = options.user ? resolveUserTier(options.user as any) : 'free';
  if (!canReadDocAudience(userTier, page.audience)) {
    throw new DocsServiceError('Forbidden — upgrade to Team tier', 403);
  }
  return page;
}

export async function listChangelogEntries() {
  await ensureDocsSeeded();
  return db.select().from(changelogEntry).orderBy(desc(changelogEntry.publishedAt)).all();
}
