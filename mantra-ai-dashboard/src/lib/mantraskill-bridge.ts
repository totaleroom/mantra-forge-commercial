/**
 * Bridge to MantraSkill (Lovable/Supabase) for payment-proof activation.
 */

const SUPABASE_URL = process.env.MANTRASKILL_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.MANTRASKILL_SUPABASE_SERVICE_KEY || '';
const ACTIVATE_URL =
  process.env.MANTRASKILL_ACTIVATE_URL ||
  (SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/activate-by-proof` : '');

export type PaymentProofInput = {
  phone: string;
  jid: string;
  body: string;
  hasImage?: boolean;
  imageCaption?: string;
};

export type PaymentProofResult = {
  ok: boolean;
  activated?: boolean;
  matchedBy?: 'phone' | 'email' | 'name' | null;
  userEmail?: string | null;
  licenseKey?: string | null;
  replyMessage?: string;
  reason?: string;
};

const PROOF_KEYWORDS = [
  'bukti',
  'transfer',
  'pembayaran',
  'sudah bayar',
  'konfirmasi',
  'payment',
  'paid',
  'screenshot',
  'ss',
];

export function looksLikePaymentProof(body: string, hasImage = false): boolean {
  if (hasImage) return true;
  const lower = body.toLowerCase();
  return PROOF_KEYWORDS.some((kw) => lower.includes(kw));
}

export function extractEmailFromText(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0].toLowerCase() : null;
}

export function extractNameHint(text: string): string | null {
  const patterns = [
    /nama\s*[:\-]?\s*([a-zA-Z\s'.]{3,40})/i,
    /atas nama\s+([a-zA-Z\s'.]{3,40})/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

export async function activatePaymentProof(
  input: PaymentProofInput
): Promise<PaymentProofResult> {
  if (!ACTIVATE_URL || !SUPABASE_SERVICE_KEY) {
    return {
      ok: false,
      reason: 'mantraskill_not_configured',
      replyMessage:
        'Terima kasih bukti pembayarannya. Tim kami akan verifikasi manual dalam 1×24 jam. Mohon sertakan email pendaftaran jika belum.',
    };
  }

  try {
    const res = await fetch(ACTIVATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
      body: JSON.stringify({
        phone: input.phone,
        jid: input.jid,
        body: input.body,
        hasImage: input.hasImage ?? false,
        imageCaption: input.imageCaption,
        emailHint: extractEmailFromText(input.body),
        nameHint: extractNameHint(input.body),
      }),
    });

    const data = (await res.json()) as PaymentProofResult & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        reason: data.reason || data.error || `http_${res.status}`,
        replyMessage:
          data.replyMessage ||
          'Bukti pembayaran diterima. Tim sedang verifikasi — mohon tunggu konfirmasi aktivasi.',
      };
    }
    return data;
  } catch (err) {
    console.error('[mantraskill-bridge] activate error:', err);
    return {
      ok: false,
      reason: 'bridge_error',
      replyMessage:
        'Bukti pembayaran diterima. Tim akan verifikasi segera. Pastikan email pendaftaran sudah benar.',
    };
  }
}

export function defaultProofReply(result: PaymentProofResult): string {
  if (result.replyMessage) return result.replyMessage;
  if (result.activated && result.licenseKey) {
    return (
      `✅ *Aktivasi MantraSkill berhasil!*\n\n` +
      `🔑 License key: *${result.licenseKey}*\n` +
      `Login: https://mantraskill.web.id\n\n` +
      `Selamat belajar! 🚀`
    );
  }
  if (result.activated) {
    return (
      `✅ Akun MantraSkill Anda sudah diaktivasi!\n` +
      `Silakan login di https://mantraskill.web.id`
    );
  }
  return (
    `Terima kasih bukti pembayarannya 🙏\n` +
    `Tim verifikasi dalam 1×24 jam. Pastikan email/nomor WA sama dengan saat daftar.`
  );
}
