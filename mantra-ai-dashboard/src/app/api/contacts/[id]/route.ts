import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = (await req.json()) as {
    displayName?: string;
    customerType?: string;
    memoryMode?: string;
    personaOverride?: string | null;
    maxHistoryMessages?: number | null;
    tokenBudgetDaily?: number | null;
    notes?: string | null;
    tags?: string[];
  };

  const contact = await prisma.contact.update({
    where: { id },
    data: {
      displayName: body.displayName,
      customerType: body.customerType,
      memoryMode: body.memoryMode,
      personaOverride: body.personaOverride,
      maxHistoryMessages: body.maxHistoryMessages,
      tokenBudgetDaily: body.tokenBudgetDaily,
      notes: body.notes,
      tags: body.tags,
    },
  });

  return NextResponse.json({ contact });
}
