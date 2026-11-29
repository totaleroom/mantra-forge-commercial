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

export async function fetchIntentProfile() {
  const data = await apiFetch('/api/intent/profile');
  return data.profile;
}

export async function saveIntentProfile({ persona, answers, goals, completed = true }) {
  return apiFetch('/api/intent/profile', {
    method: 'POST',
    body: JSON.stringify({ persona, answers, goals, completed }),
  });
}
