import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";

export const telemetryRouter = new Hono<{ Variables: { user: any } }>();

async function resolvePrimaryWorkspaceId(userId: string): Promise<string | null> {
  const membership = await prisma.member.findFirst({
    where: { userId },
    select: { workspaceId: true },
    orderBy: { joinedAt: "asc" },
  });
  return membership?.workspaceId ?? null;
}

// POST /api/telemetry/report
telemetryRouter.post("/api/telemetry/report", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    const { projectName, error } = body;

    if (!projectName || !error) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const { type, message, details } = error;
    const workspaceId = await resolvePrimaryWorkspaceId(user.id);
    if (!workspaceId) {
      return c.json({ error: "No workspace for user" }, 400);
    }

    await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.learningFeedback.create({
          data: {
            projectName,
            fileKey: type,
            rating: null,
            userEdits: null,
            validationErrors: JSON.stringify({ message, details }),
            success: false,
            workspaceId,
            userId: user.id,
          },
        })
      )
    );

    console.log(`[Telemetry] Recorded issues for project '${projectName}' (user: ${user.id}, workspace: ${workspaceId}): ${message}`);
    return c.json({ success: true });
  } catch (err: any) {
    console.error("[Telemetry] report failed:", err.message);
    return c.json({ error: "Failed to record telemetry" }, 500);
  }
});

// POST /api/telemetry/feedback
telemetryRouter.post("/api/telemetry/feedback", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    const {
      projectName,
      fileKey,
      rating,
      userEdits,
      validationErrors,
      success,
      comment,
      source,
    } = body;

    if (!projectName || !fileKey) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const workspaceId = await resolvePrimaryWorkspaceId(user.id);
    if (!workspaceId) {
      return c.json({ error: "No workspace for user" }, 400);
    }

    const feedback = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.learningFeedback.create({
          data: {
            projectName,
            fileKey,
            rating: typeof rating === "number" ? rating : null,
            userEdits: userEdits || null,
            validationErrors: validationErrors
              ? (typeof validationErrors === "string" ? validationErrors : JSON.stringify(validationErrors))
              : null,
            success: success !== undefined ? success : true,
            workspaceId,
            userId: user.id,
            comment: comment ? String(comment) : null,
            source: source ? String(source) : null,
          },
        })
      )
    );

    console.log(
      `[Learning] Recorded feedback for '${fileKey}' in '${projectName}'` +
        ` (user: ${user.id}, workspace: ${workspaceId}, source: ${source || "unknown"})`
    );
    return c.json({ success: true, id: feedback.id });
  } catch (err: any) {
    console.error("[Telemetry] feedback failed:", err.message);
    return c.json({ error: "Failed to record feedback" }, 500);
  }
});
