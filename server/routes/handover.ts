import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";
import { verifyHandoverContext } from "../lib/handoverVerifier.js";

export const handoverRouter = new Hono<{ Variables: { user: { id: string } } }>();

async function resolveUserWorkspaceIds(userId: string): Promise<string[]> {
  const memberships = await prisma.member.findMany({ where: { userId } });
  return memberships.map((m) => m.workspaceId);
}

// GET /api/handover/sessions
handoverRouter.get("/api/handover/sessions", authMiddleware, async (c) => {
  const user = c.get("user");
  const workspaceIds = await resolveUserWorkspaceIds(user.id);
  if (workspaceIds.length === 0) {
    return c.json({ sessions: [] });
  }

  const requested = c.req.query("workspaceId") || "";
  const targetIds =
    requested && workspaceIds.includes(requested) ? [requested] : workspaceIds;

  const sessions = await prisma.handoverSession.findMany({
    where: { workspaceId: { in: targetIds } },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return c.json({ sessions });
});

// POST /api/handover/sessions
handoverRouter.post("/api/handover/sessions", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    const {
      workspaceId,
      projectName,
      role,
      leaverAnswers,
      receiverNotes,
      codeSnapshot,
      docSnapshot,
      packLocalId,
    } = body;

    if (!projectName || !role) {
      return c.json({ error: "projectName and role are required" }, 400);
    }

    const workspaceIds = await resolveUserWorkspaceIds(user.id);
    const ws =
      workspaceId && workspaceIds.includes(workspaceId)
        ? workspaceId
        : workspaceIds[0];

    if (!ws) {
      return c.json({ error: "No workspace for user" }, 400);
    }

    const session = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.handoverSession.create({
          data: {
            workspaceId: ws,
            createdByUserId: user.id,
            projectName: String(projectName),
            role: String(role),
            leaverAnswers:
              typeof leaverAnswers === "string"
                ? leaverAnswers
                : JSON.stringify(leaverAnswers || {}),
            receiverNotes: receiverNotes ? String(receiverNotes) : null,
            codeSnapshot: codeSnapshot
              ? typeof codeSnapshot === "string"
                ? codeSnapshot
                : JSON.stringify(codeSnapshot)
              : null,
            docSnapshot: docSnapshot ? String(docSnapshot) : null,
            packLocalId: packLocalId ? String(packLocalId) : null,
            status: "drafting",
          },
        })
      )
    );

    return c.json({ success: true, session });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create handover session";
    console.error("[Handover] create failed:", message);
    return c.json({ error: "Failed to create handover session" }, 500);
  }
});

// PATCH /api/handover/sessions/:id
handoverRouter.patch("/api/handover/sessions/:id", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const id = c.req.param("id");
    const body = await c.req.json();
    const workspaceIds = await resolveUserWorkspaceIds(user.id);

    const existing = await prisma.handoverSession.findFirst({
      where: { id, workspaceId: { in: workspaceIds } },
    });
    if (!existing) {
      return c.json({ error: "Handover session not found" }, 404);
    }

    const data: Record<string, unknown> = {};
    if (body.leaverAnswers !== undefined) {
      data.leaverAnswers =
        typeof body.leaverAnswers === "string"
          ? body.leaverAnswers
          : JSON.stringify(body.leaverAnswers);
    }
    if (body.receiverNotes !== undefined) data.receiverNotes = String(body.receiverNotes);
    if (body.codeSnapshot !== undefined) {
      data.codeSnapshot =
        typeof body.codeSnapshot === "string"
          ? body.codeSnapshot
          : JSON.stringify(body.codeSnapshot);
    }
    if (body.docSnapshot !== undefined) data.docSnapshot = String(body.docSnapshot);
    if (body.status !== undefined) data.status = String(body.status);
    if (body.verifyReport !== undefined) {
      data.verifyReport =
        typeof body.verifyReport === "string"
          ? body.verifyReport
          : JSON.stringify(body.verifyReport);
    }

    const session = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.handoverSession.update({ where: { id }, data })
      )
    );

    return c.json({ success: true, session });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update handover session";
    console.error("[Handover] update failed:", message);
    return c.json({ error: "Failed to update handover session" }, 500);
  }
});

// POST /api/handover/sessions/:id/verify
handoverRouter.post("/api/handover/sessions/:id/verify", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => ({}));
    const workspaceIds = await resolveUserWorkspaceIds(user.id);

    const existing = await prisma.handoverSession.findFirst({
      where: { id, workspaceId: { in: workspaceIds } },
    });
    if (!existing) {
      return c.json({ error: "Handover session not found" }, 404);
    }

    const handoverDoc =
      body.handoverDoc ||
      existing.docSnapshot ||
      "";
    const codeSnapshot = body.codeSnapshot
      ? typeof body.codeSnapshot === "string"
        ? JSON.parse(body.codeSnapshot)
        : body.codeSnapshot
      : existing.codeSnapshot
        ? JSON.parse(existing.codeSnapshot)
        : {};
    const packFiles = body.packFiles || {};

    const report = verifyHandoverContext({ handoverDoc, codeSnapshot, packFiles });

    const session = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.handoverSession.update({
          where: { id },
          data: {
            verifyReport: JSON.stringify(report),
            status: report.score >= 70 ? "verified" : "ready",
          },
        })
      )
    );

    return c.json({ success: true, report, session });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Verification failed";
    console.error("[Handover] verify failed:", message);
    return c.json({ error: "Verification failed" }, 500);
  }
});
