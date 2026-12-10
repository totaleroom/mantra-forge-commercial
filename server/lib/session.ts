import crypto from 'crypto';
import { isProductionEnv } from './runtimeEnv.js';

let ephemeralDevSecret: string | null = null;

function getEphemeralDevSecret(): string {
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export function isBetterAuthSecretConfigured(): boolean {
  const s = (process.env.BETTER_AUTH_SECRET || '').trim();
  return s.length >= 16 && !s.includes('CHANGE_ME') && !s.includes('replace-with');
}

export function resolveBetterAuthSecret(): string {
  const s = (process.env.BETTER_AUTH_SECRET || '').trim();
  if (!s || s.includes('CHANGE_ME') || s.includes('replace-with')) {
    if (isProductionEnv()) {
      throw new Error('BETTER_AUTH_SECRET must be configured in production');
    }
    return getEphemeralDevSecret();
  }
  return s;
}

export function signSessionToken(token: string, secret: string): string {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(token);
  const signature = hmac.digest('base64');
  return `${token}.${signature}`;
}

export const SESSION_COOKIE_NAME = isProductionEnv()
  ? '__Secure-better-auth.session_token'
  : 'better-auth.session_token';
export const ADMIN_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
