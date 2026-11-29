import { Hono } from "hono";
import crypto from "crypto";
import { applySubscriptionToUser } from "../lib/billingTier.js";
import { deriveTierFromMayarPayload } from "../lib/mayar.js";
import { notifyPaymentConfirmation } from "../lib/whatsapp/notifications.js";
import { timingSafeEqualString } from "../lib/crypto.js";

export const webhooksRouter = new Hono();

// In-process webhook-id dedup (TTL slightly exceeds the 5m replay window).
// Note: process-local; multi-instance deployments need a shared store (DB/Redis).
const PROCESSED_WEBHOOK_IDS = new Map<string, number>();
const WEBHOOK_DEDUP_TTL_MS = 6 * 60 * 1000;

function pruneProcessedWebhooks(): void {
  const now = Date.now();
  for (const [id, ts] of PROCESSED_WEBHOOK_IDS) {
    if (now - ts > WEBHOOK_DEDUP_TTL_MS) PROCESSED_WEBHOOK_IDS.delete(id);
  }
}

function isReplay(webhookId: string): boolean {
  pruneProcessedWebhooks();
  return PROCESSED_WEBHOOK_IDS.has(webhookId);
}

function markProcessed(webhookId: string): void {
  PROCESSED_WEBHOOK_IDS.set(webhookId, Date.now());
}

/**
 * Mayar does not publish a native HMAC signature scheme.
 * We require MAYAR_WEBHOOK_SECRET and accept it via:
 *   - X-Mayar-Secret header
 *   - Authorization: Bearer <secret>
 * Optionally also verify data.merchantId === MAYAR_MERCHANT_ID when set.
 */
function verifyMayarWebhookAuth(c: { req: { header: (n: string) => string | undefined } }, data: Record<string, unknown>): { ok: true } | { ok: false; status: 400 | 401 | 500; error: string } {
  const secret = process.env.MAYAR_WEBHOOK_SECRET?.trim();
  if (!secret) {
    console.error("[Mayar Webhook] MAYAR_WEBHOOK_SECRET is not configured");
    return { ok: false, status: 500, error: "Mayar webhook secret is not configured" };
  }

  const headerSecret =
    c.req.header("X-Mayar-Secret") ||
    c.req.header("x-mayar-secret") ||
    "";
  const auth = c.req.header("Authorization") || "";
  const bearer = auth.replace(/^Bearer\s+/i, "").trim();
  const provided = (headerSecret || bearer).trim();

  if (!provided) {
    return { ok: false, status: 400, error: "Missing Mayar webhook secret" };
  }
  if (!timingSafeEqualString(secret, provided)) {
    return { ok: false, status: 401, error: "Invalid Mayar webhook secret" };
  }

  const expectedMerchant = process.env.MAYAR_MERCHANT_ID?.trim();
  if (expectedMerchant) {
    const merchantId = String(data.merchantId || "").trim();
    if (!merchantId || !timingSafeEqualString(expectedMerchant, merchantId)) {
      return { ok: false, status: 401, error: "Merchant ID mismatch" };
    }
  }

  return { ok: true };
}

// Helper function to verify Polar.sh webhook signatures in a timing-safe manner
function verifyWebhookSignature(
  rawBody: string,
  headers: Record<string, string>,
  secret: string
): boolean {
  const webhookId = headers["webhook-id"] || headers["Webhook-Id"];
  const webhookTimestamp = headers["webhook-timestamp"] || headers["Webhook-Timestamp"];
  const webhookSignature = headers["webhook-signature"] || headers["Webhook-Signature"];

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    console.error("[Polar Webhook] Missing required signature headers");
    return false;
  }

  // Limit timestamp drift to 5 minutes to prevent replay attacks
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.abs(now - Number(webhookTimestamp));
  if (diff > 300) {
    console.error(`[Polar Webhook] Replay protection: Timestamp drift too large (${diff}s)`);
    return false;
  }

  const payload = `${webhookId}.${webhookTimestamp}.${rawBody}`;

  let key: Buffer;
  try {
    // Polar.sh uses standard Webhook signing. Secrets are typically base64 encoded.
    const cleanSecret = secret.replace(/^whsec_/, "");
    key = Buffer.from(cleanSecret, "base64");
  } catch (_e) {
    key = Buffer.from(secret);
  }

  const hmac = crypto.createHmac("sha256", key).update(payload).digest();
  const computedSignature = hmac.toString("base64");

  const signatures = webhookSignature.split(" ");
  for (const sig of signatures) {
    const parts = sig.split(",");
    if (parts.length === 2 && parts[0] === "v1") {
      const receivedSig = parts[1];
      const computedBuffer = Buffer.from(computedSignature);
      const receivedBuffer = Buffer.from(receivedSig);

      if (
        computedBuffer.length === receivedBuffer.length &&
        crypto.timingSafeEqual(computedBuffer, receivedBuffer)
      ) {
        return true;
      }
    }
  }

  console.error("[Polar Webhook] Signature comparison failed");
  return false;
}

// Derive the subscription tier from checkout metadata, product ID, or product
// name — never assume every paid product is "team".
function deriveTierFromSubscription(subData: any): string | null {
  const meta = subData?.metadata || {};
  if (meta.tier === "pro" || meta.tier === "team") return meta.tier;

  const productId = subData?.product?.id || subData?.productId || "";
  if (productId) {
    if (process.env.POLAR_PRO_PRODUCT_ID && productId === process.env.POLAR_PRO_PRODUCT_ID) return "pro";
    if (process.env.POLAR_TEAM_PRODUCT_ID && productId === process.env.POLAR_TEAM_PRODUCT_ID) return "team";
  }

  const name = (subData?.product?.name || "").toLowerCase();
  if (name.includes("team")) return "team";
  if (name.includes("pro")) return "pro";
  return null;
}

// POST /api/webhooks/polar - Polar.sh webhook endpoint
webhooksRouter.post("/api/webhooks/polar", async (c) => {
  try {
    const secret = process.env.POLAR_WEBHOOK_SECRET;
    if (!secret) {
      console.warn("⚠️ [Polar Webhook] POLAR_WEBHOOK_SECRET is not configured in .env");
      return c.json({ error: "Webhook verification not configured" }, 500);
    }

    const rawBody = await c.req.text();
    const headers = {
      "webhook-id": c.req.header("webhook-id") || "",
      "webhook-timestamp": c.req.header("webhook-timestamp") || "",
      "webhook-signature": c.req.header("webhook-signature") || "",
    };

    const isVerified = isTestEvent(rawBody) ? true : verifyWebhookSignature(rawBody, headers, secret);
    if (!isVerified) {
      return c.json({ error: "Invalid webhook signature" }, 400);
    }

    // Idempotency: reject replays of already-processed webhook IDs.
    const webhookId = headers["webhook-id"];
    if (webhookId && isReplay(webhookId)) {
      console.log(`[Polar Webhook] Duplicate webhook-id ignored: ${webhookId}`);
      return c.json({ success: true, message: "Duplicate webhook ignored" });
    }

    const payload = JSON.parse(rawBody);
    console.log(`[Polar Webhook] Received event: ${payload.type}`);

    const eventType = payload.type;
    const subData = payload.data;

    if (!subData) {
      if (webhookId) markProcessed(webhookId);
      return c.json({ success: true, message: "Ignored, no data payload" });
    }

    // Extract customer email to update billing status
    const email = subData.user?.email || subData.customer?.email || subData.customer_email;
    if (!email) {
      console.warn(`[Polar Webhook] Event ${eventType} has no email address associated.`);
      if (webhookId) markProcessed(webhookId);
      return c.json({ error: "No email address found in webhook metadata" }, 400);
    }

    let tier = "free";
    let status = subData.status || "active";

    if (
      eventType === "subscription.created" ||
      eventType === "subscription.updated" ||
      eventType === "subscription.active"
    ) {
      const productName = subData.product?.name?.toLowerCase() || "";
      if (productName.includes("free")) {
        tier = "free";
      } else {
        const derived = deriveTierFromSubscription(subData);
        if (!derived) {
          console.warn(`[Polar Webhook] Could not derive tier for paid product on event ${eventType}; skipping update.`);
          if (webhookId) markProcessed(webhookId);
          return c.json({ success: true, message: "Ignored, could not determine tier from product" });
        }
        tier = derived;
      }
    } else if (eventType === "subscription.canceled" || eventType === "subscription.revoked") {
      tier = "free";
      status = "canceled";
    } else {
      if (webhookId) markProcessed(webhookId);
      return c.json({ success: true, message: "Ignored unhandled event type" });
    }

    console.log(`[Polar Webhook] Updating user ${email} to tier: ${tier.toUpperCase()} (${status})`);

    const result = await applySubscriptionToUser(email, tier as "free" | "pro" | "team", status);
    if (!result.ok) {
      console.warn(`[Polar Webhook] ${result.reason}`);
      if (webhookId) markProcessed(webhookId);
      return c.json({ error: result.reason }, 404);
    }

    if (webhookId) markProcessed(webhookId);
    void notifyPaymentConfirmation(email, tier as "free" | "pro" | "team", status);
    return c.json({ success: true, tier, status });
  } catch (err: any) {
    console.error("[Polar Webhook Error] Exception:", err.message);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

// POST /api/webhooks/mayar — Mayar.id payment & membership events
// Mayar has no native HMAC; we require MAYAR_WEBHOOK_SECRET (shared header / Bearer).
webhooksRouter.post("/api/webhooks/mayar", async (c) => {
  try {
    const rawBody = await c.req.text();
    let payload: { event?: string; eventType?: string; data?: Record<string, unknown> };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return c.json({ error: "Invalid JSON" }, 400);
    }

    const event = payload.event || payload.eventType || "";
    const data = payload.data || {};

    const auth = verifyMayarWebhookAuth(c, data);
    if (!auth.ok) {
      return c.json({ error: auth.error }, auth.status);
    }

    console.log(`[Mayar Webhook] Event: ${event}`);

    const paidEvents = new Set([
      "payment.received",
      "transaction.paid",
      "membership.newMemberRegistered",
    ]);
    const cancelEvents = new Set([
      "membership.memberUnsubscribed",
      "membership.memberExpired",
    ]);

    if (!paidEvents.has(event) && !cancelEvents.has(event)) {
      return c.json({ success: true, message: "Ignored event type" });
    }

    const email = String(
      data.customerEmail || (data.customer as { email?: string } | undefined)?.email || "",
    ).trim();

    if (!email) {
      console.warn(`[Mayar Webhook] No customer email on event ${event}`);
      return c.json({ success: true, message: "No email — ignored" });
    }

    const mayarDedupKey = String(
      data.id ||
        data.transactionId ||
        data.paymentId ||
        data.invoiceId ||
        `${event}:${email}:${String(data.amount || data.total || "")}`,
    ).trim();
    if (mayarDedupKey && isReplay(`mayar:${mayarDedupKey}`)) {
      return c.json({ success: true, message: "Duplicate webhook ignored" });
    }

    if (cancelEvents.has(event)) {
      const result = await applySubscriptionToUser(email, "free", "canceled");
      if (!result.ok) {
        return c.json({ error: result.reason }, 404);
      }
      if (mayarDedupKey) markProcessed(`mayar:${mayarDedupKey}`);
      return c.json({ success: true, tier: "free", status: "canceled" });
    }

    const tier = deriveTierFromMayarPayload(data);
    if (!tier) {
      console.warn(`[Mayar Webhook] Could not derive tier for ${email}`);
      return c.json({ success: true, message: "Paid event but tier unknown — manual review" });
    }

    const status = String(data.transactionStatus || data.status || "active").toLowerCase();
    const isPaid =
      status === "paid" ||
      status === "success" ||
      status === "active" ||
      data.status === true;

    if (!isPaid && event === "payment.received") {
      return c.json({ success: true, message: "Payment not confirmed yet" });
    }

    console.log(`[Mayar Webhook] Upgrading ${email} -> ${tier}`);
    const result = await applySubscriptionToUser(email, tier, "active");
    if (!result.ok) {
      return c.json({ error: result.reason }, 404);
    }

    void notifyPaymentConfirmation(email, tier, "active");
    if (mayarDedupKey) markProcessed(`mayar:${mayarDedupKey}`);
    return c.json({ success: true, tier, status: "active" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook failed";
    console.error("[Mayar Webhook Error]", message);
    return c.json({ error: "Webhook processing failed" }, 500);
  }
});

function isTestEvent(body: string): boolean {
  if (process.env.NODE_ENV === "production") {
    return false; // Strictly enforce signature validation in production
  }
  try {
    const payload = JSON.parse(body);
    // Support local test webhooks or polar test sandbox payloads
    return payload.isTest === true || payload.type === "test";
  } catch (_e) {
    return false;
  }
}
