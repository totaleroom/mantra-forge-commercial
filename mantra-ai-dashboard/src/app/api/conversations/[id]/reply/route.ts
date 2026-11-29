import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sendText } from '@/lib/gowa';
import { addOutboundMessage } from '@/lib/conversations';
import { prisma } from '@/lib/prisma';
import { matchQuickReply } from '@/lib/quick-reply';
import { jidToPhone } from '@/lib/utils';

type RouteContext = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  body: z.string().min(1).max(4000),
});

export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: { contact: true },
  });

  if (!conversation) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let { body } = bodySchema.parse(await req.json());
  const expanded = await matchQuickReply(body);
  if (expanded) body = expanded;
  const phone = jidToPhone(conversation.jid);
  const sent = await sendText(phone, body);

  const message = await addOutboundMessage({
    conversationId: id,
    body,
    senderType: 'human',
    status: sent.ok ? 'sent' : 'failed',
  });

  await prisma.conversation.update({
    where: { id },
    data: {
      lastPreview: body.slice(0, 200),
      lastMessageAt: new Date(),
      humanTakeover: true,
    },
  });

  return NextResponse.json({ message, sent: sent.ok });
}
