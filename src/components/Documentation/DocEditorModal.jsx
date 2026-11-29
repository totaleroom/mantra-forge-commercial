import React, { useState } from 'react';
import { C } from '../../data/configConstants';
import MarkdownContent from './MarkdownContent';

export default function DocEditorModal({ mode, initial, onSave, onClose }) {
  const isChangelog = mode === 'changelog';
  const [title, setTitle] = useState(initial?.title || '');
  const [slug, setSlug] = useState(initial?.slug || '');
  const [version, setVersion] = useState(initial?.version || '1.0.0');
  const [category, setCategory] = useState(initial?.category || (isChangelog ? 'release' : 'wiki'));
  const [audience, setAudience] = useState(initial?.audience || 'all');
  const [content, setContent] = useState(initial?.content || initial?.body || '');
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      if (isChangelog) {
        await onSave({ version, title, body: content, category });
      } else {
        await onSave({ slug, title, content, category, audience });
      }
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ background: C.white, borderRadius: 14, width: '100%', maxWidth: 820, maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 64px rgba(0,0,0,0.2)' }}>
        <div style={{ padding: '20px 24px', borderBottom: `1px solid ${C.outlineVar}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontFamily: C.head, fontSize: 18, color: C.navy }}>
            {isChangelog ? 'New Changelog Entry' : initial?.slug ? 'Edit Article' : 'New Wiki Article'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: C.outline }}>×</button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div style={{ background: '#fdecea', color: C.red, padding: '10px 14px', borderRadius: 8, fontSize: 12 }}>{error}</div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: isChangelog ? '1fr 1fr' : '1fr 1fr 1fr', gap: 12 }}>
            {isChangelog ? (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontFamily: C.mono, fontSize: 10, color: C.outline }}>VERSION</span>
                <input value={version} onChange={(e) => setVersion(e.target.value)} style={inputStyle} />
              </label>
            ) : (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontFamily: C.mono, fontSize: 10, color: C.outline }}>SLUG</span>
                <input value={slug} onChange={(e) => setSlug(e.target.value)} disabled={!!initial?.slug} style={inputStyle} placeholder="my-article-slug" />
              </label>
            )}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontFamily: C.mono, fontSize: 10, color: C.outline }}>TITLE</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontFamily: C.mono, fontSize: 10, color: C.outline }}>CATEGORY</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                {isChangelog ? (
                  <>
                    <option value="release">Release</option>
                    <option value="feature">Feature</option>
                    <option value="fix">Fix</option>
                    <option value="docs">Docs</option>
                  </>
                ) : (
                  <>
                    <option value="wiki">Wiki</option>
                    <option value="operations">Operations</option>
                    <option value="learning-center">Learning Center</option>
                  </>
                )}
              </select>
            </label>
            {!isChangelog && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontFamily: C.mono, fontSize: 10, color: C.outline }}>AUDIENCE</span>
                <select value={audience} onChange={(e) => setAudience(e.target.value)} style={inputStyle}>
                  <option value="all">All users</option>
                  <option value="team">Team tier+</option>
                  <option value="admin">Superadmin only</option>
                </select>
              </label>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setPreview(false)} style={tabStyle(!preview)}>Write</button>
            <button type="button" onClick={() => setPreview(true)} style={tabStyle(preview)}>Preview</button>
          </div>

          {preview ? (
            <div style={{ border: `1px solid ${C.outlineVar}`, borderRadius: 8, padding: 20, minHeight: 280, background: C.surfLow }}>
              <MarkdownContent content={content} />
            </div>
          ) : (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write markdown content..."
              style={{ ...inputStyle, minHeight: 280, resize: 'vertical', fontFamily: C.mono, fontSize: 12, lineHeight: 1.6 }}
            />
          )}
        </div>

        <div style={{ padding: '16px 24px', borderTop: `1px solid ${C.outlineVar}`, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" onClick={onClose} style={{ padding: '8px 16px', border: `1px solid ${C.outlineVar}`, borderRadius: 8, background: C.white, cursor: 'pointer' }}>Cancel</button>
          <button type="button" onClick={handleSave} disabled={saving} style={{ padding: '8px 20px', border: 'none', borderRadius: 8, background: C.orange, color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
            {saving ? 'Saving...' : 'Publish'}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputStyle = {
  padding: '10px 12px',
  border: `1px solid ${C.outlineVar}`,
  borderRadius: 8,
  fontSize: 13,
  fontFamily: 'inherit',
  width: '100%',
  boxSizing: 'border-box',
};

function tabStyle(active) {
  return {
    padding: '6px 14px',
    border: `1px solid ${active ? C.orange : C.outlineVar}`,
    borderRadius: 6,
    background: active ? `${C.orange}11` : C.white,
    color: active ? C.orange : C.onSurfVar,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  };
}
