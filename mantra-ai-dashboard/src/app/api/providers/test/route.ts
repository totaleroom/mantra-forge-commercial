import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { queryLlm } from '@/lib/ai-proxy';
import { getProviderConfig } from '@/lib/provider-config';

const bodySchema = z.object({
  providerId: z.string().optional(),
  model: z.string().optional(),
  apiKey: z.string().optional(),
  customBase: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = bodySchema.parse(await req.json());
    const current = await getProviderConfig();
    const cfg = {
      ...current,
      providerId: body.providerId || current.providerId,
      model: body.model || current.model,
      apiKey: body.apiKey || current.apiKey || current.providerKeys[current.providerId] || '',
      customBase: body.customBase ?? current.customBase,
    };

    const text = await queryLlm({
      providerCfg: cfg,
      systemPrompt: 'You are a helpful assistant. Reply in one short sentence.',
      userPrompt: 'Say hello in Indonesian.',
      maxTokens: 60,
      temperature: 0.3,
    });

    return NextResponse.json({ ok: true, sample: text });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Test failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
