import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimit } from "../_shared/rate-limit.ts";
import {
  extractInbound,
  jidToPhone,
  routeCsReply,
  sendWhatsApp,
  verifyWebhookSignature,
} from "../_shared/gowa-proxy.ts";

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const rl = checkRateLimit(req, 30, 60);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { ...cors, ...rl.headers, "Content-Type": "application/json" },
    });
  }

  try {
    const rawBody = await req.text();
    const sig =
      req.headers.get("X-Hub-Signature-256") ||
      req.headers.get("X-Signature") ||
      req.headers.get("x-hub-signature-256");

    const secret = Deno.env.get("GOWA_WEBHOOK_SECRET") || "";
    if (!secret) {
      console.error("[whatsapp-inbound] GOWA_WEBHOOK_SECRET not configured");
      return new Response(JSON.stringify({ error: "Webhook not configured" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (!(await verifyWebhookSignature(rawBody, sig ?? undefined, secret))) {
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (payload.event && payload.event !== "message") {
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const parsed = extractInbound(payload);
    if (!parsed) {
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const phone = jidToPhone(parsed.jid);
    const autoReply = routeCsReply(parsed.body);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    await admin.from("whatsapp_inbound").insert({
      jid: parsed.jid,
      phone,
      body: parsed.body,
      status: "replied",
      auto_reply: autoReply,
      metadata: { deviceId: parsed.deviceId, tenant: "mantraskill" },
    });

    const sendResult = await sendWhatsApp(phone, autoReply);

    return new Response(
      JSON.stringify({
        success: true,
        tenant: "mantraskill",
        phone,
        replied: sendResult.ok,
        sendError: sendResult.error,
      }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[whatsapp-inbound]", err);
    return new Response(JSON.stringify({ error: "Processing failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
