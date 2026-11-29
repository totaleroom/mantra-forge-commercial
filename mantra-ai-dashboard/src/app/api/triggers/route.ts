import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

const createSchema = z.object({
  name: z.string().min(1),
  keywords: z.array(z.string().min(1)).min(1),
  matchMode: z.enum(['any', 'all', 'exact']).optional(),
  action: z.enum(['auto_reply', 'handoff', 'tag', 'set_mode_off', 'set_mode_delay']),
  replyTemplate: z.string().optional(),
  delaySeconds: z.number().int().optional(),
  tagName: z.string().optional(),
  enabled: z.boolean().optional(),
  priority: z.number().int().optional(),
});

export async function GET() {
  const triggers = await prisma.keywordTrigger.findMany({
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
  });
  return NextResponse.json({ triggers });
}

export async function POST(req: NextRequest) {
  try {
    const body = createSchema.parse(await req.json());
    const trigger = await prisma.keywordTrigger.create({ data: body });
    return NextResponse.json({ trigger }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: 'Create failed' }, { status: 500 });
  }
}
