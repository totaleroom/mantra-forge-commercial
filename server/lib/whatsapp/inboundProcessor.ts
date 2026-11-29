import fs from "fs";
import path from "path";
import { prisma } from "../../auth.js";
import { isSafeUrl } from "../urlGuard.js";
import { findContactByJid } from "./notifications.js";
import { getWhatsAppProvider } from "./gowaProvider.js";
import { jidToPhone } from "./types.js";
import type { TenantContext } from "./tenantResolver.js";

export type ScreeningConfig = {
  allowed_jids: string[];
  blocked_keywords: string[];
  rate_limit_per_minute: number;
  business_hours?: { tz: string; start: string; end: string };
  outside_hours_reply?: string | null;
  reject_reply?: string | null;
  human_handoff_keywords?: string[];
  schedule_unmatched?: boolean;
};

const DEFAULT_SCREENING: ScreeningConfig = {
  allowed_jids: [],
  blocked_keywords: ["crypto", "pinjaman cepat"],
  rate_limit_per_minute: 10,
  schedule_unmatched: true,
};

const rateBuckets = new Map<string, number[]>();

function loadScreeningConfig(tenant?: TenantContext | null): ScreeningConfig {
  const configPath =
    tenant?.screeningConfigPath ||
    process.env.WA_SCREENING_CONFIG ||
    "/home/hermes/whatsapp/screening.json";
  try {
    if (fs.existsSync(configPath)) {
      return { ...DEFAULT_SCREENING, ...JSON.parse(fs.readFileSync(configPath, "utf-8")) };
    }
  } catch {
    /* use defaults */
  }
  return DEFAULT_SCREENING;
}

function isWithinBusinessHours(cfg: ScreeningConfig): boolean {
  const bh = cfg.business_hours;
  if (!bh?.start || !bh?.end) return true;
  const now = new Date().toLocaleTimeString("en-GB", {
    timeZone: bh.tz || "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return bh.start <= now && now <= bh.end;
}

export function screenInbound(
  jid: string,
  body: string,
  tenant?: TenantContext | null,
): {
  allowed: boolean;
  autoReply?: string;
  reason?: string;
} {
  const cfg = loadScreeningConfig(tenant);
  const allowed = cfg.allowed_jids || [];

  if (allowed.length > 0) {
    const phone = jidToPhone(jid);
    const phoneJid = `${phone}@s.whatsapp.net`;
    if (!allowed.includes(jid) && !allowed.includes(phoneJid) && !allowed.includes(phone)) {
      return { allowed: false, reason: "not_allowlisted", autoReply: cfg.reject_reply || undefined };
    }
  }

  const lower = body.toLowerCase();
  for (const kw of cfg.blocked_keywords || []) {
    if (kw && lower.includes(kw.toLowerCase())) {
      return { allowed: false, reason: "blocked_keyword", autoReply: cfg.reject_reply || undefined };
    }
  }

  const limit = cfg.rate_limit_per_minute || 10;
  const bucketKey = `${tenant?.slug || "default"}:${jid}`;
  const now = Date.now();
  const bucket = rateBuckets.get(bucketKey) || [];
  const recent = bucket.filter((t) => now - t < 60_000);
  if (recent.length >= limit) {
    return {
      allowed: false,
      reason: "rate_limit",
      autoReply: "Mohon tunggu sebentar sebelum mengirim pesan lagi.",
    };
  }
  recent.push(now);
  rateBuckets.set(bucketKey, recent);

  if (!isWithinBusinessHours(cfg) && cfg.outside_hours_reply) {
    return { allowed: true, autoReply: cfg.outside_hours_reply };
  }

  return { allowed: true };
}

function vaultRoot(tenant?: TenantContext | null): string | null {
  const root =
    tenant?.obsidianVaultPath ||
    process.env.OBSIDIAN_VAULT_PATH ||
    process.env.OBSIDIAN_VAULT;
  return root && fs.existsSync(root) ? root : null;
}

export function scheduleToObsidian(
  jid: string,
  body: string,
  tenant: TenantContext,
  workspaceId?: string | null,
): string | null {
  const root = vaultRoot(tenant);
  if (!root) return null;

  const scheduleDir = path.join(root, "WhatsApp", tenant.slug, "Schedule");
  fs.mkdirSync(scheduleDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const phone = jidToPhone(jid);
  const filename = `${stamp}_${phone}.md`;
  const filePath = path.join(scheduleDir, filename);

  const content = `---
type: whatsapp-inbound
tenant: ${tenant.slug}
jid: ${jid}
phone: ${phone}
workspaceId: ${workspaceId || "unmatched"}
status: pending
created: ${new Date().toISOString()}
tags: [whatsapp, inbound, schedule, ${tenant.slug}]
---

# [${tenant.brandName}] Chat masuk — ${phone}

**Pesan:**
> ${body.replace(/\n/g, "\n> ")}

## Tindakan agent
- [ ] Balas via GOWA / Hermes
- [ ] Update status ke \`replied\` setelah selesai

## Konteks RAG
- Cek \`WhatsApp/${tenant.slug}/FAQ.md\`
- \`uteke_recall\` tags \`whatsapp,${tenant.slug}\`
`;

  fs.writeFileSync(filePath, content, "utf-8");
  return `WhatsApp/${tenant.slug}/Schedule/${filename}`;
}

export async function forwardToExternalTenant(
  tenant: TenantContext,
  rawBody: string,
  signature: string | undefined,
): Promise<boolean> {
  if (!tenant.webhookForwardUrl) return false;
  if (!isSafeUrl(tenant.webhookForwardUrl)) {
    console.error(`[WhatsApp] Blocked unsafe forward URL for tenant ${tenant.slug}`);
    return false;
  }
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-WhatsApp-Tenant": tenant.slug,
    };
    if (signature) headers["X-Hub-Signature-256"] = signature;
    const res = await fetch(tenant.webhookForwardUrl, {
      method: "POST",
      headers,
      body: rawBody,
    });
    return res.ok;
  } catch (err) {
    console.error(`[WhatsApp] Forward to ${tenant.slug} failed:`, err);
    return false;
  }
}

export async function processInboundMessage(
  jid: string,
  body: string,
  tenant: TenantContext,
  deviceId?: string,
): Promise<{ status: string; obsidianPath?: string; reply?: string; tenant: string }> {
  const screen = screenInbound(jid, body, tenant);
  if (!screen.allowed) {
    await prisma.whatsAppInbound.create({
      data: {
        tenantId: tenant.id,
        jid,
        body,
        status: "ignored",
        metadata: JSON.stringify({ reason: screen.reason, tenant: tenant.slug }),
      },
    });
    if (screen.autoReply && getWhatsAppProvider().isConfigured()) {
      await getWhatsAppProvider().sendText(jidToPhone(jid), screen.autoReply, deviceId);
    }
    return { status: "ignored", reply: screen.autoReply, tenant: tenant.slug };
  }

  if (screen.autoReply) {
    await getWhatsAppProvider().sendText(jidToPhone(jid), screen.autoReply, deviceId);
    return { status: "outside_hours", reply: screen.autoReply, tenant: tenant.slug };
  }

  const contact = await findContactByJid(jid, tenant.id);
  const workspaceId = contact?.workspaceId ?? null;
  const obsidianPath = scheduleToObsidian(jid, body, tenant, workspaceId);

  const row = await prisma.whatsAppInbound.create({
    data: {
      tenantId: tenant.id,
      jid,
      body,
      workspaceId,
      status: obsidianPath ? "scheduled" : "pending",
      obsidianPath,
      scheduledAt: new Date(),
      metadata: JSON.stringify({ deviceId, contactId: contact?.id, tenant: tenant.slug }),
    },
  });

  let reply: string | undefined;
  if (contact && getWhatsAppProvider().isConfigured()) {
    reply = `Terima kasih! Pesan Anda sudah kami terima dan akan diproses oleh tim ${tenant.brandName}. (Ref: ${row.id.slice(0, 8)})`;
    await getWhatsAppProvider().sendText(contact.phone, reply, deviceId);
  }

  return {
    status: row.status,
    obsidianPath: obsidianPath || undefined,
    reply,
    tenant: tenant.slug,
  };
}
