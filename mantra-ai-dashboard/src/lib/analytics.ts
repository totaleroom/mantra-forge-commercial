import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function trackEvent(
  type: string,
  value?: number,
  contactId?: string,
  metadata?: Record<string, string | number | boolean>
): Promise<void> {
  await prisma.analyticsEvent.create({
    data: {
      type,
      value,
      contactId,
      metadata: (metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function getAnalyticsSummary(days = 7) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const today = new Date().toISOString().slice(0, 10);

  const [events, tokenToday, leads, replied, handoffs, avgResponse] = await Promise.all([
    prisma.analyticsEvent.groupBy({
      by: ['type'],
      where: { createdAt: { gte: since } },
      _count: { id: true },
      _avg: { value: true },
    }),
    prisma.tokenUsage.aggregate({
      where: { date: today },
      _sum: { totalTokens: true },
    }),
    prisma.lead.groupBy({
      by: ['pipelineStage'],
      _count: { id: true },
    }),
    prisma.whatsAppInbound.count({
      where: { status: 'replied', createdAt: { gte: since } },
    }),
    prisma.whatsAppInbound.count({
      where: { status: 'handoff', createdAt: { gte: since } },
    }),
    prisma.analyticsEvent.aggregate({
      where: { type: 'response_time_ms', createdAt: { gte: since } },
      _avg: { value: true },
    }),
  ]);

  const keywordScores: Record<string, number> = {};
  const leadRows = await prisma.lead.findMany({
    where: { createdAt: { gte: since } },
    select: { firstMessage: true, leadScore: true },
    take: 200,
  });
  for (const row of leadRows) {
    const words = (row.firstMessage || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    for (const w of words) {
      keywordScores[w] = (keywordScores[w] || 0) + row.leadScore;
    }
  }
  const topKeywords = Object.entries(keywordScores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, score]) => ({ word, score }));

  return {
    events,
    tokensToday: tokenToday._sum.totalTokens ?? 0,
    leadsByStage: leads,
    repliedCount: replied,
    handoffCount: handoffs,
    avgResponseMs: avgResponse._avg.value ?? 0,
    topKeywords,
  };
}
