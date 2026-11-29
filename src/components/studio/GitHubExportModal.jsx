import React, { useState } from 'react';
import {
  ExternalLink,
  Check,
  Copy,
  Lock,
  Globe,
  Loader2,
  AlertCircle,
  Key,
  FolderGit2
} from 'lucide-react';
import StudioDialog from './ui/StudioDialog';
import { authClient } from '../../lib/auth-client.js';

function GithubIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

export default function GitHubExportModal({
  isOpen,
  onClose,
  projectName = 'my-mantra-app',
  files = [],
}) {
  const { data: session } = authClient.useSession?.() || { data: null };

  const [repoName, setRepoName] = useState(
    projectName.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'mantra-app'
  );
  const [isPrivate, setIsPrivate] = useState(false);
  const [description, setDescription] = useState('Autonomous app built with Mantra Forge Studio V2');
  const [patToken, setPatToken] = useState('');
  const [useManualToken, setUseManualToken] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [exportResult, setExportResult] = useState(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleExport = async (e) => {
    e.preventDefault();
    if (!repoName.trim() || loading) return;

    setLoading(true);
    setError(null);
    setExportResult(null);

    try {
      const payload = {
        repoName: repoName.trim(),
        isPrivate,
        description: description.trim(),
        files: files.map((f) => ({ path: f.path, content: f.content })),
        token: useManualToken || !session?.user ? patToken.trim() : undefined,
      };

      const res = await fetch('/api/agentic/github-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'GitHub export failed');
      }

      setExportResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUrl = (url) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConnectGitHubOAuth = async () => {
    try {
      await authClient.signIn.social({
        provider: 'github',
        callbackURL: window.location.href,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to redirect to GitHub');
    }
  };

  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Export to GitHub"
      subtitle="Push your generated application directly to a GitHub repository"
      icon={<GithubIcon className="w-4 h-4" />}
      maxWidth="max-w-lg"
    >
      {/* Body */}
      <div className="p-6 space-y-4 text-xs">
          {exportResult ? (
            /* Success View */
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Repository Successfully Created & Pushed!</span>
                </div>
                <p className="text-xs text-emerald-700">
                  Pushed {exportResult.filesCount} project files to{' '}
                  <span className="font-mono-code font-bold">{exportResult.owner}/{exportResult.repoName}</span>.
                </p>
              </div>

              <div className="p-3 bg-surface-container-lowest border border-museum-gray rounded-xl space-y-2 font-mono-code text-[11px]">
                <div className="text-secondary uppercase tracking-wider text-[10px] font-bold">
                  Repository URL
                </div>
                <div className="flex items-center justify-between gap-2 bg-surface p-2 rounded-lg border border-museum-gray/60">
                  <span className="truncate text-on-background">{exportResult.repoUrl}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(exportResult.repoUrl)}
                    className="p-1 text-secondary hover:text-primary transition-colors cursor-pointer"
                    title="Copy URL"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <a
                  href={exportResult.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-accent text-white font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open on GitHub</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2.5 px-4 rounded-xl border border-museum-gray hover:bg-surface-container text-on-background font-bold transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            /* Export Form */
            <form onSubmit={handleExport} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="text-xs leading-relaxed">{error}</span>
                </div>
              )}

              {/* Repo Name */}
              <div>
                <label className="block text-[11px] font-bold text-on-background mb-1">
                  Repository Name
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-secondary font-mono-code text-xs">github.com/</span>
                  <input
                    type="text"
                    required
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    placeholder="my-saas-platform"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-on-background font-mono-code text-xs outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-bold text-on-background mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-on-background text-xs outline-none focus:border-primary"
                />
              </div>

              {/* Privacy */}
              <div>
                <label className="block text-[11px] font-bold text-on-background mb-1.5">
                  Visibility
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      !isPrivate
                        ? 'border-primary bg-primary/5 text-primary font-bold shadow-2xs'
                        : 'border-museum-gray hover:bg-surface-container/40 text-secondary'
                    }`}
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs">Public</div>
                      <div className="text-[10px] opacity-75">Anyone can see this repository</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      isPrivate
                        ? 'border-primary bg-primary/5 text-primary font-bold shadow-2xs'
                        : 'border-museum-gray hover:bg-surface-container/40 text-secondary'
                    }`}
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-xs">Private</div>
                      <div className="text-[10px] opacity-75">You choose who can see</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Auth Mode Selection */}
              <div className="pt-2 border-t border-museum-gray/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-on-background">Authentication</span>
                  <button
                    type="button"
                    onClick={() => setUseManualToken(!useManualToken)}
                    className="text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    {useManualToken ? 'Use Connected GitHub Account' : 'Use Personal Access Token'}
                  </button>
                </div>

                {useManualToken || !session?.user ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-secondary text-[11px]">
                      <Key className="w-3.5 h-3.5" />
                      <span>Enter GitHub Personal Access Token (classic or fine-grained with <code className="bg-surface-container px-1 rounded text-primary">repo</code> scope):</span>
                    </div>
                    <input
                      type="password"
                      value={patToken}
                      onChange={(e) => setPatToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      required={useManualToken || !session?.user}
                      className="w-full px-3 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-on-background font-mono-code text-xs outline-none focus:border-primary"
                    />
                    {!session?.user && (
                      <div className="pt-1 text-[11px] text-secondary flex items-center justify-between">
                        <span>Or sign in with GitHub for 1-click export:</span>
                        <button
                          type="button"
                          onClick={handleConnectGitHubOAuth}
                          className="font-bold text-primary hover:underline cursor-pointer"
                        >
                          Sign In with GitHub →
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-surface-container/50 border border-museum-gray flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs text-on-background font-semibold">
                        Ready to export via your connected account ({session.user.name || session.user.email})
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-museum-gray hover:bg-surface-container text-on-background font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !repoName.trim()}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-accent disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Pushing to GitHub...</span>
                    </>
                  ) : (
                    <>
                      <FolderGit2 className="w-4 h-4" />
                      <span>Push to GitHub</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
      </div>
    </StudioDialog>
  );
}
