import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const leads = await prisma.lead.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 100,
    include: {
      contact: { select: { phone: true, displayName: true, customerType: true, tags: true } },
    },
  });
  return NextResponse.json({ leads });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as {
    id: string;
    pipelineStage?: string;
    leadScore?: number;
  };
  if (!body.id) {
    return NextResponse.json({ error: 'id required' }, { status: 400 });
  }
  const lead = await prisma.lead.update({
    where: { id: body.id },
    data: {
      pipelineStage: body.pipelineStage,
      leadScore: body.leadScore,
    },
    include: { contact: true },
  });
  return NextResponse.json({ lead });
}
