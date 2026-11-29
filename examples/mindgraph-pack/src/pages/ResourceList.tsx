import React, { useEffect, useState } from 'react';
import { listNotes, type Note } from '../lib/api';

export default function NoteListPage() {
  const [items, setItems] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listNotes()
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 24 }}>Loading note…</div>;
  if (error) return <div style={{ padding: 24, color: '#c00' }}>{error}</div>;

  return (
    <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ marginBottom: 16 }}>MindGraph — Note list</h1>
      {items.length === 0 ? (
        <p style={{ color: '#666' }}>No records yet. Wire create flow or seed the database.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: 8 }}>ID</th>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: 8 }}>Name</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id}>
                <td style={{ padding: 8, borderBottom: '1px solid #eee', fontSize: 12 }}>{row.id}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #eee' }}>{row.name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
