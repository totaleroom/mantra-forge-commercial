import { NextRequest, NextResponse } from 'next/server';
import { processScheduledInbounds } from '@/lib/ai-reply';
import { requireHermesAuth } from '@/lib/hermes-auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const denied = requireHermesAuth(req.headers.get('authorization'));
  if (denied) return denied;

  await processScheduledInbounds();

  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') || 20), 50);

  const pending = await prisma.whatsAppInbound.findMany({
    where: { status: { in: ['pending', 'scheduled'] } },
    orderBy: { createdAt: 'asc' },
    take: limit,
    include: { contact: true },
  });

  return NextResponse.json({ pending });
}
