import { Hono } from "hono";
import { prisma, auth } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { resolveUserTier } from "../lib/tierResolver.js";
import { SEED_DOC_PAGES, SEED_CHANGELOG } from "../data/documentationSeed.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";

export const docsRouter = new Hono<{ Variables: { user: any } }>();

async function resolveOptionalUser(c: any): Promise<any | null> {
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    return session?.user ?? null;
  } catch {
    return null;
  }
}

/** Bump when SEED_DOC_PAGES / SEED_CHANGELOG content changes — triggers one upsert sync per process. */
const DOCS_SEED_VERSION = "1.4.0";
let docsSeedSyncedVersion: string | null = null;
/** Single-flight guard — parallel /api/docs/* requests must not each run the full seed. */
let docsSeedPromise: Promise<void> | null = null;

const DOCS_TX_OPTS = { maxWait: 15_000, timeout: 60_000 } as const;

function canReadAudience(userTier: string, audience: string) {
  if (audience === "all") return true;
  if (audience === "team") return userTier === "team" || userTier === "admin";
  if (audience === "admin") return userTier === "admin";
  return true;
}

async function runDocsSeed(): Promise<void> {
  if (docsSeedSyncedVersion === DOCS_SEED_VERSION) return;

  // One upsert per transaction, serialized via WriteQueue — avoids SQLite lock storms
  // when multiple clients open wiki/docs at once after a server restart.
  for (const page of SEED_DOC_PAGES) {
    await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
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
      }, DOCS_TX_OPTS)
    );
  }

  for (const entry of SEED_CHANGELOG) {
    await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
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
      }, DOCS_TX_OPTS)
    );
  }

  docsSeedSyncedVersion = DOCS_SEED_VERSION;
  console.log("[Docs] Platform documentation seed synced");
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

/** Warm wiki seed at boot so first user request is not blocked by a cold sync. */
export function warmDocsSeed(): void {
  void ensureDocsSeeded().catch((err) => {
    console.error("[Docs] Boot seed failed:", err instanceof Error ? err.message : err);
  });
}

// GET /api/docs/pages — list published documentation pages (public for audience="all")
docsRouter.get("/api/docs/pages", async (c) => {
  const category = c.req.query("category");
  const user = await resolveOptionalUser(c);
  const userTier = user ? resolveUserTier(user) : "guest";

  try {
    await ensureDocsSeeded();

    const pages = await prisma.docPage.findMany({
      where: {
        published: true,
        ...(category ? { category } : {}),
      },
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        audience: true,
        sortOrder: true,
        updatedAt: true,
      },
    });

    const filtered = pages.filter((p) => canReadAudience(userTier, p.audience));
    return c.json({ pages: filtered, userTier });
  } catch (err) {
    console.warn("[Docs] Falling back to static seed for GET /api/docs/pages:", err instanceof Error ? err.message : err);
    const fallback = SEED_DOC_PAGES
      .filter((p) => (!category || p.category === category) && canReadAudience(userTier, p.audience))
      .map((p) => ({
        id: p.slug,
        slug: p.slug,
        title: p.title,
        category: p.category,
        audience: p.audience,
        sortOrder: p.sortOrder,
        updatedAt: new Date().toISOString(),
      }));
    return c.json({ pages: fallback, userTier, fallback: true });
  }
});

// GET /api/docs/pages/:slug — full article content (public for audience="all")
docsRouter.get("/api/docs/pages/:slug", async (c) => {
  const slug = c.req.param("slug");
  const user = await resolveOptionalUser(c);
  const userTier = user ? resolveUserTier(user) : "guest";

  try {
    await ensureDocsSeeded();

    const page = await prisma.docPage.findUnique({ where: { slug } });
    if (!page || !page.published) {
      return c.json({ error: "Not found" }, 404);
    }

    if (!canReadAudience(userTier, page.audience)) {
      return c.json({ error: "Forbidden — upgrade to Team tier" }, 403);
    }

    return c.json({ page });
  } catch (err) {
    console.warn(`[Docs] Falling back to static seed for GET /api/docs/pages/${slug}:`, err instanceof Error ? err.message : err);
    const seedPage = SEED_DOC_PAGES.find((p) => p.slug === slug);
    if (!seedPage) {
      return c.json({ error: "Not found" }, 404);
    }
    if (!canReadAudience(userTier, seedPage.audience)) {
      return c.json({ error: "Forbidden — upgrade to Team tier" }, 403);
    }
    return c.json({
      page: {
        id: seedPage.slug,
        ...seedPage,
        published: true,
        updatedAt: new Date().toISOString(),
      },
      fallback: true,
    });
  }
});

// POST /api/docs/pages — create wiki article (superadmin)
docsRouter.post("/api/docs/pages", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json();
  const slug = String(body.slug || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!slug || !body.title || !body.content) {
    return c.json({ error: "slug, title, and content are required" }, 400);
  }

  const page = await prisma.$transaction(async (tx) => {
    return await tx.docPage.create({
      data: {
        slug,
        title: body.title,
        category: body.category || "wiki",
        audience: body.audience || "all",
        content: body.content,
        sortOrder: body.sortOrder ?? 100,
        published: body.published !== false,
        createdBy: user.id,
      },
    });
  });

  return c.json({ page });
});

// PATCH /api/docs/pages/:slug — update article (superadmin)
docsRouter.patch("/api/docs/pages/:slug", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const slug = c.req.param("slug");
  const body = await c.req.json();

  const existing = await prisma.docPage.findUnique({ where: { slug } });
  if (!existing) {
    return c.json({ error: "Not found" }, 404);
  }

  const page = await prisma.docPage.update({
    where: { slug },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.content !== undefined ? { content: body.content } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.audience !== undefined ? { audience: body.audience } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
      ...(body.published !== undefined ? { published: body.published } : {}),
    },
  });

  return c.json({ page });
});

// DELETE /api/docs/pages/:slug — delete article (superadmin)
docsRouter.delete("/api/docs/pages/:slug", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const slug = c.req.param("slug");
  await prisma.docPage.delete({ where: { slug } }).catch(() => null);
  return c.json({ success: true });
});

// GET /api/docs/changelog — public release notes
docsRouter.get("/api/docs/changelog", async (c) => {
  try {
    await ensureDocsSeeded();

    const entries = await prisma.changelogEntry.findMany({
      orderBy: { publishedAt: "desc" },
    });

    return c.json({ entries });
  } catch (err) {
    console.warn("[Docs] Falling back to static seed for GET /api/docs/changelog:", err instanceof Error ? err.message : err);
    const entries = SEED_CHANGELOG.map((entry, idx) => ({
      id: `seed-${idx}`,
      ...entry,
      publishedAt: entry.publishedAt || new Date().toISOString(),
    }));
    return c.json({ entries, fallback: true });
  }
});

// POST /api/docs/changelog — new release note (superadmin)
docsRouter.post("/api/docs/changelog", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json();
  if (!body.version || !body.title || !body.body) {
    return c.json({ error: "version, title, and body are required" }, 400);
  }

  const entry = await prisma.changelogEntry.create({
    data: {
      version: body.version,
      title: body.title,
      body: body.body,
      category: body.category || "release",
      publishedAt: body.publishedAt ? new Date(body.publishedAt) : new Date(),
    },
  });

  return c.json({ entry });
});

// PATCH /api/docs/changelog/:id
docsRouter.patch("/api/docs/changelog/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const id = c.req.param("id");
  const body = await c.req.json();

  const entry = await prisma.changelogEntry.update({
    where: { id },
    data: {
      ...(body.version !== undefined ? { version: body.version } : {}),
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.body !== undefined ? { body: body.body } : {}),
      ...(body.category !== undefined ? { category: body.category } : {}),
      ...(body.publishedAt !== undefined ? { publishedAt: new Date(body.publishedAt) } : {}),
    },
  });

  return c.json({ entry });
});

// POST /api/docs/reseed — force re-seed (superadmin, only if empty or force=true)
docsRouter.post("/api/docs/reseed", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const body = await c.req.json().catch(() => ({}));
  const count = await prisma.docPage.count();

  if (count > 0 && !body.force) {
    return c.json({ error: "Docs already seeded. Pass force:true to replace." }, 400);
  }

  if (body.force) {
    await prisma.$transaction([
      prisma.changelogEntry.deleteMany(),
      prisma.docPage.deleteMany(),
    ]);
    docsSeedSyncedVersion = null;
  }

  await ensureDocsSeeded();
  return c.json({ success: true });
});
