import { useState, useEffect, useCallback } from 'react';
import {
  RefreshCw,
  Download,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Server,
  CreditCard,
  ShieldCheck,
  Database,
} from 'lucide-react';

function StatusBadge({ status }) {
  if (status === 'ok' || status === 'healthy') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
        <CheckCircle2 className="w-3 h-3" />
        OK
      </span>
    );
  }
  if (status === 'warn' || status === 'degraded') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
        <AlertTriangle className="w-3 h-3" />
        WARN
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
      <XCircle className="w-3 h-3" />
      FAIL
    </span>
  );
}

function formatUptime(sec) {
  if (sec == null) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function HealthDiagnosticsPanel() {
  const [diag, setDiag] = useState(null);
  const [authDiag, setAuthDiag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runDiagnostics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sysRes, authRes] = await Promise.all([
        fetch('/api/system/diagnostics', { credentials: 'include' }),
        fetch('/api/auth/diagnostics', { credentials: 'include' }),
      ]);
      if (!sysRes.ok) throw new Error(`HTTP ${sysRes.status}`);
      const sysData = await sysRes.json();
      const authData = authRes.ok ? await authRes.json() : null;
      setDiag(sysData);
      setAuthDiag(authData);
    } catch (e) {
      setError(e?.message || 'Gagal memuat diagnostics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [sysRes, authRes] = await Promise.all([
          fetch('/api/system/diagnostics', { credentials: 'include' }),
          fetch('/api/auth/diagnostics', { credentials: 'include' }),
        ]);
        if (!active) return;
        if (!sysRes.ok) throw new Error(`HTTP ${sysRes.status}`);
        setDiag(await sysRes.json());
        if (authRes.ok) setAuthDiag(await authRes.json());
      } catch (e) {
        if (active) setError(e?.message || 'Gagal memuat diagnostics');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const exportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      origin: typeof window !== 'undefined' ? window.location.origin : null,
      system: diag,
      auth: authDiag,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mantra-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-bold text-on-background flex items-center gap-2">
            <span>Adaptive Healthcheck &amp; Diagnostics</span>
            {diag?.status && <StatusBadge status={diag.status} />}
          </div>
          <p className="text-[11px] text-secondary mt-0.5">
            Otomatis mendeteksi OS, container, reverse proxy TLS, database, auth, dan payment gateway tempat aplikasi berjalan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runDiagnostics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary/50 text-xs font-medium text-on-background cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Periksa Ulang</span>
          </button>
          <button
            type="button"
            onClick={exportReport}
            disabled={!diag}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-on-background text-white text-xs font-semibold hover:bg-on-background/90 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor JSON</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs">
          {error}
        </div>
      )}

      {/* Adaptive Environment Banner */}
      {diag && (
        <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-on-background">
            <Server className="w-4 h-4 text-primary" />
            <span>{diag.detectedPlatform}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] font-mono-code">
            <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-museum-gray">
              <div className="text-[10px] text-secondary uppercase">OS / Distro</div>
              <div className="text-on-background font-semibold mt-0.5 truncate" title={diag.osDistro}>
                {diag.osDistro || 'Linux'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-museum-gray">
              <div className="text-[10px] text-secondary uppercase">Runtime</div>
              <div className="text-on-background font-semibold mt-0.5">
                {diag.runtime?.nodeVersion} · {diag.runtime?.nodeEnv}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-museum-gray">
              <div className="text-[10px] text-secondary uppercase">Proxy / TLS</div>
              <div className="text-on-background font-semibold mt-0.5">
                {diag.request?.tlsActive ? 'HTTPS Aktif' : 'HTTP'} · {diag.inDocker ? 'Docker' : 'Host'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-museum-gray">
              <div className="text-[10px] text-secondary uppercase">Uptime / RAM</div>
              <div className="text-on-background font-semibold mt-0.5">
                {formatUptime(diag.runtime?.uptimeSec)} · {diag.memory?.processRssMB ?? 0}MB
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6 Live Probes */}
      {diag?.probes && (
        <div className="space-y-2">
          <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
            Live Health Probes ({diag.probes.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {diag.probes.map((probe) => (
              <div
                key={probe.name}
                className="p-3 rounded-xl border border-museum-gray bg-background flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono-code text-xs font-semibold text-on-background uppercase">
                    {probe.name}
                    {probe.latencyMs != null && (
                      <span className="ml-2 text-[10px] text-secondary font-normal">
                        {probe.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-secondary mt-1 break-words">{probe.detail}</div>
                </div>
                <StatusBadge status={probe.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Auth & Payment Gateway Readiness */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-xl border border-museum-gray bg-background space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-on-background">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <span>Kesiapan Autentikasi</span>
          </div>
          <div className="space-y-1 font-mono-code text-[11px] text-secondary">
            <div>Auth Secret: {authDiag?.secretConfigured ? 'Terpasang (Env)' : 'Dev Ephemeral'}</div>
            <div>Email/Password: {authDiag?.emailPasswordEnabled ? 'Aktif' : 'Nonaktif'}</div>
            <div>GitHub OAuth: {authDiag?.githubOAuthEnabled ? 'Aktif' : 'Opsional (Belum diset)'}</div>
            <div>SMTP Mailer: {authDiag?.smtpConfigured ? 'Terhubung' : 'Mode Log Konsol'}</div>
            <div>Admin Terdaftar: {authDiag?.hasAdminAccount ? 'Ya' : 'Belum (Bisa Claim)'}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-museum-gray bg-background space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-on-background">
            <CreditCard className="w-4 h-4 text-primary" />
            <span>Kesiapan Payment Gateway</span>
          </div>
          <div className="space-y-1 font-mono-code text-[11px] text-secondary">
            <div>Provider Aktif: {(diag?.paymentGateway?.activeProvider || 'sandbox').toUpperCase()}</div>
            <div>
              Mayar.id (IDR):{' '}
              {diag?.paymentGateway?.mayar?.configured ? 'Siap' : 'Menunggu MAYAR_API_KEY'}
            </div>
            <div>
              Mayar Webhook:{' '}
              {diag?.paymentGateway?.mayar?.webhookSecretConfigured ? 'Terverifikasi' : 'Belum diset'}
            </div>
            <div>
              Polar.sh (USD):{' '}
              {diag?.paymentGateway?.polar?.configured ? 'Siap' : 'Menunggu POLAR_ACCESS_TOKEN'}
            </div>
            <div>Endpoint: /api/webhooks/mayar &amp; /api/webhooks/polar</div>
          </div>
        </div>
      </div>

      {/* Database & Endpoint Reference */}
      {diag?.database && (
        <div className="p-3 rounded-xl border border-museum-gray bg-surface flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-code text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-primary" />
            DB: {diag.database.kind} ({diag.database.journalMode}) · {diag.database.sizeKB ?? 0} KB
          </span>
          <span>Monitor URL: GET /api/health</span>
        </div>
      )}
    </div>
  );
}
