import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getProviderConfig,
  saveProviderConfig,
  toPublicProviderState,
} from '@/lib/provider-config';
import { PROVIDERS } from '@/data/providers';

export async function GET() {
  const cfg = await getProviderConfig();
  return NextResponse.json({
    providers: PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      icon: p.icon,
      color: p.color,
      needsKey: p.needsKey,
      keyHint: p.keyHint,
      keyPh: p.keyPh,
      customBase: p.customBase || false,
      pinned: p.pinned,
    })),
    config: toPublicProviderState(cfg),
  });
}

const patchSchema = z.object({
  providerId: z.string().optional(),
  model: z.string().optional(),
  apiKey: z.string().optional(),
  customBase: z.string().optional(),
  customModel: z.string().optional(),
  providerKeys: z.record(z.string()).optional(),
  providerModels: z.record(z.string()).optional(),
  providerCustomModels: z.record(z.string()).optional(),
  providerBases: z.record(z.string()).optional(),
  providerFetchedModels: z
    .record(z.array(z.object({ id: z.string(), name: z.string() })))
    .optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = patchSchema.parse(await req.json());
    const saved = await saveProviderConfig(body);
    return NextResponse.json({ config: saved });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.flatten() }, { status: 400 });
    }
    console.error('[providers] save error:', err);
    return NextResponse.json({ error: 'Failed to save provider config' }, { status: 500 });
  }
}
