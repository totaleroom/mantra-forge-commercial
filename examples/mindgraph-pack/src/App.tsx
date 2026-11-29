import React from 'react';
import NoteListPage from './pages/NoteList';

export default function App() {
  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <header style={{ padding: '16px 24px', borderBottom: '1px solid #eee', background: '#fff' }}>
        <strong>MindGraph</strong>
      </header>
      <NoteListPage />
    </div>
  );
}
