import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { chunkAndEmbedKnowledgeBase } from '@/lib/kb-search';

const createSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  category: z.enum(['faq', 'pricing', 'workflow', 'product']).optional(),
  tags: z.array(z.string()).optional(),
});

export async function GET() {
  const items = await prisma.knowledgeBase.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { chunks: true } } },
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const body = createSchema.parse(await req.json());
    const kb = await prisma.knowledgeBase.create({
      data: {
        title: body.title,
        content: body.content,
        category: body.category,
        tags: body.tags || [],
      },
    });

    let chunks = 0;
    if (process.env.OPENAI_API_KEY) {
      chunks = await chunkAndEmbedKnowledgeBase(kb.id, body.content);
    }

    return NextResponse.json({ kb, chunks }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    console.error('[kb] create error:', err);
    return NextResponse.json({ error: 'Failed to save knowledge base' }, { status: 500 });
  }
}
