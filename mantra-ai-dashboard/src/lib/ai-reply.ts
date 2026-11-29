import type { BotConfig, Contact, Conversation, WhatsAppInbound } from '@prisma/client';
import { queryLlm } from '@/lib/ai-proxy';
import { sendText } from '@/lib/gowa';
import { buildSystemPrompt } from '@/lib/persona';
import { getProviderConfig } from '@/lib/provider-config';
import {
  evaluateKeywordTriggers,
  resolveAutomationMode,
  resolveDelaySeconds,
} from '@/lib/automation';
import { addOutboundMessage } from '@/lib/conversations';
import {
  buildConversationContext,
  buildUserPrompt,
  checkTokenBudget,
  estimateTokens,
  recordTokenUsage,
  resolveMemoryConfig,
} from '@/lib/memory';
import { prisma } from '@/lib/prisma';
import { jidToPhone } from '@/lib/utils';
import { maybeUpdateThreadSummary } from '@/lib/episodic';
import { scheduleNoReplyFollowUp } from '@/lib/follow-up';
import { trackEvent } from '@/lib/analytics';

export type ProcessResult = {
  reply: string;
  status: string;
  scheduled?: boolean;
  scheduledAt?: string;
};

export async function processInboundReply(
  inbound: WhatsAppInbound,
  config: BotConfig,
  conversation?: Conversation | null
): Promise<ProcessResult> {
  const conv =
    conversation ||
    (await prisma.conversation.findUnique({ where: { jid: inbound.jid } }));

  const contact = inbound.contactId
    ? await prisma.contact.findUnique({ where: { id: inbound.contactId } })
    : conv
      ? await prisma.contact.findUnique({ where: { id: conv.contactId } })
      : null;

  if (contact?.customerType === 'blocked') {
    await prisma.whatsAppInbound.update({
      where: { id: inbound.id },
      data: { status: 'ignored' },
    });
    return { reply: '', status: 'ignored' };
  }

  const mode = conv ? resolveAutomationMode(config, conv) : (config.automationMode as 'auto' | 'off' | 'delay');

  if (mode === 'off' || conv?.humanTakeover) {
    await prisma.whatsAppInbound.update({
      where: { id: inbound.id },
      data: { status: 'handoff' },
    });
    return { reply: '', status: 'handoff' };
  }

  const trigger = await evaluateKeywordTriggers(inbound.body);
  if (trigger.matched) {
    if (trigger.handoff || trigger.setModeOff) {
      if (conv) {
        await prisma.conversation.update({
          where: { id: conv.id },
          data: { humanTakeover: true },
        });
      }
      await prisma.whatsAppInbound.update({
        where: { id: inbound.id },
        data: { status: 'handoff' },
      });
      return { reply: '', status: 'handoff' };
    }
    if (trigger.replyTemplate) {
      return await sendReply(inbound, config, conv, trigger.replyTemplate, undefined, contact);
    }
    if (trigger.delaySeconds && conv) {
      const scheduledAt = new Date(Date.now() + trigger.delaySeconds * 1000);
      await prisma.whatsAppInbound.update({
        where: { id: inbound.id },
        data: { status: 'scheduled', metadata: { scheduledAt: scheduledAt.toISOString() } },
      });
      return {
        reply: '',
        status: 'scheduled',
        scheduled: true,
        scheduledAt: scheduledAt.toISOString(),
      };
    }
  }

  if (isHandoff(inbound.body, config.handoffKeywords)) {
    if (conv) {
      await prisma.conversation.update({
        where: { id: conv.id },
        data: { humanTakeover: true },
      });
    }
    const reply = 'Baik, saya hubungkan ke tim kami. Mohon tunggu sebentar.';
    return sendReply(inbound, config, conv, reply, 'handoff', contact);
  }

  if (mode === 'delay') {
    const delaySec = conv ? resolveDelaySeconds(config, conv) : config.automationDelaySec;
    const scheduledAt = new Date(Date.now() + delaySec * 1000);
    await prisma.whatsAppInbound.update({
      where: { id: inbound.id },
      data: {
        status: 'scheduled',
        metadata: { scheduledAt: scheduledAt.toISOString(), mode: 'delay' },
      },
    });
    return {
      reply: '',
      status: 'scheduled',
      scheduled: true,
      scheduledAt: scheduledAt.toISOString(),
    };
  }

  if (!config.aiEnabled) {
    return {
      reply: config.fallbackReply || 'Tim kami akan segera membalas.',
      status: 'handoff',
    };
  }

  const mem = resolveMemoryConfig(config, contact);
  if (mem.mode === 'off') {
    return {
      reply: config.fallbackReply || 'Tim kami akan segera membalas.',
      status: 'handoff',
    };
  }

  if (!conv) {
    return {
      reply: config.fallbackReply || 'Terima kasih, tim kami akan membalas segera.',
      status: 'handoff',
    };
  }

  const started = Date.now();
  const ctx = await buildConversationContext(
    conv.id,
    inbound.body,
    config,
    contact,
    conv
  );

  const budget = await checkTokenBudget(
    contact?.id ?? null,
    config,
    contact,
    ctx.tokensEstimated + config.maxOutputTokens
  );
  if (!budget.allowed) {
    const reply =
      config.fallbackReply || 'Tim kami akan membalas segera. Mohon tunggu ya.';
    return sendReply(inbound, config, conv, reply, 'handoff', contact);
  }

  if (config.ragEnabled && ctx.kbHits.length === 0 && mem.mode !== 'working') {
    const handoffTh = config.ragHandoffThreshold ?? 0.55;
    if (handoffTh > 0) {
      const reply =
        config.fallbackReply || 'Saya perlu cek ke tim kami dulu. Mohon tunggu sebentar ya.';
      return sendReply(inbound, config, conv, reply, 'handoff', contact);
    }
  }

  const bestSim = ctx.kbHits[0]?.similarity ?? 0;
  if (config.ragEnabled && ctx.kbHits.length > 0 && bestSim < (config.ragHandoffThreshold ?? 0.55)) {
    const reply =
      config.fallbackReply || 'Saya perlu konfirmasi ke tim dulu. Mohon tunggu sebentar ya.';
    return sendReply(inbound, config, conv, reply, 'handoff', contact);
  }

  const system = buildSystemPrompt(config, {
    kbContext: ctx.kbContext || undefined,
    episodicSummary: ctx.episodicSummary || undefined,
    contact,
  });
  const userPrompt = buildUserPrompt(ctx.historyText, inbound.body, config.maxReplyLength);

  let reply: string;
  const tokensIn = estimateTokens(system + userPrompt);
  try {
    const providerCfg = await getProviderConfig();
    reply = await queryLlm({
      providerCfg,
      systemPrompt: system,
      userPrompt,
      maxTokens: config.maxOutputTokens,
      temperature: config.temperature,
    });
  } catch (err) {
    if (ctx.kbContext) {
      reply = ctx.kbContext.slice(0, config.maxReplyLength);
    } else {
      reply =
        config.fallbackReply ||
        config.greeting ||
        'Terima kasih, tim kami akan membalas segera.';
    }
    if (err instanceof Error) {
      console.error('[ai-reply]', err.message);
    }
  }

  const trimmed = reply.slice(0, config.maxReplyLength);
  let finalReply = trimmed;
  if (config.citeSourcesEnabled && ctx.kbHits.length > 0) {
    const cite = ctx.kbHits
      .slice(0, 2)
      .map((h) => `(${h.title})`)
      .join(' ');
    if (!trimmed.includes(cite)) {
      finalReply = `${trimmed}\n\n— ${cite}`;
    }
  }

  const tokensOut = estimateTokens(finalReply);
  if (contact?.id) {
    await recordTokenUsage(contact.id, tokensIn, tokensOut);
  }

  const elapsed = Date.now() - started;
  void trackEvent('response_time_ms', elapsed, contact?.id);
  void maybeUpdateThreadSummary(conv.id, config.summaryEveryMessages ?? 12);

  if (contact?.id) {
    const lead = await prisma.lead.findFirst({
      where: { contactId: contact.id },
      orderBy: { createdAt: 'desc' },
    });
    if (lead) {
      void scheduleNoReplyFollowUp(
        contact.id,
        lead.id,
        config.followUpDelayHours ?? 24,
        config.fallbackReply || 'Halo! Ada yang bisa kami bantu lagi?'
      );
    }
  }

  return sendReply(inbound, config, conv, finalReply, undefined, contact);
}

async function sendReply(
  inbound: WhatsAppInbound,
  config: BotConfig,
  conv: Conversation | null | undefined,
  reply: string,
  forceStatus?: string,
  contact?: Contact | null
): Promise<ProcessResult> {
  const phone = jidToPhone(inbound.jid);
  const sent = await sendText(phone, reply);
  const status = forceStatus || (sent.ok ? 'replied' : 'failed');

  await prisma.whatsAppInbound.update({
    where: { id: inbound.id },
    data: { status, reply },
  });

  if (conv) {
    await addOutboundMessage({
      conversationId: conv.id,
      body: reply,
      senderType: forceStatus === 'handoff' ? 'ai' : 'ai',
      status: sent.ok ? 'sent' : 'failed',
    });
  }

  if (contact?.id && contact.customerType === 'new') {
    await prisma.contact.update({
      where: { id: contact.id },
      data: { customerType: 'returning' },
    });
  }

  return { reply, status };
}

function isHandoff(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((kw) => kw && lower.includes(kw.toLowerCase()));
}

export async function processScheduledInbounds(): Promise<number> {
  const pending = await prisma.whatsAppInbound.findMany({
    where: { status: 'scheduled' },
    take: 20,
  });
  const config = await prisma.botConfig.findUnique({ where: { id: 'default' } });
  if (!config) return 0;

  let processed = 0;
  for (const inbound of pending) {
    const meta = (inbound.metadata || {}) as { scheduledAt?: string };
    if (meta.scheduledAt && new Date(meta.scheduledAt) > new Date()) continue;

    await prisma.whatsAppInbound.update({
      where: { id: inbound.id },
      data: { status: 'pending' },
    });
    const conv = await prisma.conversation.findUnique({ where: { jid: inbound.jid } });
    await processInboundReply(inbound, config, conv);
    processed++;
  }
  return processed;
}
