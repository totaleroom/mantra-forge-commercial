import { Hono } from "hono";
import { authMiddleware } from "../middleware/auth.js";
import { applySubscriptionToUser } from "../lib/billingTier.js";
import { createMayarCheckout, getMayarConfig, isMayarBillingEnabled } from "../lib/mayar.js";

export const billingRouter = new Hono<{ Variables: { user: any } }>();

const isProd = () => process.env.NODE_ENV === "production";

function devSuccessUrl(): string {
  const base =
    process.env.FRONTEND_URL ||
    process.env.PUBLIC_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000";
  return `${base.replace(/\/+$/, "")}/?checkout_success=true`;
}

function resolveProductId(tier: string): string {
  if (tier === "pro") return process.env.POLAR_PRO_PRODUCT_ID || "";
  if (tier === "team") return process.env.POLAR_TEAM_PRODUCT_ID || "";
  return "";
}

function resolveBillingProvider(): "mayar" | "polar" | "mock" {
  if (isMayarBillingEnabled()) return "mayar";
  if (process.env.POLAR_ACCESS_TOKEN) return "polar";
  return "mock";
}

// GET /api/billing/status — which payment gateway is active
billingRouter.get("/api/billing/status", async (c) => {
  const provider = resolveBillingProvider();
  const mayar = getMayarConfig();
  return c.json({
    provider,
    mayarSandbox: mayar?.isSandbox ?? false,
    currency: provider === "mayar" ? "IDR" : "USD",
  });
});

// POST /api/checkouts/create — Mayar (preferred) or Polar.sh checkout
billingRouter.post("/api/checkouts/create", authMiddleware, async (c) => {
  const user = c.get("user");
  let tier = "";
  try {
    const body = await c.req.json();
    tier = body.tier;

    if (tier !== "pro" && tier !== "team") {
      return c.json({ error: "Invalid subscription tier" }, 400);
    }

    const provider = resolveBillingProvider();

    if (provider === "mayar") {
      console.log(`[Mayar Checkout] Creating invoice for ${user.email} (tier: ${tier})`);
      const { url } = await createMayarCheckout(user, tier);
      return c.json({ success: true, url, provider: "mayar" });
    }

    if (provider === "polar") {
      return await createPolarCheckout(user, tier, c);
    }

    if (isProd()) {
      return c.json({ error: "Billing is not configured" }, 500);
    }
    return await handleLocalMockCheckout(user, tier, devSuccessUrl(), c);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Checkout failed";
    console.error("[Checkout Exception]", message);
    if (!isProd() && tier) {
      return await handleLocalMockCheckout(user, tier, devSuccessUrl(), c);
    }
    return c.json({ error: message || "Failed to create checkout session" }, 500);
  }
});

async function createPolarCheckout(user: { id: string; email: string }, tier: string, c: any) {
  const token = process.env.POLAR_ACCESS_TOKEN;
  if (!token) {
    if (isProd()) {
      return c.json({ error: "Billing is not configured" }, 500);
    }
    return await handleLocalMockCheckout(user, tier, devSuccessUrl(), c);
  }

  const productId = resolveProductId(tier);
  if (!productId) {
    if (isProd()) {
      return c.json({ error: "Billing product is not configured" }, 500);
    }
    return await handleLocalMockCheckout(user, tier, devSuccessUrl(), c);
  }

  const successUrl = devSuccessUrl();
  console.log(`[Polar Checkout] Creating session for ${user.email} (tier: ${tier})`);

  const res = await fetch("https://api.polar.sh/v1/checkouts/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: JSON.stringify({
      products: [productId],
      success_url: successUrl,
      customer_email: user.email,
      metadata: { userId: user.id, tier },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.warn(`[Polar Checkout API] Rejected (${res.status}): ${errText}`);
    if (!isProd()) {
      return await handleLocalMockCheckout(user, tier, successUrl, c);
    }
    return c.json({ error: "Polar checkout rejected the request" }, 502);
  }

  const data = await res.json();
  return c.json({ success: true, url: data.url, provider: "polar" });
}

async function handleLocalMockCheckout(
  user: { id: string; email: string },
  tier: string,
  successUrl: string,
  c: { json: (body: unknown, status?: number) => Response },
) {
  console.log(`[Checkout Sandbox] Mock checkout -> ${tier} (dev only)`);
  if (tier === "pro" || tier === "team") {
    await applySubscriptionToUser(user.email, tier, "active");
  }
  return c.json({ success: true, url: successUrl, provider: "mock" });
}
