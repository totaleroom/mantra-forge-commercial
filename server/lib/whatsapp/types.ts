/** WhatsApp provider abstraction — all business logic routes through here. */

export type WhatsAppSendResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string };

export interface WhatsAppProvider {
  readonly name: string;
  sendText(phone: string, message: string, deviceId?: string): Promise<WhatsAppSendResult>;
  isConfigured(): boolean;
}

export function phoneToJid(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `${digits}@s.whatsapp.net`;
}

export function jidToPhone(jid: string): string {
  return jid.split("@")[0]?.replace(/\D/g, "") || "";
}
