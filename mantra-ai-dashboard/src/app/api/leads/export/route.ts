import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const leads = await prisma.lead.findMany({
    include: { contact: { select: { phone: true, displayName: true } } },
    orderBy: { updatedAt: 'desc' },
    take: 500,
  });

  const header = 'id,phone,name,stage,score,first_message,updated_at\n';
  const rows = leads
    .map((l) => {
      const phone = l.contact.phone;
      const name = (l.contact.displayName || '').replace(/"/g, '""');
      const msg = (l.firstMessage || '').replace(/"/g, '""').replace(/\n/g, ' ');
      return `${l.id},${phone},"${name}",${l.pipelineStage},${l.leadScore},"${msg}",${l.updatedAt.toISOString()}`;
    })
    .join('\n');

  return new NextResponse(header + rows, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="leads-export.csv"',
    },
  });
}
