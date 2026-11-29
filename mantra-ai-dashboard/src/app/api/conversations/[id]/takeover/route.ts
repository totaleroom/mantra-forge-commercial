import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  active: z.boolean(),
});

export async function POST(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const { active } = bodySchema.parse(await req.json());

  const conversation = await prisma.conversation.update({
    where: { id },
    data: {
      humanTakeover: active,
      automationMode: active ? 'off' : 'inherit',
    },
  });

  return NextResponse.json({ conversation });
}
