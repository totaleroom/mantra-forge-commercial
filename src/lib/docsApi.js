const API_BASE = import.meta.env.VITE_API_URL || '';

async function docsFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.detail ? `${data.error} (${data.detail})` : (data.error || `Request failed (${res.status})`);
    throw new Error(msg);
  }
  return data;
}

export function fetchDocPages(category) {
  const q = category ? `?category=${encodeURIComponent(category)}` : '';
  return docsFetch(`/api/docs/pages${q}`);
}

export function fetchDocPage(slug) {
  return docsFetch(`/api/docs/pages/${encodeURIComponent(slug)}`);
}

export function fetchChangelog() {
  return docsFetch('/api/docs/changelog');
}

export function createDocPage(payload) {
  return docsFetch('/api/docs/pages', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateDocPage(slug, payload) {
  return docsFetch(`/api/docs/pages/${encodeURIComponent(slug)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteDocPage(slug) {
  return docsFetch(`/api/docs/pages/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

export function createChangelogEntry(payload) {
  return docsFetch('/api/docs/changelog', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateChangelogEntry(id, payload) {
  return docsFetch(`/api/docs/changelog/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export const DOC_SECTIONS = [
  { id: 'wiki', label: 'Wiki', icon: '📖', description: 'Product docs, quick start, and integrations' },
  { id: 'operations', label: 'Operations Guide', icon: '🛠️', description: 'Team tier runbooks for admins' },
  { id: 'learning-center', label: 'Learning Center', icon: '🧠', description: 'Parameter & stack reference' },
  { id: 'changelog', label: 'Changelog', icon: '📋', description: 'Release notes & updates' },
];
