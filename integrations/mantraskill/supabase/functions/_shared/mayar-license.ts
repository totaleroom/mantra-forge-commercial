import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type LicenseActivationResult = {
  ok: boolean;
  licenseKey?: string;
  expiresAt?: string;
  userId?: string;
  reason?: string;
};

/** Return next available license key for pre-registration payment (not marked used until register). */
export async function reserveLicenseKey(
  admin: SupabaseClient,
): Promise<LicenseActivationResult> {
  const { data: keyData, error: keyError } = await admin
    .from("license_keys")
    .select("*")
    .eq("status", "active")
    .is("used_by", null)
    .limit(1)
    .maybeSingle();

  if (keyError || !keyData) {
    return { ok: false, reason: "no_license_keys_available" };
  }

  const validityDays = keyData.validity_days ?? 90;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + validityDays);

  return {
    ok: true,
    licenseKey: keyData.key,
    expiresAt: expiresAt.toISOString(),
  };
}

/** Assign next available license key to a user profile (same logic as activate-user). */
export async function activateLicenseForUser(
  admin: SupabaseClient,
  userId: string,
  validityDaysOverride?: number,
): Promise<LicenseActivationResult> {
  const { data: keyData, error: keyError } = await admin
    .from("license_keys")
    .select("*")
    .eq("status", "active")
    .is("used_by", null)
    .limit(1)
    .maybeSingle();

  if (keyError || !keyData) {
    return { ok: false, reason: "no_license_keys_available" };
  }

  const validityDays = validityDaysOverride ?? keyData.validity_days ?? 90;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + validityDays);

  const { error: updateKeyErr } = await admin
    .from("license_keys")
    .update({ status: "used", used_by: userId })
    .eq("id", keyData.id);

  if (updateKeyErr) {
    return { ok: false, reason: updateKeyErr.message };
  }

  const { error: profileErr } = await admin
    .from("profiles")
    .update({
      license_key: keyData.key,
      license_expires_at: expiresAt.toISOString(),
    })
    .eq("user_id", userId);

  if (profileErr) {
    return { ok: false, reason: profileErr.message };
  }

  return {
    ok: true,
    licenseKey: keyData.key,
    expiresAt: expiresAt.toISOString(),
    userId,
  };
}

export function findUserIdByEmail(
  admin: SupabaseClient,
  email: string,
): Promise<string | null> {
  return admin.auth.admin
    .listUsers({ page: 1, perPage: 1000 })
    .then(({ data, error }) => {
      if (error || !data?.users) return null;
      const match = data.users.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase(),
      );
      return match?.id ?? null;
    });
}

export function isMantraskillProduct(data: Record<string, unknown>): boolean {
  const productId = Deno.env.get("MAYAR_MANTRASKILL_PRODUCT_ID")?.trim();
  if (productId && String(data.productId || "") === productId) return true;

  const name = String(data.productName || "").toLowerCase();
  if (name.includes("mantraskill") || name.includes("sprint 7")) return true;

  const extra = data.extraData as Record<string, unknown> | undefined;
  if (extra?.source === "mantraskill") return true;

  return false;
}

export function paymentNotifyMessage(
  licenseKey: string | undefined,
  expiresAt: string | undefined,
): string {
  const site = Deno.env.get("MANTRASKILL_SITE_URL") || "https://mantraskill.web.id";
  const expiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString("id-ID", { dateStyle: "long" })
    : "90 hari";

  let msg =
    `✅ *Pembayaran MantraSkill dikonfirmasi!*\n\n` +
    `Akses Sprint 7 Hari Anda aktif sampai *${expiry}*.\n`;

  if (licenseKey) {
    msg += `\n🔑 License key: *${licenseKey}*\n`;
    msg += `Daftar/login: ${site}\n`;
  } else {
    msg += `\nLogin ke ${site} — akun Anda sudah diaktivasi otomatis.\n`;
  }

  msg += `\nSelamat berkarier! 🚀`;
  return msg;
}
