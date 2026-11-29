import crypto from 'crypto';

const GOWA_BASE = process.env.GOWA_BASE_URL || 'http://127.0.0.1:3080';
const GOWA_AUTH = process.env.GOWA_BASIC_AUTH || process.env.GOWA_AUTH || '';
const DEVICE_ID = process.env.GOWA_DEVICE_ID || 'mantraskill';

function authHeader(): string {
  const encoded = Buffer.from(GOWA_AUTH).toString('base64');
  return `Basic ${encoded}`;
}

export type GOWADevice = {
  id: string;
  name: string;
  status: 'connected' | 'logged_in' | 'disconnected';
  phone?: string;
};

export type GOWASendResult = {
  ok: boolean;
  messageId?: string;
  error?: string;
};

export async function listDevices(): Promise<{ code: string; message: string; data?: GOWADevice[] }> {
  const res = await fetch(`${GOWA_BASE}/devices`, {
    headers: { Authorization: authHeader() },
    cache: 'no-store',
  });
  return res.json();
}

export async function sendText(
  phone: string,
  message: string,
  deviceId: string = DEVICE_ID
): Promise<GOWASendResult> {
  const normalized = phone.replace(/[\s-]/g, '').replace(/^0/, '62');

  const res = await fetch(`${GOWA_BASE}/send/message`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
    },
    body: JSON.stringify({ phone: normalized, message }),
  });

  if (!res.ok) {
    return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
  }

  const data = (await res.json()) as { code?: string; message?: { message_id?: string }; messageId?: string };
  if (data.code === 'SUCCESS') {
    return { ok: true, messageId: data.message?.message_id || data.messageId };
  }
  return { ok: false, error: (data as { message?: string }).message || 'Unknown error' };
}

export function verifyWebhookSignature(body: string, sig: string | null, secret: string): boolean {
  if (!sig || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  const received = sig.replace(/^sha256=/, '').trim();
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(received, 'utf8'));
}

export async function checkGowaHealth(): Promise<'reachable' | 'unreachable'> {
  try {
    const res = await fetch(`${GOWA_BASE}/devices`, {
      headers: { Authorization: authHeader() },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? 'reachable' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}
