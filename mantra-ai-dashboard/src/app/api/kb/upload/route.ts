import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { chunkAndEmbedKnowledgeBase } from '@/lib/kb-search';

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get('file') as File | null;
  const title = (form.get('title') as string) || file?.name || 'Upload';
  const category = (form.get('category') as string) || 'faq';

  if (!file) {
    return NextResponse.json({ error: 'file required' }, { status: 400 });
  }

  let content = '';
  const buf = Buffer.from(await file.arrayBuffer());
  if (file.name.endsWith('.pdf')) {
    const pdfParse = (await import('pdf-parse')).default;
    const parsed = await pdfParse(buf);
    content = parsed.text;
  } else {
    content = buf.toString('utf-8');
  }

  if (!content.trim()) {
    return NextResponse.json({ error: 'empty file' }, { status: 400 });
  }

  const kb = await prisma.knowledgeBase.create({
    data: { title, content, category, metadata: { filename: file.name } },
  });

  let chunks = 0;
  if (process.env.OPENAI_API_KEY) {
    chunks = await chunkAndEmbedKnowledgeBase(kb.id, content);
  }

  return NextResponse.json({ kb, chunks, preview: content.slice(0, 500) }, { status: 201 });
}
