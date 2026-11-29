import { prisma } from '@/lib/prisma';
import { queryLlm } from '@/lib/ai-proxy';
import { getProviderConfig } from '@/lib/provider-config';

export async function maybeUpdateThreadSummary(
  conversationId: string,
  everyN: number
): Promise<void> {
  const count = await prisma.message.count({ where: { conversationId } });
  if (count === 0 || count % everyN !== 0) return;

  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
    take: 30,
  });
  const transcript = messages
    .map((m) => `${m.senderType}: ${m.body}`)
    .join('\n')
    .slice(0, 3000);

  try {
    const providerCfg = await getProviderConfig();
    const summary = await queryLlm({
      providerCfg,
      systemPrompt:
        'Ringkas percakapan WhatsApp ini dalam 2-3 kalimat Bahasa Indonesia. Fokus ke kebutuhan pelanggan dan status penawaran.',
      userPrompt: transcript,
      maxTokens: 150,
      temperature: 0.3,
    });
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { threadSummary: summary.slice(0, 1000) },
    });
  } catch {
    // optional
  }
}
