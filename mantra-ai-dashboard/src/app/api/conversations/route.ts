import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') || '';

  const conversations = await prisma.conversation.findMany({
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
    include: {
      contact: true,
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  const filtered = q
    ? conversations.filter(
        (c) =>
          c.jid.includes(q) ||
          c.contact.phone.includes(q) ||
          (c.contact.displayName || '').toLowerCase().includes(q.toLowerCase()) ||
          (c.lastPreview || '').toLowerCase().includes(q.toLowerCase())
      )
    : conversations;

  return NextResponse.json({ conversations: filtered });
}
