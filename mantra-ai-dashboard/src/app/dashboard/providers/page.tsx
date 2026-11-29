'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ProviderDef } from '@/data/providers';

type PublicConfig = {
  providerId: string;
  model: string;
  customBase: string;
  customModel: string;
  apiKeyMasked: string;
  effectiveModel: string;
  activeProviderName: string;
  providerFetchedModels: Record<string, Array<{ id: string; name: string }>>;
  providerModels: Record<string, string>;
};

export default function ProvidersPage() {
  const [providers, setProviders] = useState<ProviderDef[]>([]);
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [customBase, setCustomBase] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [model, setModel] = useState('');
  const [fetching, setFetching] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState('');

  const active = providers.find((p) => p.id === cfg?.providerId);

  const load = useCallback(async () => {
    const res = await fetch('/api/providers');
    const data = await res.json();
    setProviders(data.providers || []);
    setCfg(data.config);
    setModel(data.config?.model || '');
    setCustomBase(data.config?.customBase || '');
    setCustomModel(data.config?.customModel || '');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(patch: Record<string, unknown>) {
    setMessage('');
    const res = await fetch('/api/providers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || 'Gagal menyimpan');
      return;
    }
    setCfg(data.config);
    setMessage('Tersimpan.');
    setApiKey('');
  }

  async function handleFetchModels() {
    setFetching(true);
    setMessage('');
    try {
      const res = await fetch('/api/providers/fetch-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: cfg?.providerId,
          apiKey: apiKey || undefined,
          customBase,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(`Fetched ${data.models?.length || 0} models.`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Fetch gagal');
    } finally {
      setFetching(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setMessage('');
    try {
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: cfg?.providerId,
          model,
          apiKey: apiKey || undefined,
          customBase,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage(`Test OK: ${data.sample}`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Test gagal');
    } finally {
      setTesting(false);
    }
  }

  if (!cfg) return <p className="forge-subtitle">Memuat...</p>;

  const fetched = cfg.providerFetchedModels[cfg.providerId] || [];
  const pinned = active?.pinned || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1c1b1b]">BYOK Providers</h1>
        <p className="forge-subtitle text-sm mt-1">
          Sistem provider sama seperti Mantra Forge — auto-fetch model, custom endpoint
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Provider aktif</CardTitle>
          <CardDescription>Key disimpan terenkripsi di server</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Provider</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={cfg.providerId}
                onChange={(e) => void save({ providerId: e.target.value })}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon} {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>API Key {cfg.apiKeyMasked && `(tersimpan: ${cfg.apiKeyMasked})`}</Label>
              <Input
                type="password"
                placeholder={active?.keyPh}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <p className="text-xs text-[#79747e]">{active?.keyHint}</p>
            </div>
          </div>

          {active?.customBase && (
            <div className="space-y-2">
              <Label>Custom Base URL</Label>
              <Input
                value={customBase}
                onChange={(e) => setCustomBase(e.target.value)}
                placeholder="https://your-api.com/v1"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Model</Label>
              <select
                className="h-10 w-full rounded-lg border border-[#cac4d0] bg-white px-3 text-sm text-[#1c1b1b]"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                <optgroup label="Pinned">
                  {pinned.map((m) => (
                    <option key={m.id || m.name} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
                {fetched.length > 0 && (
                  <optgroup label="Synced">
                    {fetched.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Custom Model ID (opsional)</Label>
              <Input value={customModel} onChange={(e) => setCustomModel(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() =>
                void save({
                  providerId: cfg.providerId,
                  model,
                  apiKey: apiKey || undefined,
                  customBase,
                  customModel,
                })
              }
            >
              Simpan
            </Button>
            <Button type="button" variant="outline" disabled={fetching} onClick={() => void handleFetchModels()}>
              {fetching ? 'Fetching...' : 'Fetch Models'}
            </Button>
            <Button type="button" variant="secondary" disabled={testing} onClick={() => void handleTest()}>
              {testing ? 'Testing...' : 'Test Connection'}
            </Button>
          </div>

          {message && <p className="text-sm forge-subtitle">{message}</p>}
          <p className="text-xs text-[#79747e]">
            Model efektif: <code className="text-[#ff4400]">{cfg.effectiveModel}</code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
