import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimit } from "../_shared/rate-limit.ts";
import { sendWhatsApp } from "../_shared/gowa-proxy.ts";
import {
  activateLicenseForUser,
  findUserIdByEmail,
  isMantraskillProduct,
  paymentNotifyMessage,
  reserveLicenseKey,
} from "../_shared/mayar-license.ts";

const PAID_EVENTS = new Set([
  "payment.received",
  "transaction.paid",
  "membership.newMemberRegistered",
]);

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const rl = checkRateLimit(req, 20, 60);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { ...cors, ...rl.headers, "Content-Type": "application/json" },
    });
  }

  try {
    const rawBody = await req.text();
    let payload: { event?: string; eventType?: string; data?: Record<string, unknown> };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const event = payload.event || payload.eventType || "";
    const data = payload.data || {};

    console.log(`[mayar-webhook] event=${event}`);

    if (!PAID_EVENTS.has(event)) {
      return new Response(JSON.stringify({ success: true, message: "Ignored event" }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (!isMantraskillProduct(data)) {
      return new Response(
        JSON.stringify({ success: true, message: "Not a MantraSkill product — ignored" }),
        { headers: { ...cors, "Content-Type": "application/json" } },
      );
    }

    const email = String(
      data.customerEmail ||
        (data.customer as { email?: string } | undefined)?.email ||
        "",
    ).trim();

    const mobile = String(
      data.customerMobile ||
        data.mobile ||
        (data.customer as { mobile?: string } | undefined)?.mobile ||
        "",
    ).trim();

    const status = String(data.transactionStatus || data.status || "active").toLowerCase();
    const isPaid =
      status === "paid" ||
      status === "success" ||
      status === "active" ||
      data.status === true;

    if (!isPaid && event === "payment.received") {
      return new Response(JSON.stringify({ success: true, message: "Payment pending" }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    let licenseKey: string | undefined;
    let expiresAt: string | undefined;
    let activated = false;
    const notifyPhone = mobile.replace(/\D/g, "");

    if (email) {
      const userId = await findUserIdByEmail(admin, email);
      if (userId) {
        const result = await activateLicenseForUser(admin, userId);
        if (result.ok) {
          activated = true;
          licenseKey = result.licenseKey;
          expiresAt = result.expiresAt;
        } else {
          console.warn(`[mayar-webhook] activation failed: ${result.reason}`);
        }
      }
    }

    // Pre-registration payment: reserve key and send via WhatsApp
    if (!activated && notifyPhone) {
      const reserved = await reserveLicenseKey(admin);
      if (reserved.ok) {
        licenseKey = reserved.licenseKey;
        expiresAt = reserved.expiresAt;
      }
    }

    if (notifyPhone) {
      const message = paymentNotifyMessage(licenseKey, expiresAt);
      const extra =
        !activated && email
          ? `\n\n📧 Daftar di mantraskill.web.id dengan email *${email}* dan license key di atas.`
          : !licenseKey
          ? `\n\n📧 Hubungi CS jika belum menerima license key.`
          : "";
      await sendWhatsApp(notifyPhone, message + extra);
    }

    return new Response(
      JSON.stringify({
        success: true,
        activated,
        email: email || null,
        notified: !!notifyPhone,
      }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[mayar-webhook]", err);
    return new Response(JSON.stringify({ error: "Webhook failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
