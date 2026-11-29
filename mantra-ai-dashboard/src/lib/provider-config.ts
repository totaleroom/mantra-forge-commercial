import type { BotConfig } from '@prisma/client';
import {
  DEF_PROVIDER_CFG,
  type ProviderRuntimeConfig,
  effectiveModel,
  PMAP,
} from '@/data/providers';
import { decryptJson, encryptJson, maskApiKey } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';

export type PublicProviderState = ProviderRuntimeConfig & {
  apiKeyMasked: string;
  effectiveModel: string;
  activeProviderName: string;
};

export async function getProviderConfig(): Promise<ProviderRuntimeConfig> {
  const bot = await prisma.botConfig.findUnique({ where: { id: 'default' } });
  if (!bot) {
    return { ...DEF_PROVIDER_CFG };
  }

  const base: ProviderRuntimeConfig = {
    ...DEF_PROVIDER_CFG,
    providerId: bot.providerId,
    model: bot.providerModel,
    customBase: bot.customBase || '',
    customModel: bot.customModel || '',
  };

  if (!bot.providerConfigEnc) {
    return base;
  }

  try {
    const stored = decryptJson<Partial<ProviderRuntimeConfig>>(bot.providerConfigEnc);
    return {
      ...base,
      ...stored,
      providerId: bot.providerId,
      model: bot.providerModel,
      customBase: bot.customBase || stored.customBase || '',
      customModel: bot.customModel || stored.customModel || '',
      apiKey: stored.providerKeys?.[bot.providerId] || stored.apiKey || '',
    };
  } catch {
    return base;
  }
}

export function toPublicProviderState(cfg: ProviderRuntimeConfig): PublicProviderState {
  const activeKey = cfg.apiKey || cfg.providerKeys[cfg.providerId] || '';
  return {
    ...cfg,
    apiKey: '',
    providerKeys: Object.fromEntries(
      Object.entries(cfg.providerKeys).map(([k, v]) => [k, maskApiKey(v)])
    ),
    apiKeyMasked: maskApiKey(activeKey),
    effectiveModel: effectiveModel(cfg),
    activeProviderName: PMAP[cfg.providerId]?.name || cfg.providerId,
  };
}

export async function saveProviderConfig(
  patch: Partial<ProviderRuntimeConfig> & {
    providerId?: string;
    model?: string;
    customBase?: string;
    customModel?: string;
  }
): Promise<PublicProviderState> {
  const current = await getProviderConfig();
  const next: ProviderRuntimeConfig = {
    ...current,
    ...patch,
    providerKeys: { ...current.providerKeys, ...(patch.providerKeys || {}) },
    providerModels: { ...current.providerModels, ...(patch.providerModels || {}) },
    providerCustomModels: {
      ...current.providerCustomModels,
      ...(patch.providerCustomModels || {}),
    },
    providerBases: { ...current.providerBases, ...(patch.providerBases || {}) },
    providerFetchedModels: {
      ...current.providerFetchedModels,
      ...(patch.providerFetchedModels || {}),
    },
  };

  if (patch.apiKey !== undefined && patch.apiKey) {
    next.providerKeys[next.providerId] = patch.apiKey;
    next.apiKey = patch.apiKey;
  } else {
    next.apiKey = next.providerKeys[next.providerId] || next.apiKey;
  }

  if (patch.model) {
    next.providerModels[next.providerId] = patch.model;
  }

  const secrets: ProviderRuntimeConfig = {
    ...next,
    apiKey: next.providerKeys[next.providerId] || next.apiKey,
  };

  await prisma.botConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      providerId: secrets.providerId,
      providerModel: secrets.model,
      customBase: secrets.customBase || null,
      customModel: secrets.customModel || null,
      providerConfigEnc: encryptJson(secrets),
    },
    update: {
      providerId: secrets.providerId,
      providerModel: secrets.model,
      customBase: secrets.customBase || null,
      customModel: secrets.customModel || null,
      providerConfigEnc: encryptJson(secrets),
    },
  });

  return toPublicProviderState({ ...secrets, apiKey: '' });
}

export async function getActiveApiKey(bot: BotConfig): Promise<string> {
  const cfg = await getProviderConfig();
  return cfg.providerKeys[bot.providerId] || cfg.apiKey || '';
}

export { effectiveModel };
