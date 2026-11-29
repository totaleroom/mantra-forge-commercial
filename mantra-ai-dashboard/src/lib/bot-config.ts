import type { BotConfig } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { ScreeningConfig } from '@/lib/screening';

const DEFAULTS = {
  displayName: 'Asisten',
  persona:
    'Kamu adalah asisten penjualan ramah untuk bisnis Indonesia. Jawab singkat, jelas, dan dalam Bahasa Indonesia.',
  personaPreset: 'sales',
  greeting: 'Halo! Ada yang bisa saya bantu?',
  outsideHoursReply:
    'Terima kasih sudah menghubungi kami. Tim kami aktif pukul 09:00–21:00 WIB dan akan membalas segera.',
  fallbackReply: 'Maaf, saya perlu cek ke tim dulu. Mohon tunggu sebentar ya.',
  rejectReply: 'Maaf, pesan Anda tidak dapat diproses.',
  handoffKeywords: ['human', 'cs', 'orang', 'admin'],
  blockedKeywords: ['crypto', 'pinjaman cepat'],
  allowedJids: [] as string[],
  rateLimitPerMinute: 10,
  timezone: 'Asia/Jakarta',
  businessHoursStart: '09:00',
  businessHoursEnd: '21:00',
  maxReplyLength: 500,
  maxOutputTokens: 300,
  memoryMode: 'hybrid',
  maxHistoryMessages: 8,
  maxRagChunks: 3,
  episodicEnabled: true,
  tokenBudgetDaily: 50000,
  ragEnabled: true,
  similarityThreshold: 0.75,
  aiEnabled: true,
  automationMode: 'auto',
  automationDelaySec: 30,
  providerId: 'openai',
  providerModel: 'gpt-4o-mini',
  temperature: 0.5,
  ragHandoffThreshold: 0.55,
  citeSourcesEnabled: true,
  qualifiedScoreThreshold: 50,
  proposalScoreThreshold: 75,
  followUpDelayHours: 24,
  summaryEveryMessages: 12,
};

export async function getBotConfig(): Promise<BotConfig> {
  const existing = await prisma.botConfig.findUnique({ where: { id: 'default' } });
  if (existing) {
    return existing;
  }
  return prisma.botConfig.create({
    data: { id: 'default', ...DEFAULTS },
  });
}

export function botConfigToScreening(config: BotConfig): ScreeningConfig {
  return {
    allowedJids: config.allowedJids,
    blockedKeywords: config.blockedKeywords,
    rateLimitPerMinute: config.rateLimitPerMinute,
    timezone: config.timezone,
    businessHoursStart: config.businessHoursStart,
    businessHoursEnd: config.businessHoursEnd,
    outsideHoursReply: config.outsideHoursReply,
    rejectReply: config.rejectReply,
    humanHandoffKeywords: config.handoffKeywords,
  };
}

export { DEFAULTS as BOT_CONFIG_DEFAULTS };
