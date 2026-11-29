import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  name: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  matchMode: z.enum(['any', 'all', 'exact']).optional(),
  action: z.string().optional(),
  replyTemplate: z.string().nullable().optional(),
  delaySeconds: z.number().int().nullable().optional(),
  tagName: z.string().nullable().optional(),
  enabled: z.boolean().optional(),
  priority: z.number().int().optional(),
});

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const body = patchSchema.parse(await req.json());
  const trigger = await prisma.keywordTrigger.update({ where: { id }, data: body });
  return NextResponse.json({ trigger });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  await prisma.keywordTrigger.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
