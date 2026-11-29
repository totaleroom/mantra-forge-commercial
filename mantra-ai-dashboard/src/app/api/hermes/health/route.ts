import { NextResponse } from 'next/server';
import { checkGowaHealth } from '@/lib/gowa';
import { getBotConfig } from '@/lib/bot-config';
import { requireHermesAuth } from '@/lib/hermes-auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  const denied = requireHermesAuth(req.headers.get('authorization'));
  if (denied) return denied;

  const [gowa, pendingCount, config] = await Promise.all([
    checkGowaHealth(),
    prisma.whatsAppInbound.count({ where: { status: 'pending' } }),
    getBotConfig(),
  ]);

  return NextResponse.json({
    ok: true,
    gowa,
    pendingCount,
    botConfigUpdatedAt: config.updatedAt,
  });
}
