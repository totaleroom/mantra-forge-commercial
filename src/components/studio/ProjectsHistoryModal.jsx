import React, { useState, useEffect } from 'react';
import {
  FolderGit2,
  X,
  RefreshCw,
  ExternalLink,
  Code2,
  Eye,
  Download,
  Calendar,
  Box,
  Layers,
  Sparkles,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import StudioDialog from './ui/StudioDialog';

export default function ProjectsHistoryModal({
  isOpen,
  onClose,
  onSelectProject,
  activeProjectId
}) {
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingId, setLoadingId] = useState(null);

  const fetchPacks = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/packs', { credentials: 'include' });
      if (res.status === 401) {
        // If unauthorized, fallback to guest empty state
        setPacks([]);
        return;
      }
      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
      const data = await res.json();
      setPacks(data.packs || []);
    } catch (err) {
      console.error('[ProjectsHistoryModal] Error fetching packs:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchPacks();
    }
  }, [isOpen]);

  const handleOpenInStudio = async (pack) => {
    try {
      setLoadingId(pack.id);
      const res = await fetch(`/api/packs/${pack.id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load project details');
      const data = await res.json();
      
      let parsedPref = {};
      try {
        parsedPref = typeof pack.preferences === 'string' ? JSON.parse(pack.preferences) : (pack.preferences || {});
      } catch (e) {}

      const files = (data.pack?.files || []).map((f) => ({
        path: f.key,
        name: f.filename,
        content: f.content,
        type: f.filename.endsWith('.md')
          ? 'markdown'
          : f.filename.endsWith('.json')
          ? 'json'
          : f.filename.endsWith('.tsx') || f.filename.endsWith('.ts')
          ? 'code'
          : 'text'
      }));

      onSelectProject({
        id: pack.id,
        name: pack.projectName,
        oneLiner: pack.oneLiner,
        idea: pack.idea,
        previewUrl: parsedPref.previewUrl || (parsedPref.port ? `https://mantraroom.my.id/preview/${parsedPref.port}/` : null),
        port: parsedPref.port,
        files: files.length > 0 ? files : null,
      });
      onClose();
    } catch (err) {
      setError(`Could not open project: ${err.message}`);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="My Projects & Workspace History"
      subtitle="Autonomous builds, generated architecture, and active sandboxes in your workspace."
      icon={<FolderGit2 className="w-4 h-4" />}
      badge={`${packs.length} ${packs.length === 1 ? 'Project' : 'Projects'}`}
      maxWidth="max-w-3xl"
      footer={
        <div className="flex items-center justify-between text-xs font-body-md text-secondary">
          <div className="flex items-center gap-2">
            <span>Synced with Mantra Forge Workspace</span>
            <button
              type="button"
              onClick={fetchPacks}
              disabled={loading}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-museum-gray hover:bg-surface-container text-secondary hover:text-on-background transition-colors cursor-pointer"
              title="Refresh project list"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-primary' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-on-background font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      {/* Project List */}
      <div className="p-4 sm:p-5 space-y-3 font-body-md">
          {loading && packs.length === 0 ? (
            <div className="py-12 text-center text-xs text-secondary space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary" />
              <p>Fetching projects from workspace...</p>
            </div>
          ) : error ? (
            <div className="py-8 text-center text-xs text-red-500 bg-red-50/50 rounded-xl border border-red-200 p-4">
              <p className="font-bold">Failed to load projects</p>
              <p className="text-[11px] text-red-400 mt-1">{error}</p>
            </div>
          ) : packs.length === 0 ? (
            <div className="py-12 text-center text-secondary space-y-3 border border-dashed border-museum-gray rounded-2xl p-6">
              <Box className="w-10 h-10 mx-auto text-secondary/40" />
              <div>
                <h3 className="font-bold text-on-background text-sm">No Projects Found</h3>
                <p className="text-xs text-secondary/80 mt-1 max-w-sm mx-auto">
                  Build your first application in Studio V2, and it will be saved here automatically.
                </p>
              </div>
            </div>
          ) : (
            packs.map((pack) => {
              let pref = {};
              try {
                pref = typeof pack.preferences === 'string' ? JSON.parse(pack.preferences) : (pack.preferences || {});
              } catch (e) {}

              const previewUrl = pref.previewUrl || (pref.port ? `https://mantraroom.my.id/preview/${pref.port}/` : null);
              const isCurrentActive = activeProjectId === pack.id;

              return (
                <div
                  key={pack.id}
                  className={`p-4 rounded-xl border transition-all ${
                    isCurrentActive
                      ? 'border-primary bg-primary/5 shadow-md'
                      : 'border-museum-gray bg-surface-container-lowest hover:border-primary/40 hover:shadow-sm'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-on-background">
                          {pack.projectName}
                        </span>
                        {previewUrl && (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live Sandbox
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] bg-surface-container text-secondary border border-museum-gray">
                          {pref.framework || 'Node-React'}
                        </span>
                        {isCurrentActive && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-primary text-white font-bold">
                            Active in Studio
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-secondary line-clamp-2">
                        {pack.oneLiner || pack.idea || 'Autonomous fullstack web project.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-secondary/70 pt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(pack.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                        {previewUrl && (
                          <span className="text-primary truncate max-w-xs">
                            {previewUrl}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 sm:self-center shrink-0">
                      {previewUrl && (
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container hover:bg-surface-container-high text-xs text-on-background transition-colors"
                          title="Open Live Preview in new tab"
                        >
                          <Eye className="w-3.5 h-3.5 text-primary" />
                          <span className="hidden sm:inline">Preview</span>
                          <ExternalLink className="w-3 h-3 text-secondary" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenInStudio(pack)}
                        disabled={loadingId === pack.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-accent text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        {loadingId === pack.id ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Code2 className="w-3.5 h-3.5" />
                        )}
                        <span>Open in Studio</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
      </div>
    </StudioDialog>
  );
}
