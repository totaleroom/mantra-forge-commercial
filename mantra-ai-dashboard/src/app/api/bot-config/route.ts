import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getBotConfig, BOT_CONFIG_DEFAULTS } from '@/lib/bot-config';
import { prisma } from '@/lib/prisma';

const updateSchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  persona: z.string().min(10).max(4000).optional(),
  greeting: z.string().max(1000).nullable().optional(),
  outsideHoursReply: z.string().max(1000).nullable().optional(),
  fallbackReply: z.string().max(1000).nullable().optional(),
  rejectReply: z.string().max(1000).nullable().optional(),
  handoffKeywords: z.array(z.string()).optional(),
  blockedKeywords: z.array(z.string()).optional(),
  allowedJids: z.array(z.string()).optional(),
  rateLimitPerMinute: z.number().int().min(1).max(60).optional(),
  timezone: z.string().optional(),
  businessHoursStart: z.string().optional(),
  businessHoursEnd: z.string().optional(),
  maxReplyLength: z.number().int().min(100).max(2000).optional(),
  maxOutputTokens: z.number().int().min(50).max(4000).optional(),
  personaPreset: z.enum(['sales', 'support', 'friendly', 'custom']).optional(),
  memoryMode: z.enum(['working', 'semantic', 'hybrid', 'episodic']).optional(),
  maxHistoryMessages: z.number().int().min(0).max(50).optional(),
  maxRagChunks: z.number().int().min(0).max(10).optional(),
  episodicEnabled: z.boolean().optional(),
  tokenBudgetDaily: z.number().int().min(1000).max(10_000_000).optional(),
  ragEnabled: z.boolean().optional(),
  similarityThreshold: z.number().min(0.5).max(0.99).optional(),
  aiEnabled: z.boolean().optional(),
  automationMode: z.enum(['auto', 'off', 'delay']).optional(),
  automationDelaySec: z.number().int().min(0).max(3600).optional(),
  temperature: z.number().min(0).max(2).optional(),
});

export async function GET() {
  const config = await getBotConfig();
  return NextResponse.json(config);
}

export async function PATCH(req: NextRequest) {
  try {
    const body = updateSchema.parse(await req.json());
    const config = await prisma.botConfig.upsert({
      where: { id: 'default' },
      create: { id: 'default', ...BOT_CONFIG_DEFAULTS, ...body },
      update: body,
    });
    return NextResponse.json(config);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    console.error('[bot-config] update error:', err);
    return NextResponse.json({ error: 'Update failed' }, { status: 500 });
  }
}
