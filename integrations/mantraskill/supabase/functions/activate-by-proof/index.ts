import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { checkRateLimit } from "../_shared/rate-limit.ts";
import { sendWhatsApp } from "../_shared/gowa-proxy.ts";
import {
  activateLicenseForUser,
  findUserIdByEmail,
  reserveLicenseKey,
} from "../_shared/mayar-license.ts";

type ActivateBody = {
  phone?: string;
  jid?: string;
  body?: string;
  hasImage?: boolean;
  emailHint?: string | null;
  nameHint?: string | null;
};

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

async function findProfileByPhone(
  admin: ReturnType<typeof createClient>,
  phone: string,
) {
  const normalized = normalizePhone(phone);
  const variants = [normalized, `+${normalized}`, `0${normalized.slice(2)}`];
  for (const p of variants) {
    const { data } = await admin
      .from("profiles")
      .select("user_id, full_name, phone, license_key")
      .or(`phone.eq.${p},phone.eq.${p.replace(/^62/, "0")}`)
      .limit(1)
      .maybeSingle();
    if (data?.user_id) return data;
  }
  return null;
}

async function findProfileByName(
  admin: ReturnType<typeof createClient>,
  nameHint: string,
) {
  const term = nameHint.trim();
  if (term.length < 3) return null;
  const { data } = await admin
    .from("profiles")
    .select("user_id, full_name, phone, license_key")
    .ilike("full_name", `%${term}%`)
    .limit(1)
    .maybeSingle();
  return data;
}

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  const rl = checkRateLimit(req, 15, 60);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { ...cors, ...rl.headers, "Content-Type": "application/json" },
    });
  }

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const auth = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!serviceKey || auth !== serviceKey) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  try {
    const input = (await req.json()) as ActivateBody;
    const phone = String(input.phone || input.jid?.replace(/@.*$/, "") || "");
    const body = String(input.body || "");
    const emailHint = input.emailHint || body.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || null;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      serviceKey,
    );

    let userId: string | null = null;
    let matchedBy: "phone" | "email" | "name" | null = null;
    let userEmail: string | null = emailHint;

    if (phone) {
      const byPhone = await findProfileByPhone(admin, phone);
      if (byPhone?.user_id) {
        userId = byPhone.user_id;
        matchedBy = "phone";
      }
    }

    if (!userId && emailHint) {
      userId = await findUserIdByEmail(admin, emailHint);
      if (userId) matchedBy = "email";
    }

    if (!userId && input.nameHint) {
      const byName = await findProfileByName(admin, input.nameHint);
      if (byName?.user_id) {
        userId = byName.user_id;
        matchedBy = "name";
      }
    }

    let activated = false;
    let licenseKey: string | undefined;
    let expiresAt: string | undefined;

    if (userId) {
      const result = await activateLicenseForUser(admin, userId);
      if (result.ok) {
        activated = true;
        licenseKey = result.licenseKey;
        expiresAt = result.expiresAt;
      }
    } else if (phone) {
      const reserved = await reserveLicenseKey(admin);
      if (reserved.ok) {
        licenseKey = reserved.licenseKey;
        expiresAt = reserved.expiresAt;
      }
    }

    await admin.from("whatsapp_inbound").insert({
      jid: input.jid || `${normalizePhone(phone)}@s.whatsapp.net`,
      phone: normalizePhone(phone),
      body: body || "[bukti pembayaran]",
      status: activated ? "replied" : "pending",
      auto_reply: activated ? "activated_by_proof" : "proof_pending",
      metadata: {
        type: "payment_proof",
        matchedBy,
        hasImage: input.hasImage ?? false,
        emailHint,
      },
    });

    let replyMessage: string;
    if (activated && licenseKey) {
      replyMessage =
        `✅ *Aktivasi MantraSkill berhasil!*\n\n🔑 License: *${licenseKey}*\n` +
        `Login: https://mantraskill.web.id\n\nSelamat belajar! 🚀`;
    } else if (licenseKey) {
      replyMessage =
        `✅ Pembayaran diterima!\n\n🔑 License: *${licenseKey}*\n` +
        `Daftar di https://mantraskill.web.id dengan email Anda.`;
    } else if (!matchedBy) {
      replyMessage =
        `Terima kasih bukti pembayarannya 🙏\n` +
        `Kami belum menemukan akun yang cocok. Mohon kirim *email pendaftaran* + nama lengkap.`;
    } else {
      replyMessage =
        `Bukti pembayaran diterima. Tim verifikasi dalam 1×24 jam.`;
    }

    if (phone) {
      await sendWhatsApp(normalizePhone(phone), replyMessage);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        activated,
        matchedBy,
        userEmail,
        licenseKey: licenseKey ?? null,
        replyMessage,
        expiresAt: expiresAt ?? null,
      }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[activate-by-proof]", err);
    return new Response(JSON.stringify({ ok: false, error: "Processing failed" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
