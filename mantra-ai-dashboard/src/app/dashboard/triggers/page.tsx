'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Trigger = {
  id: string;
  name: string;
  keywords: string[];
  matchMode: string;
  action: string;
  replyTemplate: string | null;
  delaySeconds: number | null;
  enabled: boolean;
  priority: number;
};

export default function TriggersPage() {
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [action, setAction] = useState('auto_reply');
  const [replyTemplate, setReplyTemplate] = useState('');

  async function load() {
    const res = await fetch('/api/triggers');
    const data = await res.json();
    setTriggers(data.triggers || []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/triggers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        keywords: keywords.split(',').map((s) => s.trim()).filter(Boolean),
        action,
        replyTemplate: replyTemplate || undefined,
        matchMode: 'any',
        priority: 10,
      }),
    });
    setName('');
    setKeywords('');
    setReplyTemplate('');
    await load();
  }

  async function toggleEnabled(t: Trigger) {
    await fetch(`/api/triggers/${t.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !t.enabled }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1c1b1b]">Keyword Triggers</h1>
        <p className="forge-subtitle text-sm mt-1">
          Atur respons otomatis berdasarkan kata kunci — handoff, delay, atau balasan template
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tambah Trigger</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <div className="space-y-2">
              <Label>Nama</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Keywords (pisahkan koma)</Label>
              <Input
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="harga, promo, diskon"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Aksi</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="auto_reply">Auto reply (template)</option>
                <option value="handoff">Handoff ke human</option>
                <option value="set_mode_off">Matikan AI</option>
                <option value="set_mode_delay">Delay balasan</option>
                <option value="tag">Tag kontak</option>
              </select>
            </div>
            {action === 'auto_reply' && (
              <div className="space-y-2">
                <Label>Template balasan</Label>
                <Textarea value={replyTemplate} onChange={(e) => setReplyTemplate(e.target.value)} rows={3} />
              </div>
            )}
            <Button type="submit">Tambah</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-[#1c1b1b] mb-4">Trigger aktif ({triggers.length})</h2>
        <div className="space-y-3">
          {triggers.map((t) => (
            <div key={t.id} className="border border-[#cac4d0] rounded-lg p-3 flex justify-between gap-4">
              <div>
                <p className="font-medium text-[#1c1b1b]">{t.name}</p>
                <p className="text-xs text-[#79747e]">{t.keywords.join(', ')}</p>
                <p className="text-xs text-[#ff4400] mt-1">{t.action}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void toggleEnabled(t)}>
                {t.enabled ? 'On' : 'Off'}
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
