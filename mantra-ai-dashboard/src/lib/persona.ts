import type { BotConfig, Contact } from '@prisma/client';
import { PERSONA_PRESETS } from '@/data/persona-presets';

export function resolvePersona(config: BotConfig, contact?: Contact | null): string {
  if (contact?.personaOverride?.trim()) {
    return contact.personaOverride.trim();
  }
  if (config.personaPreset && config.personaPreset !== 'custom') {
    const preset = PERSONA_PRESETS[config.personaPreset as keyof typeof PERSONA_PRESETS];
    if (preset) return preset.persona;
  }
  return config.persona;
}

export function buildSystemPrompt(
  config: BotConfig,
  opts?: {
    kbContext?: string;
    episodicSummary?: string;
    contact?: Contact | null;
  }
): string {
  const persona = resolvePersona(config, opts?.contact);
  const parts = [
    `Nama: ${config.displayName}`,
    persona,
    'Aturan: Jawab singkat untuk WhatsApp. Jangan mengarang harga atau kebijakan di luar konteks.',
  ];

  if (opts?.contact?.customerType === 'vip') {
    parts.push('Pelanggan ini adalah VIP — berikan prioritas dan layanan ekstra.');
  }
  if (opts?.contact?.tags?.length) {
    parts.push(`Tag pelanggan: ${opts.contact.tags.join(', ')}`);
  }
  if (opts?.episodicSummary) {
    parts.push('RINGKASAN PERCAKAPAN SEBELUMNYA:', opts.episodicSummary);
  }
  if (opts?.kbContext) {
    parts.push('KONTEKS KNOWLEDGE BASE:', opts.kbContext);
  }
  if (config.fallbackReply) {
    parts.push(`Jika tidak yakin, katakan: ${config.fallbackReply}`);
  }
  return parts.join('\n\n');
}
