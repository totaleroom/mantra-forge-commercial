import { NextRequest, NextResponse } from 'next/server';
import { searchKnowledgeBase } from '@/lib/kb-search';

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { query?: string; threshold?: number; topK?: number };
  if (!body.query?.trim()) {
    return NextResponse.json({ error: 'query required' }, { status: 400 });
  }
  const hits = await searchKnowledgeBase(
    body.query,
    body.threshold ?? 0.65,
    body.topK ?? 5
  );
  return NextResponse.json({ hits });
}
