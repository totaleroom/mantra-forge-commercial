import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { markConversationRead } from '@/lib/conversations';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get('limit') || 80), 100);

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: true,
      messages: { orderBy: { createdAt: 'asc' }, take: limit },
    },
  });

  if (!conversation) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await markConversationRead(id);
  return NextResponse.json({ conversation });
}

export async function PATCH(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    automationMode?: string;
    humanTakeover?: boolean;
    delaySeconds?: number;
  };

  const conversation = await prisma.conversation.update({
    where: { id },
    data: {
      automationMode: body.automationMode,
      humanTakeover: body.humanTakeover,
      delaySeconds: body.delaySeconds,
    },
    include: { contact: true },
  });

  return NextResponse.json({ conversation });
}
