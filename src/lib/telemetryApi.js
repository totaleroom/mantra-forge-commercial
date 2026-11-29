import { getApiBase } from './settingsApi.js';

export async function submitLearningFeedback({
  projectName,
  fileKey,
  rating,
  comment,
  source = 'feedback_card',
  userEdits,
  success = true,
}) {
  const res = await fetch(`${getApiBase()}/api/telemetry/feedback`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      projectName,
      fileKey,
      rating,
      comment,
      source,
      userEdits,
      success,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Feedback failed (${res.status})`);
  }
  return data;
}
