import type { BotConfig, Contact, Conversation } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { KbHit } from '@/lib/kb-search';
import { searchKnowledgeBase } from '@/lib/kb-search';

export type ResolvedMemoryConfig = {
  mode: 'working' | 'semantic' | 'hybrid' | 'episodic' | 'off';
  maxHistory: number;
  maxRagChunks: number;
  episodicEnabled: boolean;
  tokenBudgetDaily: number;
  contactBudgetDaily: number | null;
};

/** Rough token estimate: ~4 chars per token for Indonesian/English mix */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function resolveMemoryConfig(
  bot: BotConfig,
  contact?: Contact | null
): ResolvedMemoryConfig {
  const contactMode = contact?.memoryMode;
  let mode: ResolvedMemoryConfig['mode'] = bot.memoryMode as ResolvedMemoryConfig['mode'];

  if (contactMode && contactMode !== 'inherit') {
    mode = contactMode as ResolvedMemoryConfig['mode'];
  }

  return {
    mode,
    maxHistory: contact?.maxHistoryMessages ?? bot.maxHistoryMessages,
    maxRagChunks: bot.maxRagChunks,
    episodicEnabled: bot.episodicEnabled,
    tokenBudgetDaily: bot.tokenBudgetDaily,
    contactBudgetDaily: contact?.tokenBudgetDaily ?? null,
  };
}

export async function checkTokenBudget(
  contactId: string | null,
  bot: BotConfig,
  contact?: Contact | null,
  estimatedTokens = 0
): Promise<{ allowed: boolean; reason?: string }> {
  const mem = resolveMemoryConfig(bot, contact);
  const today = new Date().toISOString().slice(0, 10);

  const globalUsage = await prisma.tokenUsage.aggregate({
    where: { date: today },
    _sum: { totalTokens: true },
  });
  const globalTotal = globalUsage._sum.totalTokens ?? 0;
  if (globalTotal + estimatedTokens > mem.tokenBudgetDaily) {
    return { allowed: false, reason: 'global_token_budget_exceeded' };
  }

  if (contactId && mem.contactBudgetDaily) {
    const contactUsage = await prisma.tokenUsage.findUnique({
      where: { contactId_date: { contactId, date: today } },
    });
    const contactTotal = contactUsage?.totalTokens ?? 0;
    if (contactTotal + estimatedTokens > mem.contactBudgetDaily) {
      return { allowed: false, reason: 'contact_token_budget_exceeded' };
    }
  }

  return { allowed: true };
}

export async function recordTokenUsage(
  contactId: string,
  tokensIn: number,
  tokensOut: number
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const total = tokensIn + tokensOut;

  await prisma.tokenUsage.upsert({
    where: { contactId_date: { contactId, date: today } },
    create: { contactId, date: today, tokensIn, tokensOut, totalTokens: total },
    update: {
      tokensIn: { increment: tokensIn },
      tokensOut: { increment: tokensOut },
      totalTokens: { increment: total },
    },
  });
}

export type ConversationContext = {
  historyText: string;
  kbContext: string;
  kbHits: KbHit[];
  episodicSummary: string;
  tokensEstimated: number;
};

/**
 * Build AI context isolated to ONE conversation — never mixes JIDs.
 */
export async function buildConversationContext(
  conversationId: string,
  userMessage: string,
  bot: BotConfig,
  contact: Contact | null,
  conversation: Conversation | null
): Promise<ConversationContext> {
  const mem = resolveMemoryConfig(bot, contact);
  let historyText = '';
  let kbContext = '';
  let episodicSummary = '';

  if (mem.mode !== 'off' && mem.mode !== 'semantic') {
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: mem.maxHistory,
    });
    historyText = messages
      .reverse()
      .map((m) => {
        const who =
          m.senderType === 'customer' ? 'User' : m.senderType === 'human' ? 'Agent' : 'Assistant';
        return `${who}: ${m.body}`;
      })
      .join('\n');
  }

  let kbHits: KbHit[] = [];
  if (
    (mem.mode === 'semantic' || mem.mode === 'hybrid' || mem.mode === 'episodic') &&
    bot.ragEnabled
  ) {
    try {
      kbHits = await searchKnowledgeBase(
        userMessage,
        bot.similarityThreshold,
        mem.maxRagChunks
      );
      if (kbHits.length > 0) {
        kbContext = kbHits.map((h) => `[${h.title}]\n${h.content}`).join('\n\n');
      }
    } catch {
      // RAG optional
    }
  }

  if (mem.mode === 'episodic' && mem.episodicEnabled && conversation?.threadSummary) {
    episodicSummary = conversation.threadSummary;
  }

  const tokensEstimated =
    estimateTokens(historyText) +
    estimateTokens(kbContext) +
    estimateTokens(episodicSummary) +
    estimateTokens(userMessage);

  return { historyText, kbContext, kbHits, episodicSummary, tokensEstimated };
}

export function buildUserPrompt(
  historyText: string,
  userMessage: string,
  maxChars: number
): string {
  if (historyText) {
    return `${historyText}\n\nBalas pesan terakhir user dengan singkat (max ${maxChars} karakter).`;
  }
  return userMessage;
}
