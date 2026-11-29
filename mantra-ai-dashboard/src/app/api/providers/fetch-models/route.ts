import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { fetchProviderModels } from '@/lib/fetch-models';
import { getProviderConfig, saveProviderConfig } from '@/lib/provider-config';

const bodySchema = z.object({
  providerId: z.string().optional(),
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
      apiKey: body.apiKey || current.apiKey || current.providerKeys[current.providerId] || '',
      customBase: body.customBase ?? current.customBase,
    };

    const models = await fetchProviderModels(cfg);
    await saveProviderConfig({
      providerFetchedModels: {
        ...current.providerFetchedModels,
        [cfg.providerId]: models,
      },
    });

    return NextResponse.json({ models });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Fetch failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
