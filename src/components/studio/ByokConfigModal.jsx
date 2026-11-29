import React, { useState } from 'react';
import {
  Key,
  Check,
  AlertCircle,
  Loader2,
  RefreshCw,
  Server,
  Zap,
  Globe,
  Cpu,
} from 'lucide-react';
import StudioDialog from './ui/StudioDialog';
import {
  BYOK_PROVIDERS,
  inferProviderId,
  saveByokConfig,
  clearByokConfig,
} from '../../lib/byokClient';

export default function ByokConfigModal({
  isOpen,
  onClose,
  initialConfig = null,
  onApply,
}) {
  const [providerId, setProviderId] = useState(
    () => inferProviderId(initialConfig?.providerId, initialConfig?.baseUrl),
  );
  const [baseUrl, setBaseUrl] = useState(
    () => initialConfig?.baseUrl || BYOK_PROVIDERS[0].baseUrl,
  );
  const [apiKey, setApiKey] = useState(() => initialConfig?.apiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [fetchedModels, setFetchedModels] = useState(() => initialConfig?.models || []);
  const [selectedModel, setSelectedModel] = useState(
    () => initialConfig?.selectedModel || '',
  );
  const [verified, setVerified] = useState(() => Boolean(initialConfig?.verified));
  const [verifiedAt, setVerifiedAt] = useState(() => initialConfig?.verifiedAt || null);
  const [lastLatencyMs, setLastLatencyMs] = useState(() => initialConfig?.lastLatencyMs ?? null);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [prevOpen, setPrevOpen] = useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      if (initialConfig) {
        const pId = inferProviderId(initialConfig.providerId, initialConfig.baseUrl);
        setProviderId(pId);
        setBaseUrl(initialConfig.baseUrl || BYOK_PROVIDERS.find((p) => p.id === pId)?.baseUrl || '');
        setApiKey(initialConfig.apiKey || '');
        setFetchedModels(initialConfig.models || []);
        setSelectedModel(initialConfig.selectedModel || '');
        setVerified(Boolean(initialConfig.verified));
        setVerifiedAt(initialConfig.verifiedAt || null);
        setLastLatencyMs(initialConfig.lastLatencyMs ?? null);
      }
      setTestResult(null);
      setFetchError(null);
    }
  }

  if (!isOpen) return null;

  const handleSelectPreset = (preset) => {
    setProviderId(preset.id);
    setBaseUrl(preset.baseUrl);
    if (!selectedModel && preset.defaultModel) {
      setSelectedModel(preset.defaultModel);
    }
    setVerified(false);
    setTestResult(null);
    setFetchError(null);
  };

  // Real live inference test against selected provider, key, and model
  const handleTestKeyAndModel = async () => {
    if (!apiKey.trim() || !selectedModel.trim() || testing) return;
    setTesting(true);
    setTestResult(null);
    setFetchError(null);

    try {
      const res = await fetch('/api/byok/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          baseUrl: baseUrl.trim(),
          apiKey: apiKey.trim(),
          model: selectedModel.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Verifikasi inferensi model gagal');
      }

      setVerified(true);
      setVerifiedAt(data.verifiedAt || new Date().toISOString());
      setLastLatencyMs(data.latencyMs ?? null);
      setTestResult({
        success: true,
        message: `Key & model ${data.model} aktif (${data.latencyMs || 0}ms, respon: "${data.reply || 'OK'}")`,
      });
    } catch (err) {
      setVerified(false);
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  // Fetch remote models live from provider API
  const handleFetchModels = async () => {
    if ((!baseUrl.trim() && providerId === 'custom') || fetching) return;
    setFetching(true);
    setFetchError(null);

    try {
      const res = await fetch('/api/byok/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          baseUrl: baseUrl.trim(),
          apiKey: apiKey.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal memuat daftar model');
      }

      const models = data.models || [];
      setFetchedModels(models);
      if (models.length > 0 && !models.includes(selectedModel)) {
        setSelectedModel(models[0]);
        setVerified(false);
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      setFetching(false);
    }
  };

  const handleApply = (e) => {
    e.preventDefault();
    const saved = saveByokConfig({
      providerId,
      baseUrl: baseUrl.trim(),
      apiKey: apiKey.trim(),
      models: fetchedModels,
      selectedModel: selectedModel.trim(),
      verified,
      verifiedAt,
      lastLatencyMs,
    });
    onApply?.(saved);
    onClose();
  };

  const handleClear = () => {
    clearByokConfig();
    setProviderId('openai');
    setBaseUrl(BYOK_PROVIDERS[0].baseUrl);
    setApiKey('');
    setFetchedModels([]);
    setSelectedModel('');
    setVerified(false);
    setVerifiedAt(null);
    setLastLatencyMs(null);
    setTestResult(null);
    setFetchError(null);
    onApply?.(null);
    onClose();
  };

  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="BYOK AI Harness Engine"
      subtitle="Hubungkan API Key dan uji inferensi model AI Anda sebelum menyusun spesifikasi, pertanyaan awal, PRD, dan handoff."
      icon={<Key className="w-4 h-4" />}
      badge={verified ? 'Verified' : 'BYOK'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleApply} className="p-6 space-y-4 text-xs">
        {/* Provider Presets */}
        <div>
          <label className="text-[11px] font-bold text-on-background mb-1.5 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-secondary" />
            <span>AI Provider</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BYOK_PROVIDERS.map((p) => {
              const isActive = providerId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                    isActive
                      ? 'border-primary bg-primary/5 text-primary font-bold shadow-2xs'
                      : 'border-museum-gray hover:bg-surface-container/50 text-secondary'
                  }`}
                >
                  <div className="text-[11px] truncate">{p.name}</div>
                  <div className="text-[10px] opacity-75 font-body-md truncate">{p.badge}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Base URL Input */}
        <div>
          <label className="block text-[11px] font-bold text-on-background mb-1">
            API Base URL
          </label>
          <div className="relative">
            <Server className="w-3.5 h-3.5 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required={providerId === 'custom'}
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setVerified(false);
              }}
              placeholder="https://api.openai.com/v1"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-museum-gray bg-surface-container-lowest text-on-background font-mono-code text-xs outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* API Key Input */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-on-background">
              API Key
            </label>
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="text-[10px] text-primary hover:underline cursor-pointer"
            >
              {showKey ? 'Sembunyikan' : 'Tampilkan'} Key
            </button>
          </div>
          <div className="relative">
            <Key className="w-3.5 h-3.5 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showKey ? 'text' : 'password'}
              required
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setVerified(false);
              }}
              placeholder="Masukkan API Key provider Anda..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-museum-gray bg-surface-container-lowest text-on-background font-mono-code text-xs outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Model ID Input */}
        <div>
          <label className="block text-[11px] font-bold text-on-background mb-1">
            Model AI Aktif
          </label>
          <div className="relative">
            <Cpu className="w-3.5 h-3.5 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              value={selectedModel}
              onChange={(e) => {
                setSelectedModel(e.target.value);
                setVerified(false);
              }}
              placeholder="Contoh: gpt-4o-mini, claude-3-5-sonnet-latest, gemini-2.5-flash"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-museum-gray bg-surface-container-lowest text-on-background font-mono-code text-xs outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Verification & Model Discovery Bar */}
        <div className="p-3.5 rounded-xl bg-surface-container/50 border border-museum-gray space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFetchModels}
              disabled={fetching || !apiKey.trim()}
              className="px-3 py-1.5 rounded-lg bg-surface border border-museum-gray hover:border-primary/50 text-on-background font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {fetching ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> : <RefreshCw className="w-3.5 h-3.5 text-blue-600" />}
              <span>Muat Model</span>
            </button>

            <button
              type="button"
              onClick={handleTestKeyAndModel}
              disabled={testing || !apiKey.trim() || !selectedModel.trim()}
              className="px-3 py-1.5 rounded-lg bg-surface border border-museum-gray hover:border-primary/50 text-on-background font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> : <Zap className="w-3.5 h-3.5 text-amber-600" />}
              <span>Test Key &amp; Model AI</span>
            </button>
          </div>

          {testResult && (
            <div
              className={`p-2.5 rounded-lg text-xs font-body-md flex items-start gap-2 ${
                testResult.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              {testResult.success ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{testResult.message}</span>
            </div>
          )}

          {fetchError && (
            <div className="p-2.5 rounded-lg text-xs font-body-md bg-red-50 text-red-800 border border-red-200 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{fetchError}</span>
            </div>
          )}

          {fetchedModels.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-on-background">
                <span>Model Tersedia ({fetchedModels.length})</span>
                <span className="text-[10px] text-secondary">Klik untuk memilih</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1 bg-surface-container-lowest rounded-lg border border-museum-gray">
                {fetchedModels.map((m) => {
                  const isPicked = selectedModel === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setSelectedModel(m);
                        setVerified(false);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono-code transition-all cursor-pointer ${
                        isPicked
                          ? 'bg-primary text-white font-bold shadow-2xs'
                          : 'bg-surface hover:bg-surface-container text-secondary border border-museum-gray/60'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-2 border-t border-museum-gray/60 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClear}
            className="py-2 px-3 rounded-xl text-secondary hover:text-red-600 text-xs transition-colors cursor-pointer"
          >
            Hapus Konfigurasi
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-xl border border-museum-gray hover:bg-surface-container text-on-background font-bold text-xs transition-all cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!apiKey.trim() || !selectedModel.trim()}
              className="py-2 px-5 rounded-xl bg-primary hover:bg-primary-accent text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Simpan &amp; Pakai</span>
            </button>
          </div>
        </div>
      </form>
    </StudioDialog>
  );
}
