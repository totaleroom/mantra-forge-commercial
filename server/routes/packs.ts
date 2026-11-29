import { Hono } from "hono";
import { prisma, auth } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { resolveBillingTier } from "../lib/tierResolver.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { loadRuntimeTierFeatures } from "../lib/tierConfig.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";

export const packsRouter = new Hono<{ Variables: { user: any } }>();

// In-process throttle for expired-pack cleanup so the hot GET path does not
// fire a write on every request and does not touch other tenants' packs.
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanupAt = 0;

async function runExpiredPackCleanup(workspaceIds: string[]): Promise<void> {
  if (workspaceIds.length === 0) return;
  const now = new Date();
  try {
    await prisma.contextPack.deleteMany({
      where: {
        workspaceId: { in: workspaceIds },
        expiresAt: { lt: now },
      },
    });
  } catch (err: any) {
    console.error("[Cleanup] Expired packs error:", err.message);
  }
}

async function resolveUserWorkspaceIds(userId: string): Promise<string[]> {
  const memberships = await prisma.member.findMany({ where: { userId } });
  return memberships.map((m) => m.workspaceId);
}

// Get context packs history for user's workspace(s) — metadata only (no file
// content). Files are lazy-loaded via GET /api/packs/:id.
// If unauthenticated, gracefully fall back to the public/admin workspace showcase.
packsRouter.get("/api/packs", async (c) => {
  let user: any = null;
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    if (session?.user) {
      user = session.user;
    }
  } catch (e) {}

  let workspaceIds: string[] = [];
  if (user && user.id) {
    workspaceIds = await resolveUserWorkspaceIds(user.id);
  }
  
  // If guest or no membership found, fallback to default admin showcase workspace
  if (workspaceIds.length === 0) {
    const adminUser = await prisma.user.findUnique({
      where: { email: "admin@mantra.com" },
    });
    if (adminUser) {
      const adminMemberships = await prisma.member.findMany({
        where: { userId: adminUser.id },
      });
      workspaceIds = adminMemberships.map((m) => m.workspaceId);
    }
  }

  if (workspaceIds.length === 0) {
    return c.json({ packs: [] });
  }

  // Throttled, workspace-scoped cleanup (at most once per interval per process).
  if (Date.now() - lastCleanupAt > CLEANUP_INTERVAL_MS) {
    lastCleanupAt = Date.now();
    runExpiredPackCleanup(workspaceIds).catch(() => {});
  }

  // Optional workspace filter (must belong to the caller).
  const requestedWorkspace = c.req.query("workspaceId") || "";
  const targetWorkspaceIds =
    requestedWorkspace && workspaceIds.includes(requestedWorkspace)
      ? [requestedWorkspace]
      : workspaceIds;

  const packs = await prisma.contextPack.findMany({
    where: { workspaceId: { in: targetWorkspaceIds } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      workspaceId: true,
      projectName: true,
      oneLiner: true,
      mode: true,
      idea: true,
      preferences: true,
      createdAt: true,
      updatedAt: true,
      expiresAt: true,
    },
  });

  return c.json({ packs });
});

// Get a single context pack with all branch files.
packsRouter.get("/api/packs/:id", async (c) => {
  const id = c.req.param("id");
  let user: any = null;
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    if (session?.user) {
      user = session.user;
    }
  } catch (e) {}

  let workspaceIds: string[] = [];
  if (user && user.id) {
    workspaceIds = await resolveUserWorkspaceIds(user.id);
  }
  // Fallback to admin workspace for guest reviews
  const adminUser = await prisma.user.findUnique({
    where: { email: "admin@mantra.com" },
  });
  if (adminUser) {
    const adminMemberships = await prisma.member.findMany({
      where: { userId: adminUser.id },
    });
    const adminWorkspaceIds = adminMemberships.map((m) => m.workspaceId);
    workspaceIds = Array.from(new Set([...workspaceIds, ...adminWorkspaceIds]));
  }

  const pack = await prisma.contextPack.findUnique({
    where: { id },
    include: { files: true },
  });

  if (!pack || !workspaceIds.includes(pack.workspaceId)) {
    return c.json({ error: "Forbidden or Not Found" }, 403);
  }

  return c.json({ pack });
});

// Save a new context pack to history
packsRouter.post("/api/packs", authMiddleware, async (c) => {
  const user = c.get("user");
  const body = await c.req.json();

  // Server-side tier gate: pack history persistence requires Pro/Team (or admin).
  if (!isSuperAdminUser(user)) {
    const tier = resolveBillingTier(user);
    const features = loadRuntimeTierFeatures();
    const tierFeatures = (features as Record<string, any>)[tier];
    if (!tierFeatures || tierFeatures.packHistory === false) {
      return c.json(
        { error: "Pack history persistence requires a Pro or Team subscription." },
        403
      );
    }
  }

  // Resolve target workspace: explicit body.workspaceId (must belong to caller),
  // else the caller's owner workspace, else first membership, else create one.
  const memberships = await prisma.member.findMany({ where: { userId: user.id } });
  const ownedWorkspaceIds = memberships
    .filter((m) => m.role === "owner")
    .map((m) => m.workspaceId);

  let workspaceId: string | undefined;
  if (body.workspaceId && memberships.some((m) => m.workspaceId === body.workspaceId)) {
    workspaceId = body.workspaceId;
  } else if (ownedWorkspaceIds.length > 0) {
    workspaceId = ownedWorkspaceIds[0];
  } else if (memberships.length > 0) {
    workspaceId = memberships[0].workspaceId;
  }

  // Create default workspace if none exists (transactional workspace+member),
  // serialized through the WriteQueue so concurrent first-save users don't all
  // hit the SQLite single-writer at once.
  if (!workspaceId) {
    const ws = await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
        const created = await tx.workspace.create({
          data: {
            name: `${user.name || "My"}'s Workspace`,
            ownerId: user.id,
          },
        });
        await tx.member.create({
          data: {
            userId: user.id,
            workspaceId: created.id,
            role: "owner",
          },
        });
        return created;
      })
    );
    workspaceId = ws.id;
  }

  const projectName = body.projectName || "Unnamed Project";
  const branchName = body.branch || "main";

  const existing = await prisma.contextPack.findFirst({
    where: { workspaceId, projectName },
  });

  const expiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // 3 days
  const filesInput = Object.entries(body.files || {}).map(([key, content]: [string, any]) => ({
    branch: branchName,
    key,
    filename: key.endsWith(".md") || key.startsWith(".") ? key : `${key}.ts`,
    content: typeof content === "string" ? content : JSON.stringify(content),
  }));

  let pack;
  if (existing) {
    console.log(`[Versioning] Project '${projectName}' found. Updating under branch '${branchName}'`);
    pack = await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
        await tx.generatedFile.deleteMany({
          where: { packId: existing.id, branch: branchName },
        });
        return await tx.contextPack.update({
          where: { id: existing.id },
          data: {
            oneLiner: body.oneLiner || existing.oneLiner,
            mode: body.mode || existing.mode,
            idea: body.idea || existing.idea,
            preferences: body.preferences || existing.preferences,
            expiresAt,
            files: { create: filesInput },
          },
          include: { files: true },
        });
      })
    );
  } else {
    console.log(`[Versioning] Creating new project '${projectName}' under branch '${branchName}'`);
    pack = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.contextPack.create({
          data: {
            workspaceId,
            projectName,
            oneLiner: body.oneLiner || "",
            mode: body.mode || "app",
            idea: body.idea || "",
            preferences: body.preferences || "",
            expiresAt,
            files: { create: filesInput },
          },
          include: { files: true },
        })
      )
    );
  }

  return c.json({ pack });
});

// Delete a context pack from history
packsRouter.delete("/api/packs/:id", authMiddleware, async (c) => {
  const id = c.req.param("id");
  const user = c.get("user");

  const workspaceIds = await resolveUserWorkspaceIds(user.id);

  const pack = await prisma.contextPack.findUnique({
    where: { id },
  });

  if (!pack || !workspaceIds.includes(pack.workspaceId)) {
    return c.json({ error: "Forbidden or Not Found" }, 403);
  }

  await enqueueWrite(() =>
    prisma.$transaction(async (tx) => tx.contextPack.delete({ where: { id } }))
  );

  return c.json({ success: true });
});
