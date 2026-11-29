import type { WhatsAppProvider, WhatsAppSendResult } from "./types.js";

function getGowaConfig(): { baseUrl: string; basicAuth: string } | null {
  const baseUrl = (process.env.GOWA_BASE_URL || "").replace(/\/$/, "");
  const basicAuth = process.env.GOWA_BASIC_AUTH || "";
  if (!baseUrl || !basicAuth) return null;
  return { baseUrl, basicAuth };
}

/** GoWA REST provider — server-side only; never expose credentials to frontend. */
export class GowaWhatsAppProvider implements WhatsAppProvider {
  readonly name = "gowa";

  isConfigured(): boolean {
    return getGowaConfig() !== null;
  }

  async sendText(phone: string, message: string, deviceId?: string): Promise<WhatsAppSendResult> {
    const cfg = getGowaConfig();
    if (!cfg) {
      return { ok: false, error: "GOWA_BASE_URL or GOWA_BASIC_AUTH not configured" };
    }

    const digits = phone.replace(/\D/g, "");
    const payload: Record<string, string> = { phone: digits, message };
    if (deviceId) payload.device_id = deviceId;

    const auth = Buffer.from(cfg.basicAuth, "utf-8").toString("base64");
    try {
      const res = await fetch(`${cfg.baseUrl}/send/message`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return { ok: false, error: `GOWA HTTP ${res.status}: ${text.slice(0, 200)}` };
      }
      const data = (await res.json().catch(() => ({}))) as { message_id?: string; id?: string };
      return { ok: true, messageId: data.message_id || data.id };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "GOWA send failed";
      return { ok: false, error: msg };
    }
  }
}

let _provider: WhatsAppProvider | null = null;

export function getWhatsAppProvider(): WhatsAppProvider {
  if (!_provider) {
    _provider = new GowaWhatsAppProvider();
  }
  return _provider;
}

export function isWhatsAppEnabled(): boolean {
  return getWhatsAppProvider().isConfigured();
}
