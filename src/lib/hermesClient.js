/**
 * Hermes VPS bridge client — builds base URL and attaches x-hermes-token.
 */

export function buildHermesBaseUrl(vps = {}) {
  const host = String(vps.vpsHost || '').trim();
  if (!host) return '';

  if (host.startsWith('http://') || host.startsWith('https://')) {
    return host.replace(/\/$/, '');
  }

  const port = String(vps.vpsPort || '443').trim();
  const useTls = port === '443' || port === '8443' || host.includes('mantraroom.my.id');
  const protocol = useTls ? 'https' : 'http';
  const hidePort =
    (useTls && port === '443') ||
    (!useTls && port === '80') ||
    port === '';
  const portSuffix = hidePort ? '' : `:${port}`;
  return `${protocol}://${host}${portSuffix}`;
}

export function hermesRequestHeaders(vps = {}) {
  const headers = {};
  const token = String(vps.vpsToken || '').trim();
  if (token) headers['x-hermes-token'] = token;
  return headers;
}

export async function fetchHermes(vps, path, options = {}) {
  const base = buildHermesBaseUrl(vps);
  if (!base) throw new Error('Hermes VPS host is not configured');

  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...hermesRequestHeaders(vps),
      ...(options.headers || {}),
    },
  });
  return res;
}
