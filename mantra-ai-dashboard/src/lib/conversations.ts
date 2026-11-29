import { prisma } from '@/lib/prisma';
import { jidToPhone } from '@/lib/utils';

export async function upsertConversationForInbound(params: {
  contactId: string;
  jid: string;
  preview: string;
}) {
  const conv = await prisma.conversation.upsert({
    where: { jid: params.jid },
    create: {
      contactId: params.contactId,
      jid: params.jid,
      lastPreview: params.preview.slice(0, 200),
      unreadCount: 1,
    },
    update: {
      lastPreview: params.preview.slice(0, 200),
      lastMessageAt: new Date(),
      unreadCount: { increment: 1 },
    },
  });
  return conv;
}

export async function addInboundMessage(params: {
  conversationId: string;
  inboundId: string;
  body: string;
}) {
  return prisma.message.create({
    data: {
      conversationId: params.conversationId,
      inboundId: params.inboundId,
      direction: 'inbound',
      senderType: 'customer',
      body: params.body,
      status: 'sent',
    },
  });
}

export async function addOutboundMessage(params: {
  conversationId: string;
  body: string;
  senderType: 'ai' | 'human';
  status?: string;
  scheduledAt?: Date;
}) {
  return prisma.message.create({
    data: {
      conversationId: params.conversationId,
      direction: 'outbound',
      senderType: params.senderType,
      body: params.body,
      status: params.status || 'sent',
      scheduledAt: params.scheduledAt,
    },
  });
}

export async function markConversationRead(conversationId: string) {
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { unreadCount: 0 },
  });
}

export function phoneFromJid(jid: string): string {
  return jidToPhone(jid);
}
