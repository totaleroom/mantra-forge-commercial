import { getApiBase } from './settingsApi.js';

async function apiFetch(path, options = {}) {
  const res = await fetch(`${getApiBase()}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHandoverSessions(workspaceId) {
  const qs = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
  const data = await apiFetch(`/api/handover/sessions${qs}`);
  return data.sessions || [];
}

export async function createHandoverSession(payload) {
  const data = await apiFetch('/api/handover/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.session;
}

export async function updateHandoverSession(id, payload) {
  const data = await apiFetch(`/api/handover/sessions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.session;
}

export async function verifyHandoverSession(id, payload = {}) {
  const data = await apiFetch(`/api/handover/sessions/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { report: data.report, session: data.session };
}
