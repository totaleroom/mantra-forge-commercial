/**
 * Mayar.id headless payment API helpers.
 * Docs: https://docs.mayar.id/api-reference-v2/introduction
 */

export type MayarTier = "pro" | "team";

export interface MayarConfig {
  apiKey: string;
  apiBase: string;
  isSandbox: boolean;
}

export function getMayarConfig(): MayarConfig | null {
  const apiKey = process.env.MAYAR_API_KEY?.trim();
  if (!apiKey) return null;

  const isSandbox =
    process.env.MAYAR_SANDBOX === "true" ||
    process.env.MAYAR_API_BASE?.includes("mayar.club") === true;

  const apiBase =
    process.env.MAYAR_API_BASE?.replace(/\/$/, "") ||
    (isSandbox ? "https://api.mayar.club" : "https://api.mayar.id");

  return { apiKey, apiBase, isSandbox };
}

export function isMayarBillingEnabled(): boolean {
  if (process.env.BILLING_PROVIDER === "polar") return false;
  if (process.env.BILLING_PROVIDER === "mayar") return !!getMayarConfig();
  return !!getMayarConfig();
}

function resolveTierAmount(tier: MayarTier): number {
  if (tier === "team") {
    return Number(process.env.MAYAR_TEAM_AMOUNT || 450_000);
  }
  return Number(process.env.MAYAR_PRO_AMOUNT || 150_000);
}

function staticCheckoutUrl(tier: MayarTier): string | null {
  if (tier === "team") return process.env.MAYAR_TEAM_CHECKOUT_URL?.trim() || null;
  return process.env.MAYAR_PRO_CHECKOUT_URL?.trim() || null;
}

/** Create checkout URL — invoice API (dynamic) or static payment link from dashboard. */
export async function createMayarCheckout(
  user: { id: string; email: string; name?: string | null },
  tier: MayarTier,
): Promise<{ url: string }> {
  const cfg = getMayarConfig();
  if (!cfg) {
    throw new Error("Mayar API key is not configured");
  }

  const staticUrl = staticCheckoutUrl(tier);
  if (staticUrl && process.env.MAYAR_USE_INVOICE_API !== "true") {
    return { url: staticUrl };
  }

  const amount = resolveTierAmount(tier);
  const label = tier === "team" ? "Mantra Forge Team" : "Mantra Forge Pro";

  const res = await fetch(`${cfg.apiBase}/hl/v2/invoices/create`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: user.name?.trim() || "Mantra User",
      email: user.email,
      mobile: process.env.MAYAR_DEFAULT_MOBILE || "080000000000",
      description: `${label} — monthly subscription`,
      items: [
        {
          quantity: 1,
          rate: amount,
          description: label,
        },
      ],
      extraData: {
        userId: user.id,
        tier,
        source: "mantra-forge",
      },
    }),
  });

  const body = (await res.json()) as {
    statusCode?: number;
    messages?: string;
    message?: string;
    data?: { link?: string };
  };

  if (!res.ok || !body.data?.link) {
    const msg = body.messages || body.message || `Mayar invoice API HTTP ${res.status}`;
    throw new Error(msg);
  }

  return { url: body.data.link };
}

/** Register webhook URL with Mayar (v1 endpoint — same auth model). */
export async function registerMayarWebhook(webhookUrl: string): Promise<void> {
  const cfg = getMayarConfig();
  if (!cfg) throw new Error("MAYAR_API_KEY is not configured");

  const res = await fetch(`${cfg.apiBase}/hl/v1/webhook/register`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ urlHook: webhookUrl }),
  });

  const body = (await res.json()) as { statusCode?: number; messages?: string; message?: string };
  if (!res.ok && body.statusCode !== 200) {
    throw new Error(body.messages || body.message || `Webhook register failed (${res.status})`);
  }
}

/** Derive Mantra tier from Mayar webhook product metadata. */
export function deriveTierFromMayarPayload(data: Record<string, unknown>): MayarTier | null {
  const extra = data.extraData as Record<string, unknown> | undefined;
  if (extra?.tier === "pro" || extra?.tier === "team") {
    return extra.tier;
  }

  const productId = String(data.productId || "");
  if (productId && productId === process.env.MAYAR_TEAM_PRODUCT_ID) return "team";
  if (productId && productId === process.env.MAYAR_PRO_PRODUCT_ID) return "pro";

  const name = String(data.productName || "").toLowerCase();
  if (name.includes("team")) return "team";
  if (name.includes("pro")) return "pro";

  return null;
}
