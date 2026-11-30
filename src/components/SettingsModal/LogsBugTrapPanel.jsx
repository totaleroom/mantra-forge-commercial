import { useState, useEffect, useCallback } from 'react';
import {
  Bug,
  Gauge,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
} from 'lucide-react';
import {
  readClientLogs,
  clearClientLogs,
  collectPerfSnapshot,
} from '../../lib/clientLogBuffer';
import {
  triggerBugTrapDiagnostic,
  isClientBugTrapActive,
} from '../../lib/clientLogger';

const LEVELS = ['all', 'error', 'warn', 'info', 'perf'];

function LevelIcon({ level }) {
  if (level === 'error') return <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />;
  if (level === 'warn') return <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
  if (level === 'perf') return <Gauge className="w-3.5 h-3.5 text-primary shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-secondary shrink-0" />;
}

export default function LogsBugTrapPanel({ isAdmin }) {
  const [sourceTab, setSourceTab] = useState('client'); // 'client' | 'server'
  const [levelFilter, setLevelFilter] = useState('all');
  const [clientLogs, setClientLogs] = useState(() => readClientLogs());
  const [serverEvents, setServerEvents] = useState([]);
  const [bugTrapStats, setBugTrapStats] = useState(null);
  const [testingTrap, setTestingTrap] = useState(false);
  const [trapResult, setTrapResult] = useState('');
  const [loadingServer, setLoadingServer] = useState(false);

  const loadServerEvents = useCallback(async () => {
    setLoadingServer(true);
    try {
      const endpoint = isAdmin
        ? '/api/admin/system-events?limit=60'
        : '/api/system/diagnostics';
      const res = await fetch(endpoint, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (isAdmin && Array.isArray(data.events)) {
        setServerEvents(data.events);
      } else if (Array.isArray(data.recentEvents)) {
        setServerEvents(data.recentEvents);
      }
      if (data.bugTrap) setBugTrapStats(data.bugTrap);
    } catch {
      // ignore network error
    } finally {
      setLoadingServer(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    const syncLocal = () => setClientLogs(readClientLogs());
    window.addEventListener('mantra-client-log', syncLocal);
    return () => window.removeEventListener('mantra-client-log', syncLocal);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const endpoint = isAdmin
        ? '/api/admin/system-events?limit=60'
        : '/api/system/diagnostics';
      try {
        const res = await fetch(endpoint, { credentials: 'include' });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        if (isAdmin && Array.isArray(data.events)) {
          setServerEvents(data.events);
        } else if (Array.isArray(data.recentEvents)) {
          setServerEvents(data.recentEvents);
        }
        if (data.bugTrap) setBugTrapStats(data.bugTrap);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleTestBugTrap = async () => {
    setTestingTrap(true);
    setTrapResult('');
    const res = await triggerBugTrapDiagnostic();
    setClientLogs(readClientLogs());
    await loadServerEvents();
    setTrapResult(
      res.ok
        ? `Bug Trap terverifikasi · Event ID: ${res.id || 'tercatat'}`
        : 'Tercatat di log lokal; server tidak terjangkau.',
    );
    setTestingTrap(false);
  };

  const handlePerfSnapshot = () => {
    const res = collectPerfSnapshot();
    setClientLogs(readClientLogs());
    if (res.ok) {
      setTrapResult(
        `Snapshot performa dicatat · Load ${res.snapshot.timing?.loadMs ?? '—'}ms · JS ${res.snapshot.resources?.scriptTransferKb ?? 0}KB`,
      );
    }
  };

  const handlePruneServer = async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch('/api/admin/system-events/prune', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retentionDays: 30 }),
      });
      if (res.ok) {
        const d = await res.json();
        setTrapResult(`Berhasil membersihkan ${d.deleted ?? 0} log lama (>30 hari).`);
        await loadServerEvents();
      }
    } catch {
      // ignore
    }
  };

  const filteredClient = [...clientLogs]
    .reverse()
    .filter((entry) => levelFilter === 'all' || entry.level === levelFilter);

  const filteredServer = serverEvents.filter(
    (entry) => levelFilter === 'all' || entry.level === levelFilter,
  );

  return (
    <div className="space-y-4">
      {/* Bug Trap Verification Header */}
      <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold text-on-background">
              Client &amp; Server Bug Trap Aktif
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-mono-code text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
              <CheckCircle2 className="w-3 h-3" />
              {isClientBugTrapActive() ? 'Terpasang' : 'Siap'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTestBugTrap}
              disabled={testingTrap}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary-accent cursor-pointer disabled:opacity-50"
            >
              <Bug className="w-3.5 h-3.5" />
              <span>{testingTrap ? 'Menguji...' : 'Uji Bug Trap'}</span>
            </button>
            <button
              type="button"
              onClick={handlePerfSnapshot}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest hover:border-primary/50 text-[11px] font-medium text-on-background cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5 text-primary" />
              <span>Perf Snapshot</span>
            </button>
          </div>
        </div>

        <div className="text-[11px] text-secondary leading-relaxed">
          Menangkap <code className="font-mono-code">window.onerror</code>,{' '}
          <code className="font-mono-code">unhandledrejection</code>,{' '}
          <code className="font-mono-code">React ErrorBoundary</code>, serta pengecualian server Hono ke ring-buffer dan SQLite.
          {bugTrapStats && (
            <span className="ml-1 font-mono-code text-on-background">
              ({bugTrapStats.totalCapturedSinceBoot} event sejak boot · {bugTrapStats.recentErrors1h} error/1j)
            </span>
          )}
        </div>

        {trapResult && (
          <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono-code text-[11px]">
            {trapResult}
          </div>
        )}
      </div>

      {/* Filter & Source Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-museum-gray bg-surface">
          <button
            type="button"
            onClick={() => setSourceTab('client')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              sourceTab === 'client'
                ? 'bg-surface-container-lowest text-on-background border border-museum-gray'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            Client Logs ({clientLogs.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceTab('server');
              void loadServerEvents();
            }}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              sourceTab === 'server'
                ? 'bg-surface-container-lowest text-on-background border border-museum-gray'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            Server Events ({serverEvents.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-2 py-1 rounded text-[10px] font-mono-code uppercase cursor-pointer border ${
                levelFilter === lvl
                  ? 'bg-on-background text-white border-on-background'
                  : 'bg-background text-secondary border-museum-gray hover:text-on-background'
              }`}
            >
              {lvl}
            </button>
          ))}
          {sourceTab === 'client' ? (
            <button
              type="button"
              onClick={() => {
                clearClientLogs();
                setClientLogs([]);
              }}
              className="p-1.5 rounded border border-museum-gray text-secondary hover:text-red-600 cursor-pointer"
              title="Bersihkan log lokal"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={loadServerEvents}
                disabled={loadingServer}
                className="p-1.5 rounded border border-museum-gray text-secondary hover:text-on-background cursor-pointer"
                title="Muat ulang server events"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingServer ? 'animate-spin' : ''}`} />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handlePruneServer}
                  className="px-2 py-1 rounded border border-museum-gray text-[10px] font-mono-code text-secondary hover:text-red-600 cursor-pointer"
                >
                  Prune &gt;30h
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Log Stream */}
      <div className="border border-museum-gray rounded-xl bg-background max-h-64 overflow-y-auto divide-y divide-museum-gray/60 font-mono-code text-[11px]">
        {sourceTab === 'client' ? (
          filteredClient.length === 0 ? (
            <div className="p-6 text-center text-secondary">
              Belum ada log klien pada filter ini.
            </div>
          ) : (
            filteredClient.map((entry, idx) => (
              <div key={`${entry.t}-${idx}`} className="px-3 py-2 flex items-start gap-2.5">
                <LevelIcon level={entry.level} />
                <div className="min-w-0 flex-1">
                  <div className="text-on-background break-words">{entry.msg}</div>
                  <div className="text-[10px] text-secondary mt-0.5">
                    {new Date(entry.t).toLocaleTimeString()} · {entry.level.toUpperCase()}
                  </div>
                </div>
              </div>
            ))
          )
        ) : filteredServer.length === 0 ? (
          <div className="p-6 text-center text-secondary">
            Belum ada server event yang tercatat. Klik &quot;Uji Bug Trap&quot; untuk memverifikasi jalur Client → Server.
          </div>
        ) : (
          filteredServer.map((ev) => (
            <div key={ev.id} className="px-3 py-2 flex items-start gap-2.5">
              <LevelIcon level={ev.level} />
              <div className="min-w-0 flex-1">
                <div className="text-on-background break-words">{ev.message}</div>
                <div className="text-[10px] text-secondary mt-0.5">
                  {new Date(ev.createdAt).toLocaleTimeString()} · [{ev.source}] {ev.path || '/'}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
