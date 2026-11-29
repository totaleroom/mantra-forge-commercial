import { NextResponse } from 'next/server';
import { getAnalyticsSummary } from '@/lib/analytics';

export async function GET() {
  const summary = await getAnalyticsSummary(7);
  return NextResponse.json(summary);
}
