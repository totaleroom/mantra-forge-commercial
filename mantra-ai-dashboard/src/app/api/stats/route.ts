import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [pending, repliedToday, contacts, kbCount] = await Promise.all([
    prisma.whatsAppInbound.count({ where: { status: 'pending' } }),
    prisma.whatsAppInbound.count({
      where: { status: 'replied', createdAt: { gte: today } },
    }),
    prisma.contact.count(),
    prisma.knowledgeBase.count(),
  ]);

  const recent = await prisma.whatsAppInbound.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: { contact: true },
  });

  return NextResponse.json({
    pending,
    repliedToday,
    contacts,
    kbCount,
    recent,
  });
}
