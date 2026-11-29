import type { BotConfig, Conversation, KeywordTrigger } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export type TriggerResult = {
  matched: boolean;
  action?: string;
  replyTemplate?: string;
  handoff?: boolean;
  delaySeconds?: number;
  tagName?: string;
  setModeOff?: boolean;
};

function matchKeywords(
  text: string,
  keywords: string[],
  mode: string
): boolean {
  const lower = text.toLowerCase().trim();
  if (mode === 'exact') {
    return keywords.some((kw) => lower === kw.toLowerCase().trim());
  }
  if (mode === 'all') {
    return keywords.every((kw) => lower.includes(kw.toLowerCase()));
  }
  return keywords.some((kw) => kw && lower.includes(kw.toLowerCase()));
}

export async function evaluateKeywordTriggers(body: string): Promise<TriggerResult> {
  const triggers = await prisma.keywordTrigger.findMany({
    where: { enabled: true },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
  });

  for (const trigger of triggers) {
    if (matchKeywords(body, trigger.keywords, trigger.matchMode)) {
      return triggerToResult(trigger);
    }
  }

  return { matched: false };
}

function triggerToResult(trigger: KeywordTrigger): TriggerResult {
  const base: TriggerResult = { matched: true, action: trigger.action };
  switch (trigger.action) {
    case 'auto_reply':
      return { ...base, replyTemplate: trigger.replyTemplate || undefined };
    case 'handoff':
      return { ...base, handoff: true };
    case 'set_mode_off':
      return { ...base, setModeOff: true };
    case 'set_mode_delay':
      return { ...base, delaySeconds: trigger.delaySeconds ?? 60 };
    case 'tag':
      return { ...base, tagName: trigger.tagName || undefined };
    default:
      return base;
  }
}

export function resolveAutomationMode(
  bot: BotConfig,
  conversation: Conversation
): 'auto' | 'off' | 'delay' {
  if (conversation.humanTakeover) return 'off';
  const mode =
    conversation.automationMode === 'inherit'
      ? bot.automationMode
      : conversation.automationMode;
  if (mode === 'off' || mode === 'auto' || mode === 'delay') return mode;
  return 'auto';
}

export function resolveDelaySeconds(bot: BotConfig, conversation: Conversation): number {
  if (conversation.delaySeconds > 0) return conversation.delaySeconds;
  return bot.automationDelaySec;
}
