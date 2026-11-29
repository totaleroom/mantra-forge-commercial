/** Server-side Hermes bridge URL + token headers (admin verify). */

export function buildHermesBaseUrl(vps: {
  vpsHost?: string;
  vpsPort?: string;
}): string {
  const host = String(vps.vpsHost || "").trim();
  if (!host) return "";

  if (host.startsWith("http://") || host.startsWith("https://")) {
    return host.replace(/\/$/, "");
  }

  const port = String(vps.vpsPort || "443").trim();
  const useTls = port === "443" || port === "8443" || host.includes("mantraroom.my.id");
  const protocol = useTls ? "https" : "http";
  const hidePort =
    (useTls && port === "443") ||
    (!useTls && port === "80") ||
    port === "";
  const portSuffix = hidePort ? "" : `:${port}`;
  return `${protocol}://${host}${portSuffix}`;
}

export function hermesRequestHeaders(vps: { vpsToken?: string }): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = String(vps.vpsToken || "").trim();
  if (token) headers["x-hermes-token"] = token;
  return headers;
}
