import crypto from 'crypto';
import { NextResponse } from 'next/server';

export function verifyHermesToken(authHeader: string | null): boolean {
  const token = process.env.HERMES_INTERNAL_TOKEN;
  if (!token) {
    throw new Error('HERMES_INTERNAL_TOKEN is not configured');
  }
  if (!authHeader?.startsWith('Bearer ')) {
    return false;
  }
  const received = authHeader.slice(7);
  if (received.length !== token.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(token));
}

export function requireHermesAuth(authHeader: string | null): NextResponse | null {
  try {
    if (!verifyHermesToken(authHeader)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
  }
}
