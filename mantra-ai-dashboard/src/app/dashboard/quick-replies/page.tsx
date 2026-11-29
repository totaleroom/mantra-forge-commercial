'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Item = { id: string; name: string; shortcut: string | null; body: string; enabled: boolean };

export default function QuickRepliesPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState('');
  const [shortcut, setShortcut] = useState('');
  const [body, setBody] = useState('');

  const load = () =>
    fetch('/api/quick-replies')
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));

  useEffect(() => {
    void load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/quick-replies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, shortcut: shortcut || undefined, body }),
    });
    setName('');
    setShortcut('');
    setBody('');
    await load();
  }

  return (
    <div className="space-y-6 pb-4">
      <div>
        <p className="forge-eyebrow">Phase 2</p>
        <h1 className="forge-title">Quick Replies</h1>
        <p className="forge-subtitle mt-1">
          Ketik shortcut di Inbox saat takeover, misalnya <code>/harga</code>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tambah template</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nama</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>Shortcut</Label>
                <Input placeholder="/harga" value={shortcut} onChange={(e) => setShortcut(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Isi pesan</Label>
              <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} required />
            </div>
            <Button type="submit">Simpan</Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {items.map((item) => (
          <Card key={item.id} className="p-4">
            <div className="flex justify-between gap-2">
              <p className="font-semibold text-[#1c1b1b]">{item.name}</p>
              {item.shortcut && <span className="forge-badge">{item.shortcut}</span>}
            </div>
            <p className="text-sm text-[#444748] mt-2 whitespace-pre-wrap">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
