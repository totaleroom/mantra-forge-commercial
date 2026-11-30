import { Hono } from "hono";
import { prisma } from "../../auth.js";
import { authMiddleware } from "../../middleware/auth.js";
import {
  isSuperAdminUser,
  isWhitelistedSuperadminEmail,
  SUPERADMIN_EMAILS,
  syncSuperadminUserRecord,
} from "../../lib/superadmin.js";
import { enqueueWrite } from "../../lib/concurrency/writeQueue.js";
import { loadDevFlags, saveDevFlags } from "./configStore.js";
import { logSystemEventSync } from "../../lib/systemLogger.js";
import { invalidateByUserId } from "../../lib/concurrency/sessionCache.js";

const VALID_ROLES = new Set(["member", "admin"]);
const VALID_TIERS = new Set(["free", "pro", "team"]);
const VALID_STATUSES = new Set(["active", "pending", "suspended"]);

export const adminUsersRouter = new Hono<{ Variables: { user: any } }>();

adminUsersRouter.get("/api/admin/users", authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Forbidden" }, 403);
  try {
    for (const email of SUPERADMIN_EMAILS) {
      await syncSuperadminUserRecord(email);
    }
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        accountStatus: true,
        emailVerified: true,
        subscriptionTier: true,
        memberType: true,
        createdAt: true,
        _count: { select: { memberships: true, presets: true } },
      },
    });

    const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
    const superadminRegistry = SUPERADMIN_EMAILS.map((email) => {
      const rec = userByEmail.get(email.toLowerCase());
      return {
        email,
        registered: Boolean(rec),
        active: Boolean(rec && rec.accountStatus === "active" && rec.role === "admin"),
        userId: rec?.id || null,
        name: rec?.name || null,
      };
    });

    const flags = loadDevFlags();
    const requireAdminActivation = Boolean(flags?.global?.requireAdminActivation);

    const summary = {
      total: users.length,
      active: users.filter((u) => (u.accountStatus || "active") === "active").length,
      pending: users.filter((u) => u.accountStatus === "pending").length,
      suspended: users.filter((u) => u.accountStatus === "suspended").length,
      admins: users.filter((u) => u.role === "admin" || isWhitelistedSuperadminEmail(u.email)).length,
    };

    const enrichedUsers = users.map((u) => ({
      ...u,
      isWhitelistedSuperadmin: isWhitelistedSuperadminEmail(u.email),
    }));

    return c.json({
      success: true,
      users: enrichedUsers,
      summary,
      superadminRegistry,
      requireAdminActivation,
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminUsersRouter.put("/api/admin/users/:id", authMiddleware, async (c) => {
  const actor = c.get("user");
  if (!isSuperAdminUser(actor)) return c.json({ error: "Forbidden" }, 403);
  try {
    const userId = c.req.param("id");
    const body = await c.req.json().catch(() => ({}));
    const { role, subscriptionTier, memberType, accountStatus, emailVerified } = body || {};

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return c.json({ error: "User not found" }, 404);

    if (
      isWhitelistedSuperadminEmail(target.email) &&
      ((role && role !== "admin") ||
        (subscriptionTier && subscriptionTier !== "team") ||
        (accountStatus && accountStatus !== "active"))
    ) {
      return c.json({ error: "Akun superadmin terdaftar tidak dapat diturunkan atau dinonaktifkan." }, 400);
    }

    const dataToUpdate: Record<string, any> = {};
    if (role !== undefined) {
      if (!VALID_ROLES.has(String(role))) return c.json({ error: "Invalid role value" }, 400);
      dataToUpdate.role = String(role);
    }
    if (subscriptionTier !== undefined) {
      if (!VALID_TIERS.has(String(subscriptionTier))) return c.json({ error: "Invalid subscriptionTier value" }, 400);
      dataToUpdate.subscriptionTier = String(subscriptionTier);
      if (memberType === undefined) {
        dataToUpdate.memberType = String(subscriptionTier) === "free" ? "free" : "team";
      }
    }
    if (memberType !== undefined) {
      dataToUpdate.memberType = String(memberType);
    }
    if (accountStatus !== undefined) {
      if (!VALID_STATUSES.has(String(accountStatus))) return c.json({ error: "Invalid accountStatus value" }, 400);
      dataToUpdate.accountStatus = String(accountStatus);
      if (accountStatus === "active") {
        dataToUpdate.emailVerified = true;
      }
    }
    if (typeof emailVerified === "boolean") {
      dataToUpdate.emailVerified = emailVerified;
    }

    const updatedUser = await enqueueWrite(() =>
      prisma.user.update({
        where: { id: userId },
        data: dataToUpdate,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          accountStatus: true,
          emailVerified: true,
          subscriptionTier: true,
          memberType: true,
          createdAt: true,
        },
      }),
    );

    // Clear active sessions cache immediately so role/status updates apply right away
    invalidateByUserId(userId);

    logSystemEventSync({
      level: "info",
      source: "auth",
      message: `Admin ${actor.email} updated user ${target.email} (${JSON.stringify(dataToUpdate)})`,
      userId: actor.id,
      path: `/api/admin/users/${userId}`,
    });

    return c.json({ success: true, user: updatedUser });
  } catch (err: any) {
    console.error("[Admin Users] Update failed:", err.message);
    return c.json({ error: "Failed to update user" }, 500);
  }
});

adminUsersRouter.post("/api/admin/users/:id/activate", authMiddleware, async (c) => {
  const actor = c.get("user");
  if (!isSuperAdminUser(actor)) return c.json({ error: "Forbidden" }, 403);
  try {
    const userId = c.req.param("id");
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return c.json({ error: "User not found" }, 404);

    const updated = await enqueueWrite(() =>
      prisma.user.update({
        where: { id: userId },
        data: { accountStatus: "active", emailVerified: true },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          accountStatus: true,
          emailVerified: true,
          subscriptionTier: true,
          memberType: true,
          createdAt: true,
        },
      }),
    );

    invalidateByUserId(userId);

    logSystemEventSync({
      level: "info",
      source: "auth",
      message: `Admin ${actor.email} activated user ${target.email}`,
      userId: actor.id,
      path: `/api/admin/users/${userId}/activate`,
    });

    return c.json({ success: true, user: updated });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to activate user" }, 500);
  }
});

adminUsersRouter.post("/api/admin/users/:id/deactivate", authMiddleware, async (c) => {
  const actor = c.get("user");
  if (!isSuperAdminUser(actor)) return c.json({ error: "Forbidden" }, 403);
  try {
    const userId = c.req.param("id");
    if (actor.id === userId) return c.json({ error: "Tidak dapat menangguhkan akun Anda sendiri." }, 400);

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return c.json({ error: "User not found" }, 404);
    if (isWhitelistedSuperadminEmail(target.email)) {
      return c.json({ error: "Akun superadmin terdaftar tidak dapat dinonaktifkan." }, 400);
    }

    const updated = await enqueueWrite(() =>
      prisma.user.update({
        where: { id: userId },
        data: { accountStatus: "suspended" },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          accountStatus: true,
          emailVerified: true,
          subscriptionTier: true,
          memberType: true,
          createdAt: true,
        },
      }),
    );

    invalidateByUserId(userId);

    logSystemEventSync({
      level: "warn",
      source: "auth",
      message: `Admin ${actor.email} suspended user ${target.email}`,
      userId: actor.id,
      path: `/api/admin/users/${userId}/deactivate`,
    });

    return c.json({ success: true, user: updated });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to deactivate user" }, 500);
  }
});

adminUsersRouter.patch("/api/admin/settings/activation", authMiddleware, async (c) => {
  const actor = c.get("user");
  if (!isSuperAdminUser(actor)) return c.json({ error: "Forbidden" }, 403);
  try {
    const body = await c.req.json().catch(() => ({}));
    const requireAdminActivation = Boolean(body?.requireAdminActivation);
    const currentFlags = loadDevFlags();
    const nextFlags = {
      ...currentFlags,
      global: {
        ...currentFlags.global,
        requireAdminActivation,
      },
    };
    saveDevFlags(nextFlags);
    return c.json({ success: true, requireAdminActivation });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to update activation policy" }, 500);
  }
});

adminUsersRouter.delete("/api/admin/users/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const userId = c.req.param("id");
    if (user.id === userId) return c.json({ error: "Cannot delete yourself" }, 400);
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return c.json({ error: "User not found" }, 404);
    if (isWhitelistedSuperadminEmail(target.email)) {
      return c.json({ error: "Whitelisted superadmin accounts cannot be deleted." }, 400);
    }
    await enqueueWrite(() => prisma.user.delete({ where: { id: userId } }));
    invalidateByUserId(userId);
    return c.json({ success: true });
  } catch (err: any) {
    console.error("[Admin Users] Delete failed:", err.message);
    return c.json({ error: "Failed to delete user" }, 500);
  }
});

adminUsersRouter.get("/api/admin/workspaces", authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Forbidden" }, 403);
  try {
    const workspaces = await prisma.workspace.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { members: true, packs: true } } },
    });
    return c.json({ success: true, workspaces });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminUsersRouter.delete("/api/admin/workspaces/:id", authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get("user"))) return c.json({ error: "Forbidden" }, 403);
  try {
    await enqueueWrite(() => prisma.workspace.delete({ where: { id: c.req.param("id") } }));
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});
