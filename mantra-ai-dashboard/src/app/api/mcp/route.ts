import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getBotConfig } from '@/lib/bot-config';
import { searchKnowledgeBase } from '@/lib/kb-search';

const TOOLS = [
  { name: 'get_bot_config', description: 'Read active bot configuration' },
  { name: 'search_kb', description: 'Semantic search knowledge base' },
  { name: 'list_leads', description: 'List recent leads with stage and score' },
  { name: 'update_lead_stage', description: 'Move lead to pipeline stage' },
  { name: 'health', description: 'Service health check' },
];

function verifyHermes(authHeader: string | null): boolean {
  const token = process.env.HERMES_INTERNAL_TOKEN || '';
  if (!token || !authHeader?.startsWith('Bearer ')) return false;
  const received = authHeader.slice(7);
  const a = Buffer.from(token);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!verifyHermes(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ name: 'mantra-ai-dashboard-mcp', tools: TOOLS });
}

export async function POST(req: NextRequest) {
  if (!verifyHermes(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json()) as {
    tool?: string;
    arguments?: Record<string, unknown>;
  };
  const tool = body.tool || '';
  const args = body.arguments || {};

  switch (tool) {
    case 'health':
      return NextResponse.json({ ok: true, service: 'mantra-ai-dashboard' });
    case 'get_bot_config': {
      const config = await getBotConfig();
      return NextResponse.json({
        displayName: config.displayName,
        automationMode: config.automationMode,
        memoryMode: config.memoryMode,
        providerModel: config.providerModel,
      });
    }
    case 'search_kb': {
      const q = String(args.query || '');
      const hits = await searchKnowledgeBase(q, 0.65, 5);
      return NextResponse.json({ hits });
    }
    case 'list_leads': {
      const leads = await prisma.lead.findMany({
        take: Number(args.limit) || 20,
        orderBy: { updatedAt: 'desc' },
        include: { contact: { select: { phone: true, displayName: true } } },
      });
      return NextResponse.json({ leads });
    }
    case 'update_lead_stage': {
      const id = String(args.id || '');
      const stage = String(args.stage || '');
      const lead = await prisma.lead.update({ where: { id }, data: { pipelineStage: stage } });
      return NextResponse.json({ lead });
    }
    default:
      return NextResponse.json({ error: `Unknown tool: ${tool}` }, { status: 400 });
  }
}
