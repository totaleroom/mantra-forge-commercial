import { asc, eq } from "drizzle-orm";
import { changelogEntry, db, docPage, sqlite } from "../server/db/index.js";
import { SEED_DOC_PAGES, SEED_CHANGELOG } from "../server/data/documentationSeed.js";

async function syncDocsSeed() {
  db.transaction((tx) => {
    const now = new Date();
    for (const page of SEED_DOC_PAGES) {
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
            updatedAt: now,
          },
        })
        .run();
    }

    for (const entry of SEED_CHANGELOG) {
      const existing = tx
        .select({ id: changelogEntry.id })
        .from(changelogEntry)
        .where(eq(changelogEntry.version, entry.version))
        .limit(1)
        .all();

      if (existing.length === 0) {
        tx.insert(changelogEntry)
          .values({
            version: entry.version,
            title: entry.title,
            body: entry.body,
            category: entry.category,
            publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : now,
          })
          .run();
      }
    }
  });

  const wiki = await db
    .select({ slug: docPage.slug, title: docPage.title })
    .from(docPage)
    .where(eq(docPage.category, "wiki"))
    .orderBy(asc(docPage.sortOrder));

  console.log(`[Docs] Synced ${SEED_DOC_PAGES.length} pages. Wiki articles: ${wiki.length}`);
  wiki.forEach((p) => console.log(`  - ${p.slug}`));
}

syncDocsSeed()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    sqlite.close();
  });
