import { prisma } from '../server/auth.js';
import { SEED_DOC_PAGES, SEED_CHANGELOG } from '../server/data/documentationSeed.js';

const DOCS_TX_OPTS = { maxWait: 15_000, timeout: 60_000 } as const;

async function syncDocsSeed() {
  for (const page of SEED_DOC_PAGES) {
    await prisma.$transaction(async (tx) => {
      await tx.docPage.upsert({
        where: { slug: page.slug },
        create: {
          slug: page.slug,
          title: page.title,
          category: page.category,
          audience: page.audience,
          content: page.content,
          sortOrder: page.sortOrder,
          published: true,
        },
        update: {
          title: page.title,
          category: page.category,
          audience: page.audience,
          content: page.content,
          sortOrder: page.sortOrder,
          published: true,
        },
      });
    }, DOCS_TX_OPTS);
  }

  for (const entry of SEED_CHANGELOG) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.changelogEntry.findFirst({ where: { version: entry.version } });
      if (!existing) {
        await tx.changelogEntry.create({
          data: {
            version: entry.version,
            title: entry.title,
            body: entry.body,
            category: entry.category,
            publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : new Date(),
          },
        });
      }
    }, DOCS_TX_OPTS);
  }

  const wiki = await prisma.docPage.findMany({
    where: { category: 'wiki' },
    select: { slug: true, title: true },
    orderBy: { sortOrder: 'asc' },
  });
  console.log(`[Docs] Synced ${SEED_DOC_PAGES.length} pages. Wiki articles: ${wiki.length}`);
  wiki.forEach((p) => console.log(`  - ${p.slug}`));
}

syncDocsSeed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
