const API_BASE = import.meta.env.VITE_API_URL || '';

export interface Note {
  id: string;
  name?: string;
  createdAt?: string;
  updatedAt?: string;
}

export async function listNotes(): Promise<Note[]> {
  const res = await fetch(`${API_BASE}/api/note`);
  if (!res.ok) throw new Error(`Failed to load note`);
  const data = await res.json();
  return data.items || [];
}

export async function createNote(body: Partial<Note>): Promise<Note> {
  const res = await fetch(`${API_BASE}/api/note`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Failed to create note`);
  return res.json();
}
