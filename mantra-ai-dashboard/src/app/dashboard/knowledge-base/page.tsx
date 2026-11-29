'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type KbItem = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  _count: { chunks: number };
};

type Hit = { title: string; content: string; similarity: number };

export default function KnowledgeBasePage() {
  const [items, setItems] = useState<KbItem[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('faq');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [testQuery, setTestQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [uploading, setUploading] = useState(false);

  const load = () =>
    fetch('/api/kb')
      .then((r) => r.json())
      .then((data) => setItems(data.items || []));

  useEffect(() => {
    void load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch('/api/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, category }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setMessage(`Tersimpan dengan ${data.chunks} chunk.`);
      setTitle('');
      setContent('');
      await load();
    } catch {
      setMessage('Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', file.name);
    fd.append('category', category);
    try {
      const res = await fetch('/api/kb/upload', { method: 'POST', body: fd });
      const data = await res.json();
      setMessage(`PDF/TXT: ${data.chunks} chunks. Preview: ${data.preview?.slice(0, 80)}...`);
      await load();
    } catch {
      setMessage('Upload gagal.');
    } finally {
      setUploading(false);
    }
  }

  async function handleTestSearch() {
    const res = await fetch('/api/kb/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: testQuery, threshold: 0.6 }),
    });
    const data = await res.json();
    setHits(data.hits || []);
  }

  return (
    <div className="space-y-6 pb-4">
      <div>
        <p className="forge-eyebrow">Phase 3</p>
        <h1 className="forge-title">Knowledge Base</h1>
        <p className="forge-subtitle mt-1">RAG + pgvector + embedding cache</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Test Search</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Input
            className="flex-1 min-w-[200px]"
            placeholder="Coba tanya: berapa harga?"
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
          />
          <Button type="button" variant="accent" onClick={() => void handleTestSearch()}>
            Cari
          </Button>
        </CardContent>
        {hits.length > 0 && (
          <CardContent className="pt-0 space-y-2">
            {hits.map((h, i) => (
              <div key={i} className="text-sm border border-[#cac4d0] rounded-lg p-3 bg-[#f6f3f2]">
                <p className="font-medium text-[#1c1b1b]">
                  {h.title}{' '}
                  <span className="text-[#ff4400] text-xs">{(h.similarity * 100).toFixed(0)}%</span>
                </p>
                <p className="text-[#444748] mt-1 line-clamp-3">{h.content}</p>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Upload PDF / TXT</CardTitle>
        </CardHeader>
        <CardContent>
          <Input type="file" accept=".pdf,.txt,.md" onChange={handleUpload} disabled={uploading} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tambah Manual</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Judul</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Kategori</Label>
              <select
                className="h-9 w-full rounded-[8px] border border-[#cac4d0] bg-white px-3 text-sm"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="faq">FAQ</option>
                <option value="pricing">Pricing</option>
                <option value="product">Product</option>
                <option value="workflow">Workflow</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Konten</Label>
              <Textarea rows={6} value={content} onChange={(e) => setContent(e.target.value)} required />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan & Embed'}
            </Button>
            {message && <p className="text-sm text-[#79747e]">{message}</p>}
          </form>
        </CardContent>
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-[#1c1b1b] mb-4">Dokumen ({items.length})</h2>
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="border border-[#cac4d0] rounded-lg p-3 bg-white">
              <div className="flex justify-between gap-2">
                <p className="font-medium text-[#1c1b1b]">{item.title}</p>
                <span className="text-xs text-[#79747e]">{item._count.chunks} chunks</span>
              </div>
              <p className="text-sm text-[#444748] mt-2 line-clamp-2">{item.content}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
