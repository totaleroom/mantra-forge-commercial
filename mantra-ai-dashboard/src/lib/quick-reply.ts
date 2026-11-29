import { prisma } from '@/lib/prisma';

export async function matchQuickReply(body: string): Promise<string | null> {
  const trimmed = body.trim();
  if (!trimmed.startsWith('/')) return null;

  const shortcut = trimmed.split(/\s+/)[0]?.toLowerCase();
  if (!shortcut) return null;

  const reply = await prisma.quickReply.findFirst({
    where: { enabled: true, shortcut },
  });
  return reply?.body ?? null;
}

export async function listQuickReplies() {
  return prisma.quickReply.findMany({ orderBy: { name: 'asc' } });
}
