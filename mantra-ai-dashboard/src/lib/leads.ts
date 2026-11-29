import type { BotConfig } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const SCORE_KEYWORDS: Record<string, number> = {
  harga: 10,
  price: 10,
  beli: 15,
  order: 15,
  pesan: 12,
  booking: 12,
  promo: 8,
  diskon: 8,
  urgent: 20,
  segera: 15,
};

export async function ensureLeadForContact(
  contact: { id: string; source: string },
  firstMessage?: string
): Promise<string> {
  const existing = await prisma.lead.findFirst({
    where: { contactId: contact.id },
    orderBy: { createdAt: 'desc' },
  });
  if (existing) return existing.id;

  const lead = await prisma.lead.create({
    data: {
      contactId: contact.id,
      pipelineStage: 'new',
      leadScore: scoreMessage(firstMessage || ''),
      source: contact.source,
      firstMessage: firstMessage?.slice(0, 2000),
    },
  });
  return lead.id;
}

export function scoreMessage(text: string): number {
  const lower = text.toLowerCase();
  let score = 5;
  for (const [kw, pts] of Object.entries(SCORE_KEYWORDS)) {
    if (lower.includes(kw)) score += pts;
  }
  return Math.min(100, score);
}

export async function bumpLeadScore(
  contactId: string,
  message: string,
  bot?: BotConfig
): Promise<void> {
  const lead = await prisma.lead.findFirst({
    where: { contactId },
    orderBy: { createdAt: 'desc' },
  });
  if (!lead) return;

  const delta = scoreMessage(message);
  const newScore = Math.min(100, lead.leadScore + Math.floor(delta / 3));
  let stage = lead.pipelineStage;
  const qualifiedAt = bot?.qualifiedScoreThreshold ?? 50;
  const proposalAt = bot?.proposalScoreThreshold ?? 75;
  if (newScore >= qualifiedAt && stage === 'new') stage = 'qualified';
  if (newScore >= proposalAt && stage === 'qualified') stage = 'proposal';

  await prisma.lead.update({
    where: { id: lead.id },
    data: { leadScore: newScore, pipelineStage: stage },
  });
}

export async function markContactReturning(contactId: string): Promise<void> {
  await prisma.contact.update({
    where: { id: contactId },
    data: { customerType: 'returning' },
  });
}
