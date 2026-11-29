import React, { useEffect, useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  Terminal,
  Bot,
  Zap,
  Code2,
} from 'lucide-react';
import StudioDialog from './ui/StudioDialog';
import { MCP_HARNESSES, buildAgentHandoffConfig, buildAcpHandoffConfig } from '../../lib/mcpHandoffConfig';

export default function UniversalAgentHandoffModal({
  isOpen,
  onClose,
}) {
  const [protocolTab, setProtocolTab] = useState('mcp');
  const [selectedAgentId, setSelectedAgentId] = useState('ag');
  const [mcpToken, setMcpToken] = useState('');
  const [tokenNote, setTokenNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const apiBase = import.meta.env?.VITE_API_URL || '';
    fetch(`${apiBase}/api/user/mcp-token`, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) return null;
        return await res.json();
      })
      .then((data) => {
        if (cancelled || !data) return;
        if (data.mcpToken) {
          setMcpToken(data.mcpToken);
          setTokenNote('Token MCP aktif terisi otomatis.');
        } else if (data.eligible === false) {
          setTokenNote('Gunakan akun Pro/Team dan buat token MCP di Settings -> MCP.');
        } else {
          setTokenNote('Buat token MCP di Settings -> MCP lalu ganti <YOUR_MCP_TOKEN>.');
        }
      })
      .catch(() => {
        // Silent fallback to placeholder token
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const apiBase = import.meta.env?.VITE_API_URL || '';
  const activeConfig = buildAgentHandoffConfig(selectedAgentId, {
    baseUrl: apiBase,
    mcpToken,
  });
  const acpConfig = buildAcpHandoffConfig({
    baseUrl: apiBase,
    mcpToken,
  });
  const displayedSnippet = protocolTab === 'acp' ? acpConfig.snippet : activeConfig.snippet;

  const handleCopy = () => {
    navigator.clipboard.writeText(displayedSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Universal Agent Handoff"
      subtitle="Koneksi langsung ke endpoint Streamable HTTP /mcp untuk Antigravity, Hermes, Claude Code, Cursor, OpenCode, dan Windsurf"
      icon={<Share2 className="h-4 w-4" />}
      badge="MCP HTTP"
      maxWidth="max-w-2xl"
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 py-1.5 rounded-xl border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-on-background text-xs font-body-md font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      }
    >
      <div className="p-5 space-y-5">
        {/* Protocol Switcher */}
        <div className="flex items-center gap-2 border-b border-museum-gray/60 pb-3">
          <button
            type="button"
            onClick={() => setProtocolTab('mcp')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
              protocolTab === 'mcp'
                ? 'bg-primary text-white border-primary'
                : 'bg-surface-container border-museum-gray text-secondary'
            }`}
          >
            MCP Streamable HTTP (/mcp)
          </button>
          <button
            type="button"
            onClick={() => setProtocolTab('acp')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
              protocolTab === 'acp'
                ? 'bg-primary text-white border-primary'
                : 'bg-surface-container border-museum-gray text-secondary'
            }`}
          >
            ACP Protocol v1 (/api/acp)
          </button>
        </div>

        {/* Target Agent Selector */}
        {protocolTab === 'mcp' && (
          <div>
            <label className="text-xs font-body-md font-semibold text-on-background mb-2 block">
              Pilih Destination Agent Harness:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {MCP_HARNESSES.map((agent) => {
                const isSelected = agent.id === selectedAgentId;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => setSelectedAgentId(agent.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-primary/8 border-primary text-on-background shadow-2xs'
                        : 'bg-surface-container border-museum-gray text-secondary hover:border-on-background/30 hover:text-on-background'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-body-md text-xs font-semibold text-on-background">{agent.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </div>
                    <span className="text-[10px] font-mono-code text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20 block w-max">
                      {agent.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Agent Description */}
        <div className="bg-surface-container border border-museum-gray rounded-xl p-3 text-xs text-secondary flex items-start gap-2.5">
          <Bot className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-body-md font-semibold text-on-background">
              {protocolTab === 'acp' ? 'Mantra Forge ACP v1 Harness' : activeConfig.name}
            </p>
            <p className="font-body-md text-xs text-secondary mt-0.5 leading-relaxed">
              {protocolTab === 'acp'
                ? 'JSON-RPC 2.0 + SSE session lifecycle untuk agen yang membaca manifest handoff, validasi pack, dan prompt kontekstual.'
                : activeConfig.desc}
            </p>
            <p className="font-mono-code text-[11px] text-primary mt-1 break-all">
              {protocolTab === 'acp' ? acpConfig.rpcUrl : activeConfig.streamableUrl}
            </p>
          </div>
        </div>

        {/* Config Snippet Box */}
        <div>
          <div className="flex items-center justify-between mb-1.5 gap-2">
            <span className="text-xs font-body-md font-medium text-secondary flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{protocolTab === 'acp' ? 'Konfigurasi JSON-RPC + SSE ACP:' : activeConfig.instructions}</span>
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-xs font-body-md font-semibold text-primary hover:text-primary-accent flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin!' : 'Salin Konfigurasi'}</span>
            </button>
          </div>

          <pre className="bg-surface-container border border-museum-gray rounded-xl p-3 font-mono-code text-[11px] leading-relaxed text-on-background overflow-x-auto select-all whitespace-pre">
            {displayedSnippet}
          </pre>

          {tokenNote && (
            <p className="text-[11px] font-body-md text-secondary mt-1.5">{tokenNote}</p>
          )}
        </div>

        {/* Protocol Highlights */}
        <div className="grid grid-cols-2 gap-2 text-xs text-secondary font-body-md">
          <div className="bg-surface-container p-2.5 rounded-xl border border-museum-gray flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>Bearer Token Auth</span>
          </div>
          <div className="bg-surface-container p-2.5 rounded-xl border border-museum-gray flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>MCP Spec 2025-03-26</span>
          </div>
        </div>
      </div>
    </StudioDialog>
  );
}
