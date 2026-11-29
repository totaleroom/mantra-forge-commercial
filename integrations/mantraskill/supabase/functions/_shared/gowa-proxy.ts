/** Timing-safe string compare (GoWA webhook HMAC). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

export async function verifyWebhookSignature(
  rawBody: string,
  signature: string | undefined,
  secret: string,
): Promise<boolean> {
  if (!secret || !signature) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const received = signature.replace(/^sha256=/, "").trim();
  return timingSafeEqual(expected, received);
}

export function jidToPhone(jid: string): string {
  return jid.replace(/@.*$/, "").replace(/\D/g, "");
}

export function extractInbound(payload: Record<string, unknown>): {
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

/** Outbound via shared Mantra Forge GOWA bridge (tenant mantraskill). */
export async function sendWhatsApp(
  phone: string,
  message: string,
): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = (Deno.env.get("MANTRA_FORGE_API_URL") || "").replace(/\/$/, "");
  const token = Deno.env.get("HERMES_INTERNAL_TOKEN") || "";
  if (!baseUrl || !token) {
    console.warn("[gowa-proxy] MANTRA_FORGE_API_URL or HERMES_INTERNAL_TOKEN missing");
    return { ok: false, error: "GOWA proxy not configured" };
  }

  const digits = phone.replace(/\D/g, "");
  const res = await fetch(`${baseUrl}/api/whatsapp/send`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hermes-token": token,
    },
    body: JSON.stringify({
      phone: digits,
      message,
      tenantSlug: "mantraskill",
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false, error: `send HTTP ${res.status}: ${text.slice(0, 200)}` };
  }
  return { ok: true };
}

const CS_REPLIES: { keywords: string[]; reply: string }[] = [
  {
    keywords: ["harga", "berapa", "biaya", "price"],
    reply:
      "💰 MantraSkill Sprint 7 Hari: *IDR 148.000* untuk akses penuh 90 hari.\n\nCheckout: https://lynk.id/mantraskill/nq8nl6nk14pl/checkout\n(Segera migrasi ke Mayar.id — link akan diupdate)",
  },
  {
    keywords: ["aktivasi", "license", "lisensi", "kode", "key"],
    reply:
      "🔑 Setelah bayar:\n1. Daftar di https://mantraskill.web.id\n2. Masukkan license key di form registrasi\n3. Verifikasi email\n\nBelum dapat key? Kirim bukti transfer + email pendaftaran ke sini.",
  },
  {
    keywords: ["bantuan", "help", "cs", "admin"],
    reply:
      "Halo! Tim MantraSkill siap bantu. Ceritakan kendala Anda (aktivasi, login, modul, atau CV Builder). Kami balas secepatnya 🙏",
  },
  {
    keywords: ["refund", "batal", "komplain"],
    reply:
      "Untuk refund/komplain, kirim: (1) email akun, (2) tanggal bayar, (3) alasan. Tim review dalam 1×24 jam kerja.",
  },
];

export function routeCsReply(body: string): string {
  const lower = body.toLowerCase();
  for (const rule of CS_REPLIES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.reply;
    }
  }
  const site = Deno.env.get("MANTRASKILL_SITE_URL") || "https://mantraskill.web.id";
  return (
    `Terima kasih sudah menghubungi *MantraSkill*! 👋\n\n` +
    `Pesan Anda sudah dicatat. Untuk info cepat:\n` +
    `• Harga & daftar: ${site}\n` +
    `• Ketik *harga*, *aktivasi*, atau *bantuan*\n\n` +
    `Tim kami akan membalas segera.`
  );
}
