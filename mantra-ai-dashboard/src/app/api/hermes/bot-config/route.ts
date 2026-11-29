import { NextResponse } from 'next/server';
import { getBotConfig } from '@/lib/bot-config';
import { requireHermesAuth } from '@/lib/hermes-auth';

export async function GET(req: Request) {
  const denied = requireHermesAuth(req.headers.get('authorization'));
  if (denied) return denied;

  const config = await getBotConfig();
  return NextResponse.json(config);
}
