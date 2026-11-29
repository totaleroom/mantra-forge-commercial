const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateIp(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length === 4 && parts.every((p) => Number.isInteger(p) && p >= 0 && p <= 255)) {
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true; // loopback
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true; // link-local + cloud metadata
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // CGNAT
    if (parts.every((p) => p === 0)) return true;
    if (parts.every((p) => p === 255)) return true;
  }
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // ULA
  if (lower.startsWith("fe80")) return true; // link-local
  return false;
}

/**
 * Validates that a user-supplied URL is safe to fetch/forward: http(s) scheme
 * only, no loopback/private/link-local/metadata IPs, no internal TLDs.
 */
export function isSafeUrl(raw: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return false;
  if (BLOCKED_HOSTNAMES.has(host)) return false;
  if (isPrivateIp(host)) return false;
  if (host.endsWith(".local") || host.endsWith(".internal")) return false;
  return true;
}

/** Normalize and validate a user-supplied outbound API base URL (blocks SSRF). */
export function resolveOutboundBase(
  raw: string,
): { ok: true; base: string } | { ok: false } {
  if (!raw || typeof raw !== "string") return { ok: false };
  let base = raw.trim();
  if (!base) return { ok: false };
  if (!base.startsWith("http://") && !base.startsWith("https://")) {
    base = `http://${base}`;
  }
  if (!isSafeUrl(base)) return { ok: false };
  return { ok: true, base };
}
