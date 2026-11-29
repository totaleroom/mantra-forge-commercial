'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { PERSONA_PRESETS, MEMORY_MODES } from '@/data/persona-presets';

type BotConfig = {
  displayName: string;
  persona: string;
  personaPreset: string;
  greeting: string | null;
  outsideHoursReply: string | null;
  fallbackReply: string | null;
  rejectReply: string | null;
  handoffKeywords: string[];
  blockedKeywords: string[];
  businessHoursStart: string;
  businessHoursEnd: string;
  timezone: string;
  maxReplyLength: number;
  maxOutputTokens: number;
  memoryMode: string;
  maxHistoryMessages: number;
  maxRagChunks: number;
  episodicEnabled: boolean;
  tokenBudgetDaily: number;
  ragEnabled: boolean;
  similarityThreshold: number;
  aiEnabled: boolean;
  automationMode: string;
  automationDelaySec: number;
  temperature: number;
  rateLimitPerMinute: number;
};

export default function BotConfigPage() {
  const [config, setConfig] = useState<BotConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/bot-config')
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => setMessage('Gagal memuat konfigurasi'));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch('/api/bot-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...config,
          handoffKeywords: config.handoffKeywords,
          blockedKeywords: config.blockedKeywords,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      const updated = await res.json();
      setConfig(updated);
      setMessage('Konfigurasi tersimpan.');
    } catch {
      setMessage('Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  function update<K extends keyof BotConfig>(key: K, value: BotConfig[K]) {
    if (!config) return;
    setConfig({ ...config, [key]: value });
  }

  if (!config) {
    return <p className="forge-subtitle">Memuat...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1c1b1b]">Bot Config</h1>
        <p className="forge-subtitle text-sm mt-1">
          Atur persona dan aturan chatbot — tanpa coding
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identitas</CardTitle>
            <CardDescription>Nama dan gaya bicara asisten</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="displayName">Nama tampilan</Label>
              <Input
                id="displayName"
                value={config.displayName}
                onChange={(e) => update('displayName', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Preset persona</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={config.personaPreset || 'sales'}
                onChange={(e) => {
                  const preset = e.target.value;
                  update('personaPreset', preset);
                  if (preset !== 'custom' && preset in PERSONA_PRESETS) {
                    update('persona', PERSONA_PRESETS[preset as keyof typeof PERSONA_PRESETS].persona);
                  }
                }}
              >
                {Object.entries(PERSONA_PRESETS).map(([id, p]) => (
                  <option key={id} value={id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Custom — edit manual</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="persona">Persona / instruksi sistem</Label>
              <Textarea
                id="persona"
                rows={5}
                value={config.persona}
                onChange={(e) => update('persona', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="greeting">Sapaan default</Label>
              <Textarea
                id="greeting"
                rows={2}
                value={config.greeting || ''}
                onChange={(e) => update('greeting', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Jam Operasional</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start">Mulai</Label>
              <Input
                id="start"
                value={config.businessHoursStart}
                onChange={(e) => update('businessHoursStart', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end">Selesai</Label>
              <Input
                id="end"
                value={config.businessHoursEnd}
                onChange={(e) => update('businessHoursEnd', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tz">Timezone</Label>
              <Input
                id="tz"
                value={config.timezone}
                onChange={(e) => update('timezone', e.target.value)}
              />
            </div>
            <div className="md:col-span-3 space-y-2">
              <Label htmlFor="outside">Balasan di luar jam kerja</Label>
              <Textarea
                id="outside"
                rows={2}
                value={config.outsideHoursReply || ''}
                onChange={(e) => update('outsideHoursReply', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Automation Global</CardTitle>
            <CardDescription>Default untuk semua chat (bisa override per chat di Inbox)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Mode otomatis</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={(config as BotConfig).automationMode || 'auto'}
                onChange={(e) => update('automationMode', e.target.value)}
              >
                <option value="auto">Auto — AI balas segera</option>
                <option value="off">Off — hanya human/Hermes</option>
                <option value="delay">Delay — tunggu N detik sebelum AI balas</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Delay (detik)</Label>
              <Input
                type="number"
                min={0}
                max={3600}
                value={config.automationDelaySec ?? 30}
                onChange={(e) => update('automationDelaySec', Number(e.target.value))}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Memori & Token</CardTitle>
            <CardDescription>Kontrol ingatan AI — hemat token, isolasi per chat</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Tipe memori global</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={config.memoryMode || 'hybrid'}
                onChange={(e) => update('memoryMode', e.target.value)}
              >
                {MEMORY_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.desc}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">Max history</Label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={config.maxHistoryMessages ?? 8}
                  onChange={(e) => update('maxHistoryMessages', Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Max RAG chunks</Label>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  value={config.maxRagChunks ?? 3}
                  onChange={(e) => update('maxRagChunks', Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Max output tokens</Label>
                <Input
                  type="number"
                  min={50}
                  max={2000}
                  value={config.maxOutputTokens ?? 300}
                  onChange={(e) => update('maxOutputTokens', Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Budget token/hari</Label>
                <Input
                  type="number"
                  min={1000}
                  value={config.tokenBudgetDaily ?? 50000}
                  onChange={(e) => update('tokenBudgetDaily', Number(e.target.value))}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#444748]">
              <input
                type="checkbox"
                checked={config.episodicEnabled ?? true}
                onChange={(e) => update('episodicEnabled', e.target.checked)}
              />
              Episodic memory (ringkasan thread)
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI & RAG</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 text-sm text-[#444748]">
              <input
                type="checkbox"
                checked={config.aiEnabled}
                onChange={(e) => update('aiEnabled', e.target.checked)}
              />
              AI auto-reply aktif
            </label>
            <label className="flex items-center gap-2 text-sm text-[#444748]">
              <input
                type="checkbox"
                checked={config.ragEnabled}
                onChange={(e) => update('ragEnabled', e.target.checked)}
              />
              Gunakan Knowledge Base (RAG)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Temperature</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="2"
                  value={config.temperature ?? 0.5}
                  onChange={(e) => update('temperature', Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label>Similarity threshold</Label>
                <Input
                  id="threshold"
                  type="number"
                  step="0.01"
                  min="0.5"
                  max="0.99"
                  value={config.similarityThreshold}
                  onChange={(e) => update('similarityThreshold', Number(e.target.value))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fallback">Balasan fallback</Label>
              <Textarea
                id="fallback"
                rows={2}
                value={config.fallbackReply || ''}
                onChange={(e) => update('fallbackReply', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Screening</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="handoff">Keyword handoff (pisahkan koma)</Label>
              <Input
                id="handoff"
                value={config.handoffKeywords.join(', ')}
                onChange={(e) =>
                  update(
                    'handoffKeywords',
                    e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="blocked">Keyword diblokir</Label>
              <Input
                id="blocked"
                value={config.blockedKeywords.join(', ')}
                onChange={(e) =>
                  update(
                    'blockedKeywords',
                    e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
          </Button>
          {message && <p className="text-sm forge-subtitle">{message}</p>}
        </div>
      </form>
    </div>
  );
}
