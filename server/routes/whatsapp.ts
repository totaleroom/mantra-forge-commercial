import { Hono } from "hono";
import crypto from "crypto";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { hermesAuthMiddleware } from "../middleware/hermes.js";
import { timingSafeEqualString } from "../lib/crypto.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { isWhatsAppEnabled, getWhatsAppProvider } from "../lib/whatsapp/gowaProvider.js";
import { upsertWhatsAppContact, notifyPaymentConfirmation } from "../lib/whatsapp/notifications.js";
import {
  forwardToExternalTenant,
  processInboundMessage,
} from "../lib/whatsapp/inboundProcessor.js";
import {
  ensureDefaultTenant,
  getTenantBySlug,
  resolveTenant,
} from "../lib/whatsapp/tenantResolver.js";
import { jidToPhone } from "../lib/whatsapp/types.js";

export const whatsappRouter = new Hono<{ Variables: { user: any } }>();

async function resolveUserWorkspaceIds(userId: string): Promise<string[]> {
  const memberships = await prisma.member.findMany({
    where: { userId },
    select: { workspaceId: true },
  });
  return memberships.map((m) => m.workspaceId);
}

function verifyWebhookSecret(body: string, signature: string | undefined, secret: string): boolean {
  if (!secret) return false;
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  const sig = signature.replace(/^sha256=/, "").trim();
  return timingSafeEqualString(expected, sig);
}

function extractInboundPayload(payload: Record<string, unknown>): {
  jid: string;
  body: string;
  deviceId?: string;
} | null {
  const deviceId = payload.device_id ? String(payload.device_id) : undefined;
  const inner = (payload.payload as Record<string, unknown>) || payload;
  const jid = String(
    inner.from || inner.sender || inner.chat_id || inner.from_jid || "",
  ).trim();
  let text = inner.text || inner.body || inner.message || "";
  if (typeof text === "object" && text !== null) {
    const obj = text as Record<string, unknown>;
    text = obj.text || obj.body || "";
  }
  const body = String(text).trim();
  if (!jid || !body) return null;
  return { jid, body, deviceId };
}

async function handleInboundWebhook(
  c: any,
  tenantSlug?: string,
): Promise<Response> {
  const rawBody = await c.req.text();
  const sig =
    c.req.header("X-Hub-Signature-256") ||
    c.req.header("X-Signature") ||
    c.req.header("x-hub-signature-256");

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const deviceId = payload.device_id ? String(payload.device_id) : undefined;
  const tenant =
    (await resolveTenant(tenantSlug, deviceId)) || (await ensureDefaultTenant());

  const secret =
    tenant.webhookSecret ||
    process.env.GOWA_WEBHOOK_SECRET ||
    process.env.WHATSAPP_WEBHOOK_SECRET ||
    "";
  if (!verifyWebhookSecret(rawBody, sig, secret)) {
    return c.json({ error: "Invalid webhook signature" }, 401);
  }

  if (payload.event && payload.event !== "message") {
    return c.json({ success: true, skipped: true, tenant: tenant.slug });
  }

  if (tenant.webhookForwardUrl) {
    const forwarded = await forwardToExternalTenant(tenant, rawBody, sig);
    if (forwarded) {
      return c.json({ success: true, forwarded: true, tenant: tenant.slug });
    }
  }

  const parsed = extractInboundPayload(payload);
  if (!parsed) {
    return c.json({ success: true, skipped: true, tenant: tenant.slug });
  }

  const result = await processInboundMessage(
    parsed.jid,
    parsed.body,
    tenant,
    parsed.deviceId || deviceId,
  );
  return c.json({ success: true, ...result });
}

// GET /api/whatsapp/status
whatsappRouter.get("/api/whatsapp/status", async (c) => {
  const tenants = await prisma.whatsAppTenant.findMany({
    where: { active: true },
    select: { slug: true, name: true, siteUrl: true },
  });
  return c.json({
    enabled: isWhatsAppEnabled(),
    provider: getWhatsAppProvider().name,
    multiTenant: true,
    tenants,
  });
});

// POST /api/whatsapp/webhook/inbound — default tenant
whatsappRouter.post("/api/whatsapp/webhook/inbound", (c) => handleInboundWebhook(c));

// POST /api/whatsapp/tenants/:slug/webhook/inbound — per-SaaS tenant
whatsappRouter.post("/api/whatsapp/tenants/:slug/webhook/inbound", (c) =>
  handleInboundWebhook(c, c.req.param("slug")),
);

// GET /api/whatsapp/tenants — Hermes internal token only (never leak webhookSecret)
whatsappRouter.get("/api/whatsapp/tenants", hermesAuthMiddleware, async (c) => {
  const tenants = await prisma.whatsAppTenant.findMany({
    orderBy: { slug: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      siteUrl: true,
      brandName: true,
      gowaDeviceId: true,
      webhookForwardUrl: true,
      active: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return c.json({ tenants });
});

// GET /api/whatsapp/tenants/admin — superadmin session (sanitized, no secrets)
whatsappRouter.get("/api/whatsapp/tenants/admin", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const tenants = await prisma.whatsAppTenant.findMany({
    orderBy: { slug: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      siteUrl: true,
      brandName: true,
      gowaDeviceId: true,
      webhookForwardUrl: true,
      active: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return c.json({ tenants });
});

// POST /api/whatsapp/tenants — register new SaaS (Hermes/admin token)
whatsappRouter.post("/api/whatsapp/tenants", hermesAuthMiddleware, async (c) => {
  const body = await c.req.json();
  const { slug, name, siteUrl, brandName, gowaDeviceId, webhookForwardUrl, obsidianVaultPath, screeningConfigPath } = body;
  if (!slug || !name || !siteUrl) {
    return c.json({ error: "slug, name, siteUrl required" }, 400);
  }
  const tenant = await prisma.whatsAppTenant.upsert({
    where: { slug: String(slug) },
    create: {
      slug: String(slug),
      name: String(name),
      siteUrl: String(siteUrl),
      brandName: brandName ? String(brandName) : String(name),
      gowaDeviceId: gowaDeviceId ? String(gowaDeviceId) : null,
      webhookForwardUrl: webhookForwardUrl ? String(webhookForwardUrl) : null,
      obsidianVaultPath: obsidianVaultPath ? String(obsidianVaultPath) : null,
      screeningConfigPath: screeningConfigPath ? String(screeningConfigPath) : null,
      webhookSecret: body.webhookSecret ? String(body.webhookSecret) : crypto.randomBytes(32).toString("hex"),
      active: true,
    },
    update: {
      name: String(name),
      siteUrl: String(siteUrl),
      brandName: brandName ? String(brandName) : undefined,
      gowaDeviceId: gowaDeviceId ? String(gowaDeviceId) : undefined,
      webhookForwardUrl: webhookForwardUrl ? String(webhookForwardUrl) : undefined,
      obsidianVaultPath: obsidianVaultPath ? String(obsidianVaultPath) : undefined,
      screeningConfigPath: screeningConfigPath ? String(screeningConfigPath) : undefined,
      active: true,
    },
  });
  // Return secret only on create when client did not supply one (one-time reveal)
  const { webhookSecret, obsidianVaultPath: _v, screeningConfigPath: _s, ...safe } = tenant;
  const revealSecret = !body.webhookSecret;
  return c.json({
    success: true,
    tenant: revealSecret ? { ...safe, webhookSecret } : safe,
  });
});

// POST /api/whatsapp/contacts — register phone (tenant from header or default)
whatsappRouter.post("/api/whatsapp/contacts", authMiddleware, async (c) => {
  const user = c.get("user");
  const { phone, displayName, workspaceId, tenantSlug } = await c.req.json();
  if (!phone || typeof phone !== "string") {
    return c.json({ error: "phone is required" }, 400);
  }

  const tenant =
    (tenantSlug ? await getTenantBySlug(String(tenantSlug)) : null) ||
    (await ensureDefaultTenant());

  const workspaceIds = await resolveUserWorkspaceIds(user.id);
  const target =
    workspaceId && workspaceIds.includes(workspaceId) ? workspaceId : workspaceIds[0];
  if (!target) {
    return c.json({ error: "No workspace found" }, 404);
  }

  const contact = await upsertWhatsAppContact(tenant.id, target, user.id, phone, displayName);
  return c.json({ success: true, tenant: tenant.slug, contact });
});

whatsappRouter.get("/api/whatsapp/contacts", authMiddleware, async (c) => {
  const user = c.get("user");
  const tenantSlug = c.req.query("tenant");
  const workspaceIds = await resolveUserWorkspaceIds(user.id);
  const tenant = tenantSlug
    ? await getTenantBySlug(tenantSlug)
    : await ensureDefaultTenant();
  if (!tenant) return c.json({ contacts: [] });

  const contacts = await prisma.whatsAppContact.findMany({
    where: { tenantId: tenant.id, workspaceId: { in: workspaceIds } },
    select: {
      id: true,
      phone: true,
      jid: true,
      displayName: true,
      optedIn: true,
      notifyPayments: true,
      workspaceId: true,
      createdAt: true,
    },
  });
  return c.json({ tenant: tenant.slug, contacts });
});

whatsappRouter.get("/api/whatsapp/inbound", authMiddleware, async (c) => {
  const user = c.get("user");
  const tenantSlug = c.req.query("tenant");
  const workspaceIds = await resolveUserWorkspaceIds(user.id);
  const tenant = tenantSlug
    ? await getTenantBySlug(tenantSlug)
    : await ensureDefaultTenant();

  const rows = await prisma.whatsAppInbound.findMany({
    where: {
      ...(tenant ? { tenantId: tenant.id } : {}),
      workspaceId: { in: workspaceIds },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return c.json({ tenant: tenant?.slug, inbound: rows });
});

whatsappRouter.post("/api/whatsapp/send", hermesAuthMiddleware, async (c) => {
  const { phone, message, deviceId, tenantSlug } = await c.req.json();
  if (!phone || !message) {
    return c.json({ error: "phone and message required" }, 400);
  }
  const tenant = tenantSlug ? await getTenantBySlug(String(tenantSlug)) : await ensureDefaultTenant();
  const result = await getWhatsAppProvider().sendText(
    jidToPhone(String(phone)),
    String(message),
    deviceId ? String(deviceId) : tenant?.gowaDeviceId || undefined,
  );
  if (!result.ok) return c.json({ error: result.error }, 502);
  return c.json({ success: true, messageId: result.messageId, tenant: tenant?.slug });
});

whatsappRouter.post("/api/whatsapp/notify/payment", hermesAuthMiddleware, async (c) => {
  const { email, tier, status, tenantSlug } = await c.req.json();
  if (!email || !tier) {
    return c.json({ error: "email and tier required" }, 400);
  }
  await notifyPaymentConfirmation(email, tier, status || "active", tenantSlug);
  return c.json({ success: true });
});
