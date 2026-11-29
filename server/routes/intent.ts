import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";

export const intentRouter = new Hono<{ Variables: { user: { id: string } } }>();

async function resolvePrimaryWorkspaceId(userId: string): Promise<string | null> {
  const membership = await prisma.member.findFirst({
    where: { userId },
    select: { workspaceId: true },
    orderBy: { joinedAt: "asc" },
  });
  return membership?.workspaceId ?? null;
}

// GET /api/intent/profile
intentRouter.get("/api/intent/profile", authMiddleware, async (c) => {
  const user = c.get("user");
  const profile = await prisma.userIntentProfile.findUnique({
    where: { userId: user.id },
  });
  return c.json({ profile });
});

// POST /api/intent/profile — explicit answers only; never infer server-side
intentRouter.post("/api/intent/profile", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    const { persona, answers, goals, completed } = body;

    if (!persona || answers === undefined || answers === null) {
      return c.json({ error: "persona and answers are required" }, 400);
    }

    const workspaceId = await resolvePrimaryWorkspaceId(user.id);
    const answersStr =
      typeof answers === "string" ? answers : JSON.stringify(answers);

    const profile = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.userIntentProfile.upsert({
          where: { userId: user.id },
          create: {
            userId: user.id,
            workspaceId,
            persona: String(persona),
            answers: answersStr,
            goals: goals ? String(goals) : null,
            completedAt: completed ? new Date() : null,
          },
          update: {
            workspaceId,
            persona: String(persona),
            answers: answersStr,
            goals: goals ? String(goals) : null,
            ...(completed ? { completedAt: new Date() } : {}),
          },
        })
      )
    );

    return c.json({ success: true, profile });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save intent profile";
    console.error("[Intent] profile save failed:", message);
    return c.json({ error: "Failed to save intent profile" }, 500);
  }
});
