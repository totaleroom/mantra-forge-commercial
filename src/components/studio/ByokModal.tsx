import { CheckCircle2, RefreshCw, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  BYOK_PROVIDERS,
  clearByokConfig,
  saveByokConfig,
  type ByokConfig,
} from '../../lib/byokClient.js';
import { ModalDialog } from '../ui/ModalDialog.js';
import { ValidationField } from '../ui/ValidationField.js';

interface ByokModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: ByokConfig | null;
  onSave: (cfg: ByokConfig | null) => void;
  onSwitchLiveMode: () => void;
}

export function ByokModal(props: ByokModalProps) {
  return (
    <ModalDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title="Konfigurasi BYOK AI"
      description="Kunci API disimpan hanya di browser Anda dan diteruskan per request saat Mode Live aktif."
      maxWidthClass="max-w-lg"
    >
      {props.open && (
        <ByokModalForm
          key={`${props.config?.providerId || 'openai'}-${props.config?.updatedAt || 'init'}`}
          {...props}
        />
      )}
    </ModalDialog>
  );
}

function ByokModalForm({ onOpenChange, config, onSave, onSwitchLiveMode }: ByokModalProps) {
  const initialProvider = config?.providerId || 'openai';
  const initialDef = BYOK_PROVIDERS.find((p) => p.id === initialProvider) || BYOK_PROVIDERS[0];

  const [providerId, setProviderId] = useState(initialProvider);
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl || initialDef.baseUrl);
  const [apiKey, setApiKey] = useState(config?.apiKey || '');
  const [selectedModel, setSelectedModel] = useState(
    config?.selectedModel || initialDef.defaultModel
  );
  const [models, setModels] = useState<string[]>(config?.models || []);
  const [submitted, setSubmitted] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleProviderChange = (nextId: string) => {
    const def = BYOK_PROVIDERS.find((p) => p.id === nextId);
    setProviderId(nextId);
    if (def) {
      setBaseUrl(def.baseUrl);
      if (def.defaultModel) setSelectedModel(def.defaultModel);
    }
    setFeedback(null);
  };

  const handleFetchModels = async () => {
    setFeedback(null);
    setFetchingModels(true);
    try {
      const res = await fetch('/api/byok/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          apiKey: apiKey.trim(),
          baseUrl: baseUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        models?: string[];
        count?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Gagal mengambil model (HTTP ${res.status})`);
      }
      const nextModels = Array.isArray(data.models) ? data.models : [];
      setModels(nextModels);
      if (nextModels.length > 0 && !selectedModel.trim()) {
        setSelectedModel(nextModels[0]);
      }
      setFeedback({ ok: true, text: `Berhasil memuat ${nextModels.length} model.` });
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal mengambil daftar model.',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestAndSave = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFeedback(null);
    if (!apiKey.trim() || !selectedModel.trim()) {
      setFeedback({ ok: false, text: 'API key dan nama model wajib diisi.' });
      return;
    }

    setTesting(true);
    try {
      const res = await fetch('/api/byok/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          apiKey: apiKey.trim(),
          model: selectedModel.trim(),
          baseUrl: baseUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        verifiedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Koneksi gagal (HTTP ${res.status})`);
      }

      const saved = saveByokConfig({
        providerId,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        selectedModel: selectedModel.trim(),
        models,
        verified: true,
        verifiedAt: data.verifiedAt || new Date().toISOString(),
        lastLatencyMs: data.latencyMs ?? null,
      });
      onSave(saved);
      onSwitchLiveMode();
      setFeedback({
        ok: true,
        text: `Terverifikasi dalam ${data.latencyMs ?? 0}ms. Mode Live BYOK aktif.`,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Pengujian koneksi BYOK gagal.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    clearByokConfig();
    setApiKey('');
    setModels([]);
    onSave(null);
    setFeedback({ ok: true, text: 'Kredensial BYOK lokal dihapus.' });
  };

  return (
    <form onSubmit={(e) => void handleTestAndSave(e)} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="byok-provider" className="block text-xs font-semibold text-[#1c1b1b]">
          Provider AI
        </label>
        <select
          id="byok-provider"
          value={providerId}
          onChange={(e) => handleProviderChange(e.target.value)}
          className="w-full rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-2.5 text-sm text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
        >
          {BYOK_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.badge})
            </option>
          ))}
        </select>
      </div>

      <ValidationField
        label="Base URL Endpoint"
        constraintHint="Opsional untuk provider standar, wajib untuk Custom Proxy HTTPS"
        value={baseUrl}
        onChange={(e) => setBaseUrl(e.target.value)}
        placeholder="https://api.openai.com/v1"
      />

      <ValidationField
        label="API Key"
        type="password"
        constraintHint="Wajib diisi · Tidak pernah ditulis ke basis data server"
        value={apiKey}
        onChange={(e) => setApiKey(e.target.value)}
        errorMessage={!apiKey.trim() ? 'API Key wajib diisi.' : null}
        submitted={submitted}
        placeholder="sk-..."
        autoComplete="off"
        required
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="byok-model" className="text-xs font-semibold text-[#1c1b1b]">
            Model ID
          </label>
          <button
            type="button"
            disabled={fetchingModels}
            onClick={() => void handleFetchModels()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-2.5 py-1 text-[11px] font-semibold text-[#1c1b1b] hover:bg-[#f0eded] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${fetchingModels ? 'animate-spin' : ''}`} />
            {fetchingModels ? 'Memuat...' : 'Ambil Model'}
          </button>
        </div>

        {models.length > 0 && (
          <select
            aria-label="Pilih dari katalog model"
            value={models.includes(selectedModel) ? selectedModel : ''}
            onChange={(e) => {
              if (e.target.value) setSelectedModel(e.target.value);
            }}
            className="w-full rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-3 py-2 text-xs text-[#1c1b1b]"
          >
            <option value="">-- Pilih dari {models.length} model tersedia --</option>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}

        <input
          id="byok-model"
          type="text"
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
          placeholder="gpt-4o-mini atau claude-sonnet-4-20250514"
          required
          className="field-input w-full rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-2.5 font-mono text-xs text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
        />
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-3 py-2 text-xs ${
            feedback.ok
              ? 'border-[#15803d]/30 bg-[#15803d]/10 text-[#15803d]'
              : 'border-[#b91c1c]/30 bg-[#b91c1c]/10 text-[#b91c1c]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f0eded]">
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] px-3 py-2 text-xs font-semibold text-[#444748] hover:bg-[#f0eded]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Hapus Kunci
        </button>

        <button
          type="submit"
          disabled={testing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {testing ? 'Menguji koneksi...' : 'Uji & Simpan BYOK'}
        </button>
      </div>
    </form>
  );
}
