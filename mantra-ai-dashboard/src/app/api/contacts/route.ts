import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const contacts = await prisma.contact.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 200,
    include: {
      _count: { select: { conversations: true, inbound: true, leads: true } },
    },
  });

  return NextResponse.json({
    contacts: contacts.map((c) => ({
      id: c.id,
      phone: c.phone,
      jid: c.jid,
      displayName: c.displayName,
      customerType: c.customerType,
      tags: c.tags,
      source: c.source,
      conversationCount: c._count.conversations,
      messageCount: c._count.inbound,
      leadCount: c._count.leads,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  });
}
