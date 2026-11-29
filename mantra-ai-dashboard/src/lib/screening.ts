export type ScreeningConfig = {
  allowedJids: string[];
  blockedKeywords: string[];
  rateLimitPerMinute: number;
  timezone?: string;
  businessHoursStart?: string;
  businessHoursEnd?: string;
  outsideHoursReply?: string | null;
  rejectReply?: string | null;
  humanHandoffKeywords?: string[];
};

export type ScreenResult = {
  allowed: boolean;
  autoReply?: string;
  reason?: string;
};

const rateBuckets = new Map<string, number[]>();

export function screenMessage(
  jid: string,
  body: string,
  config: ScreeningConfig,
  opts?: { customerType?: string }
): ScreenResult {
  if (opts?.customerType === 'vip') {
    // VIP: skip business hours gate only
    const limit = config.rateLimitPerMinute || 10;
    const now = Date.now();
    const bucket = rateBuckets.get(jid) || [];
    const recent = bucket.filter((t) => now - t < 60_000);
    if (recent.length >= limit * 2) {
      return {
        allowed: false,
        reason: 'rate_limit',
        autoReply: 'Mohon tunggu sebentar sebelum mengirim pesan lagi.',
      };
    }
    recent.push(now);
    rateBuckets.set(jid, recent);
    return { allowed: true };
  }
  if (config.allowedJids.length > 0) {
    const phone = jid.replace(/@.+$/, '');
    const phoneJid = `${phone}@s.whatsapp.net`;
    const allowed = config.allowedJids.some(
      (entry) => entry === jid || entry === phoneJid || entry === phone
    );
    if (!allowed) {
      return {
        allowed: false,
        reason: 'not_allowlisted',
        autoReply: config.rejectReply || undefined,
      };
    }
  }

  const lower = body.toLowerCase();
  for (const kw of config.blockedKeywords || []) {
    if (kw && lower.includes(kw.toLowerCase())) {
      return {
        allowed: false,
        reason: 'blocked_keyword',
        autoReply: config.rejectReply || undefined,
      };
    }
  }

  const limit = config.rateLimitPerMinute || 10;
  const now = Date.now();
  const bucket = rateBuckets.get(jid) || [];
  const recent = bucket.filter((t) => now - t < 60_000);
  if (recent.length >= limit) {
    return {
      allowed: false,
      reason: 'rate_limit',
      autoReply: 'Mohon tunggu sebentar sebelum mengirim pesan lagi.',
    };
  }
  recent.push(now);
  rateBuckets.set(jid, recent);

  if (config.businessHoursStart && config.businessHoursEnd) {
    const nowLocal = new Date().toLocaleTimeString('en-GB', {
      timeZone: config.timezone || 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    if (nowLocal < config.businessHoursStart || nowLocal > config.businessHoursEnd) {
      return {
        allowed: true,
        autoReply:
          config.outsideHoursReply ||
          'Terima kasih! Kami akan membalas di jam kerja.',
      };
    }
  }

  return { allowed: true };
}
