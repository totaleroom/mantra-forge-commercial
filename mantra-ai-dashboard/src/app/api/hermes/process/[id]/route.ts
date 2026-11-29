import { NextResponse } from 'next/server';
import { processInboundReply, processScheduledInbounds } from '@/lib/ai-reply';
import { processPendingFollowUps } from '@/lib/follow-up';
import { getBotConfig } from '@/lib/bot-config';
import { requireHermesAuth } from '@/lib/hermes-auth';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: RouteContext) {
  const denied = requireHermesAuth(req.headers.get('authorization'));
  if (denied) return denied;

  await processScheduledInbounds();
  await processPendingFollowUps();

  const { id } = await context.params;
  const inbound = await prisma.whatsAppInbound.findUnique({ where: { id } });

  if (!inbound) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (!['pending', 'scheduled'].includes(inbound.status)) {
    return NextResponse.json({ error: 'Already processed', status: inbound.status }, { status: 409 });
  }

  const config = await getBotConfig();
  const conv = await prisma.conversation.findUnique({ where: { jid: inbound.jid } });
  const result = await processInboundReply(inbound, config, conv);

  return NextResponse.json({
    inboundId: id,
    ...result,
  });
}
