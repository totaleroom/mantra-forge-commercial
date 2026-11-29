import { prisma } from '@/lib/prisma';
import { sendText } from '@/lib/gowa';
import { jidToPhone } from '@/lib/utils';

export async function scheduleFollowUp(
  leadId: string,
  contactPhone: string,
  template: string,
  delayHours: number
): Promise<void> {
  const scheduledAt = new Date(Date.now() + delayHours * 60 * 60 * 1000);
  await prisma.followUpSequence.create({
    data: {
      leadId,
      triggerType: 'no_reply',
      messageTemplate: template,
      delayHours,
      scheduledAt,
      status: 'pending',
    },
  });
}

export async function processPendingFollowUps(): Promise<number> {
  const now = new Date();
  const pending = await prisma.followUpSequence.findMany({
    where: { status: 'pending', scheduledAt: { lte: now } },
    take: 10,
    include: { lead: { include: { contact: true } } },
  });

  let sent = 0;
  for (const seq of pending) {
    const phone = seq.lead.contact.phone;
    const ok = await sendText(phone, seq.messageTemplate);
    await prisma.followUpSequence.update({
      where: { id: seq.id },
      data: {
        status: ok.ok ? 'sent' : 'failed',
        sentAt: ok.ok ? new Date() : undefined,
      },
    });
    if (ok.ok) sent++;
  }
  return sent;
}

export async function scheduleNoReplyFollowUp(
  contactId: string,
  leadId: string,
  delayHours: number,
  template: string
): Promise<void> {
  const existing = await prisma.followUpSequence.findFirst({
    where: { leadId, status: 'pending', triggerType: 'no_reply' },
  });
  if (existing) return;

  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact) return;

  await scheduleFollowUp(leadId, contact.phone, template, delayHours);
}
