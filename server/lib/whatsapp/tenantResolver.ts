import { prisma } from "../../auth.js";

export type TenantContext = {
  id: string;
  slug: string;
  name: string;
  siteUrl: string;
  brandName: string;
  gowaDeviceId: string | null;
  obsidianVaultPath: string | null;
  screeningConfigPath: string | null;
  webhookForwardUrl: string | null;
  webhookSecret: string | null;
};

export async function getTenantBySlug(slug: string): Promise<TenantContext | null> {
  const row = await prisma.whatsAppTenant.findFirst({
    where: { slug, active: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    siteUrl: row.siteUrl,
    brandName: row.brandName || row.name,
    gowaDeviceId: row.gowaDeviceId,
    obsidianVaultPath: row.obsidianVaultPath,
    screeningConfigPath: row.screeningConfigPath,
    webhookForwardUrl: row.webhookForwardUrl,
    webhookSecret: row.webhookSecret,
  };
}

export async function getDefaultTenant(): Promise<TenantContext | null> {
  const envSlug = process.env.DEFAULT_WHATSAPP_TENANT || process.env.WHATSAPP_TENANT_SLUG;
  if (envSlug) {
    const t = await getTenantBySlug(envSlug);
    if (t) return t;
  }
  const row = await prisma.whatsAppTenant.findFirst({
    where: { active: true },
    orderBy: { createdAt: "asc" },
  });
  if (!row) return null;
  return getTenantBySlug(row.slug);
}

export async function resolveTenant(
  slug?: string | null,
  deviceId?: string | null,
): Promise<TenantContext | null> {
  if (slug) {
    const bySlug = await getTenantBySlug(slug);
    if (bySlug) return bySlug;
  }
  if (deviceId) {
    const row = await prisma.whatsAppTenant.findFirst({
      where: { gowaDeviceId: deviceId, active: true },
    });
    if (row) return getTenantBySlug(row.slug);
  }
  return getDefaultTenant();
}

export async function ensureDefaultTenant(): Promise<TenantContext> {
  const existing = await getDefaultTenant();
  if (existing) return existing;

  const site = process.env.PUBLIC_SITE_URL || "https://mantraroom.my.id";
  const slug = process.env.DEFAULT_WHATSAPP_TENANT || "mantraroom";
  const vault =
    process.env.OBSIDIAN_VAULT_PATH ||
    process.env.OBSIDIAN_VAULT ||
    "/home/hermes/vaults/mantra-wiki";

  const row = await prisma.whatsAppTenant.upsert({
    where: { slug },
    create: {
      slug,
      name: "Mantra Forge",
      brandName: "Mantra Forge",
      siteUrl: site,
      obsidianVaultPath: vault,
      screeningConfigPath: process.env.WA_SCREENING_CONFIG || "/home/hermes/whatsapp/screening.json",
      webhookSecret: process.env.GOWA_WEBHOOK_SECRET || null,
    },
    update: {
      siteUrl: site,
      obsidianVaultPath: vault,
      active: true,
    },
  });

  return (await getTenantBySlug(row.slug))!;
}
