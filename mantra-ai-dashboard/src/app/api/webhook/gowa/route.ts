import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature, sendText } from '@/lib/gowa';
import { screenMessage } from '@/lib/screening';
import { getBotConfig, botConfigToScreening } from '@/lib/bot-config';
import {
  addInboundMessage,
  upsertConversationForInbound,
} from '@/lib/conversations';
import { evaluateKeywordTriggers } from '@/lib/automation';
import { processInboundReply } from '@/lib/ai-reply';
import { bumpLeadScore, ensureLeadForContact } from '@/lib/leads';
import { prisma } from '@/lib/prisma';
import {
  activatePaymentProof,
  defaultProofReply,
  looksLikePaymentProof,
} from '@/lib/mantraskill-bridge';
import { jidToPhone } from '@/lib/utils';

const WEBHOOK_SECRET = process.env.GOWA_WEBHOOK_SECRET || '';
const DEVICE_ID = process.env.GOWA_DEVICE_ID || 'mantraskill';

type GOWAMessagePayload = {
  from?: string;
  fromMe?: boolean;
  text?: string;
  body?: string;
  timestamp?: number;
  type?: string;
  message?: { text?: string; caption?: string; imageMessage?: unknown };
  image?: unknown;
  media?: unknown;
};

type GOWAPayload = {
  event?: string;
  device_id?: string;
  payload?: GOWAMessagePayload;
} & GOWAMessagePayload;

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sig =
      req.headers.get('X-Hub-Signature-256') || req.headers.get('x-hub-signature-256');

    if (!WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
    }

    if (!verifyWebhookSignature(rawBody, sig, WEBHOOK_SECRET)) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[webhook] invalid signature (dev continues)');
      } else {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody) as GOWAPayload;

    if (payload.event && payload.event !== 'message') {
      return NextResponse.json({ success: true, skipped: true });
    }

    const inner: GOWAMessagePayload = payload.payload ?? payload;
    const jid = inner.from || '';
    const hasImage = Boolean(
      inner.type === 'image' ||
        inner.image ||
        inner.media ||
        inner.message?.imageMessage
    );
    const text =
      inner.text ||
      inner.body ||
      inner.message?.caption ||
      inner.message?.text ||
      (hasImage ? '[gambar]' : '');

    if (!jid || (!text && !hasImage) || inner.fromMe) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const phone = jidToPhone(jid);
    const botConfig = await getBotConfig();

    let contact = await prisma.contact.findUnique({ where: { phone } });
    if (!contact) {
      contact = await prisma.contact.create({
        data: { phone, jid, source: 'whatsapp' },
      });
    } else if (!contact.jid) {
      contact = await prisma.contact.update({
        where: { id: contact.id },
        data: { jid },
      });
    }

    if (contact.customerType === 'blocked') {
      await prisma.whatsAppInbound.create({
        data: { jid, body: text, status: 'ignored', contactId: contact.id },
      });
      return NextResponse.json({ success: true, status: 'blocked' });
    }

    const screen = screenMessage(jid, text, botConfigToScreening(botConfig), {
      customerType: contact.customerType,
    });

    if (!screen.allowed) {
      await prisma.whatsAppInbound.create({
        data: {
          jid,
          body: text,
          status: 'ignored',
          metadata: { reason: screen.reason },
        },
      });
      if (screen.autoReply) {
        await sendText(phone, screen.autoReply, DEVICE_ID);
      }
      return NextResponse.json({ success: true, status: 'ignored' });
    }

    if (screen.autoReply) {
      await ensureLeadForContact(contact, text || '[gambar]');
      const conversation = await upsertConversationForInbound({
        contactId: contact.id,
        jid,
        preview: text || '[gambar]',
      });
      const inbound = await prisma.whatsAppInbound.create({
        data: {
          jid,
          body: text || '[gambar]',
          status: 'screened',
          reply: screen.autoReply,
          contactId: contact.id,
          metadata: { reason: screen.reason || 'outside_hours' },
        },
      });
      await addInboundMessage({
        conversationId: conversation.id,
        inboundId: inbound.id,
        body: text || '[gambar]',
      });
      await sendText(phone, screen.autoReply, DEVICE_ID);
      return NextResponse.json({
        success: true,
        status: 'outside_hours',
        conversationId: conversation.id,
      });
    }

    // Payment proof → match MantraSkill user & auto-activate via Supabase
    if (looksLikePaymentProof(text, hasImage)) {
      const proof = await activatePaymentProof({
        phone,
        jid,
        body: text,
        hasImage,
      });
      const reply = defaultProofReply(proof);
      await ensureLeadForContact(contact, text || '[bukti pembayaran]');
      const conversation = await upsertConversationForInbound({
        contactId: contact.id,
        jid,
        preview: text || '[bukti pembayaran]',
      });
      const inbound = await prisma.whatsAppInbound.create({
        data: {
          jid,
          body: text || '[bukti pembayaran]',
          status: proof.activated ? 'replied' : 'pending',
          reply,
          contactId: contact.id,
          metadata: {
            type: 'payment_proof',
            matchedBy: proof.matchedBy,
            activated: proof.activated,
          },
        },
      });
      await addInboundMessage({
        conversationId: conversation.id,
        inboundId: inbound.id,
        body: text || '[bukti pembayaran]',
      });
      await sendText(phone, reply, DEVICE_ID);
      if (proof.activated) {
        await prisma.lead.updateMany({
          where: { contactId: contact.id },
          data: { pipelineStage: 'won', leadScore: 100 },
        });
      }
      return NextResponse.json({
        success: true,
        status: proof.activated ? 'activated' : 'proof_pending',
        conversationId: conversation.id,
      });
    }

    await ensureLeadForContact(contact, text);
    void bumpLeadScore(contact.id, text, botConfig);

    const conversation = await upsertConversationForInbound({
      contactId: contact.id,
      jid,
      preview: text,
    });

    const inbound = await prisma.whatsAppInbound.create({
      data: {
        jid,
        body: text,
        status: 'pending',
        contactId: contact.id,
        metadata: { deviceId: DEVICE_ID },
      },
    });

    await addInboundMessage({
      conversationId: conversation.id,
      inboundId: inbound.id,
      body: text,
    });

    const trigger = await evaluateKeywordTriggers(text);
    if (trigger.matched && trigger.tagName) {
      await prisma.contact.update({
        where: { id: contact.id },
        data: { tags: { push: trigger.tagName } },
      });
    }

    if (botConfig.automationMode === 'auto' && !conversation.humanTakeover) {
      void processInboundReply(inbound, botConfig, conversation).catch((err) => {
        console.error('[webhook] async process error:', err);
      });
    }

    return NextResponse.json({
      success: true,
      status: 'pending',
      inboundId: inbound.id,
      conversationId: conversation.id,
    });
  } catch (err) {
    console.error('[webhook] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
