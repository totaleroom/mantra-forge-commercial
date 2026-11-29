import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

const schema = z.object({
  name: z.string().min(1),
  shortcut: z.string().optional(),
  body: z.string().min(1),
  enabled: z.boolean().optional(),
});

export async function GET() {
  const items = await prisma.quickReply.findMany({ orderBy: { name: 'asc' } });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const body = schema.parse(await req.json());
  const item = await prisma.quickReply.create({ data: body });
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = schema.extend({ id: z.string() }).parse(await req.json());
  const { id, ...data } = body;
  const item = await prisma.quickReply.update({ where: { id }, data });
  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  await prisma.quickReply.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
