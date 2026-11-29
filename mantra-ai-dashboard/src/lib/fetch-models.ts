import { PMAP, type ProviderRuntimeConfig } from '@/data/providers';

export type FetchedModel = { id: string; name: string };

export async function fetchProviderModels(
  cfg: ProviderRuntimeConfig
): Promise<FetchedModel[]> {
  const provider = PMAP[cfg.providerId];
  if (!provider) {
    throw new Error(`Unknown provider: ${cfg.providerId}`);
  }

  const apiKey = cfg.apiKey || cfg.providerKeys[cfg.providerId] || '';
  if (provider.needsKey && !apiKey) {
    throw new Error('API key required');
  }

  if (!provider.modelsEp && cfg.providerId !== 'custom') {
    return provider.pinned;
  }

  let url = '';
  let authType: 'bearer' | 'x-api-key' | 'query' = 'bearer';
  let path: string | null = 'data';
  let field = 'id';
  let transformFn: ((id: string) => string) | undefined;

  if (cfg.providerId === 'custom') {
    if (!cfg.customBase) throw new Error('Custom Base URL required');
    let cBase = cfg.customBase.replace(/\/$/, '');
    if (!cBase.startsWith('http://') && !cBase.startsWith('https://')) {
      cBase = `http://${cBase}`;
    }
    url = `${cBase}/models`;
  } else if (provider.modelsEp) {
    url = provider.modelsEp.url;
    authType = provider.modelsEp.auth;
    path = provider.modelsEp.path;
    field = provider.modelsEp.field;
    transformFn = provider.modelsEp.transform;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(provider.extraHeaders || {}),
  };

  if (authType === 'bearer' && apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else if (authType === 'x-api-key' && apiKey) {
    headers['x-api-key'] = apiKey;
  } else if (authType === 'query' && apiKey) {
    url = `${url}${url.includes('?') ? '&' : '?'}key=${apiKey}`;
  }

  const res = await fetch(url, { method: 'GET', headers });
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string }; message?: string };
      errText = errJson.error?.message || errJson.message || errText;
    } catch {
      // ignore
    }
    throw new Error(errText);
  }

  const data = await res.json();
  let rawList: unknown = data;
  if (path && cfg.providerId !== 'custom') {
    rawList = (data as Record<string, unknown>)[path] || [];
  } else if (cfg.providerId === 'custom') {
    const d = data as { data?: unknown; models?: unknown };
    rawList = d.data || d.models || (Array.isArray(data) ? data : []);
  }

  let list: unknown[];
  if (Array.isArray(rawList)) {
    list = rawList;
  } else if (Array.isArray(data)) {
    list = data;
  } else {
    throw new Error('Expected models array');
  }

  const models: FetchedModel[] = [];
  for (const item of list) {
    const row = item as Record<string, string>;
    let id = row[field] || row.id || row.name || '';
    if (transformFn && id) id = transformFn(id);
    if (!id) continue;
    const name = row.name || row.id || id;
    if (id.includes('embed') || id.includes('tts') || id.includes('whisper')) continue;
    models.push({ id, name });
  }

  return models.sort((a, b) => a.name.localeCompare(b.name));
}
