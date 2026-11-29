import React, { useState, useEffect, useRef, useMemo } from 'react';
import { C, PROVIDERS, PMAP, getSubscriptionTier } from '../../data/configConstants';
import {
  DEF_PROVIDER_CFG,
  DEFAULT_TIER_FEATURES,
  DEF_DEV_FLAGS,
  isSuperAdmin,
  getSettingsAccess,
  canAccessSettingsTab,
} from '../../data/settingsConstants';
import { loadDevFlagsFromStorage, saveDevFlagsToStorage, normalizeDevFlags } from '../../lib/devFlags';
import { useAppSettings } from '../../context/AppSettingsContext';
import {
  getApiBase,
  fetchDevFlags,
  saveDevFlags as saveDevFlagsApi,
  fetchTierFeatures,
  saveTierFeatures,
  fetchAdminTelemetry,
  fetchAdminPrompts,
  saveSystemPrompts,
  fetchVpsConfig,
  saveVpsConfig,
  testBackendHealth,
} from '../../lib/settingsApi';
import Spin from '../Common/Spin';
import { authClient } from '../../lib/auth-client';
import { AdminUsersView, AdminWorkspacesView, AdminWikiView } from './AdminCockpitViews';
import { DevFlagsPanel, DeveloperConnectionPanel, TierFeaturesPanel, SettingsTierGatePanel } from './SettingsPanels';
import SettingsModalSidebar from './SettingsModalSidebar';
import { MCP_HARNESSES, buildAgentHandoffConfig } from '../../lib/mcpHandoffConfig';
import SettingsMobileTabBar from './SettingsMobileTabBar';
import SettingsPanelShell from './SettingsPanelShell';
import HealthMonitorPanel from './HealthMonitorPanel';
import ClientLogPanel from './ClientLogPanel';
import WorkspaceOverviewPanel from './WorkspaceOverviewPanel';
import WorkspaceAuditPanel from './WorkspaceAuditPanel';
import SystemEventsPanel from './SystemEventsPanel';
import { getModelPricing, getModelCostScore } from './settingsModalPricing';
import { useLayoutProfile } from '../../hooks/useBreakpoint';
import { loadByokConfig, saveByokConfig } from '../../lib/byokClient';

const DEF_CFG = { ...DEF_PROVIDER_CFG };
const API_BASE = getApiBase();

export default function SettingsModal({
  session,
  onClose,
  onLogout,
  onNavigateToDocs,
  cfg,
  onCfgChange,
  rtkEnabled,
  setRtkEnabled,
  cavemanEnabled,
  setCavemanEnabled,
  cavemanLevel,
  setCavemanLevel
}) {
  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'billing' | 'notifications' | 'ai-settings' | 'providers' | 'admin' | 'mcp'
  const { isStacked } = useLayoutProfile();
  const [modalOffset, setModalOffset] = useState({ x: 0, y: 0 });
  const [modalDragging, setModalDragging] = useState(false);
  const settingsPanelRef = useRef(null);
  const modalDragRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  
  // MCP States
  const [mcpToken, setMcpToken] = useState('');
  const [mcpConnectionUrl, setMcpConnectionUrl] = useState('');
  const [mcpStreamableUrl, setMcpStreamableUrl] = useState('');
  const [mcpEligible, setMcpEligible] = useState(false);
  const [mcpLoading, setMcpLoading] = useState(false);
  const [mcpError, setMcpError] = useState('');
  const [generatingToken, setGeneratingToken] = useState(false);
  const [showMcpToken, setShowMcpToken] = useState(false);

  const fetchMcpConfig = async () => {
    setMcpLoading(true);
    setMcpError('');
    try {
      const res = await fetch(`${API_BASE}/api/user/mcp-token`, {
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch MCP configuration');
      }
      setMcpEligible(data.eligible);
      setMcpToken(data.mcpToken || '');
      setMcpConnectionUrl(data.connectionUrl || '');
      const base = API_BASE.startsWith('http') ? API_BASE.replace(/\/$/, '') : window.location.origin;
      setMcpStreamableUrl(data.streamableUrl || `${base}/mcp`);
    } catch (err) {
      setMcpError(err.message);
    } finally {
      setMcpLoading(false);
    }
  };

  const handleGenerateMcpToken = async () => {
    setGeneratingToken(true);
    setMcpError('');
    try {
      const res = await fetch(`${API_BASE}/api/user/mcp-token/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate token');
      }
      setMcpToken(data.mcpToken);
      const base = API_BASE.startsWith('http') ? API_BASE.replace(/\/$/, '') : window.location.origin;
      setMcpStreamableUrl(data.streamableUrl || `${base}/mcp`);
      setMcpConnectionUrl(data.connectionUrl || `${base}/api/mcp?token=${data.mcpToken}`);
    } catch (err) {
      setMcpError(err.message);
    } finally {
      setGeneratingToken(false);
    }
  };

  const handleRevokeMcpToken = async () => {
    if (!confirm('Are you sure you want to revoke your MCP API key? Any active agent connections using this key will stop working.')) return;
    setGeneratingToken(true);
    setMcpError('');
    try {
      const res = await fetch(`${API_BASE}/api/user/mcp-token/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to revoke token');
      }
      setMcpToken('');
      setMcpConnectionUrl('');
    } catch (err) {
      setMcpError(err.message);
    } finally {
      setGeneratingToken(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'mcp') {
      fetchMcpConfig();
    }
  }, [activeTab]);

  const [pushEnabled, setPushEnabled] = useState(() => {
    try { return localStorage.getItem('mantra-push-enabled') !== 'false'; } catch (e) { return true; }
  });

  // Change Password States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState(null);

  // Developer Flags States
  const [devFlagsTier, setDevFlagsTier] = useState('free');

  const [devFlags, setDevFlags] = useState(() => loadDevFlagsFromStorage());
  const [devFlagsSaving, setDevFlagsSaving] = useState(false);
  const [devFlagsStatus, setDevFlagsStatus] = useState(null);
  const [tierFeaturesStatus, setTierFeaturesStatus] = useState(null);
  const [backendTesting, setBackendTesting] = useState(false);
  const [backendTestResult, setBackendTestResult] = useState(null);
  const [dbStressLoading, setDbStressLoading] = useState(false);
  const [dbStressResult, setDbStressResult] = useState(null);

  const handleFlagChange = (tier, key, val) => {
    setDevFlags(prev => ({
      ...prev,
      [tier]: {
        ...prev[tier],
        [key]: val
      }
    }));
    setDevFlagsStatus(null);
  };

  const handleSaveFlags = async () => {
    setDevFlagsSaving(true);
    setDevFlagsStatus(null);
    try {
      const normalized = saveDevFlagsToStorage(devFlags);
      if (isAdmin) {
        const synced = await saveDevFlagsApi(normalized);
        setDevFlags(synced);
        saveDevFlagsToStorage(synced);
      }
      setDevFlagsStatus({ type: 'success', message: 'Engine flags saved and synced.' });
    } catch (err) {
      setDevFlagsStatus({ type: 'error', message: err.message || 'Failed to save flags.' });
    } finally {
      setDevFlagsSaving(false);
    }
  };

  const handleResetFlags = async () => {
    setDevFlagsSaving(true);
    setDevFlagsStatus(null);
    try {
      const defaultFlags = normalizeDevFlags(DEF_DEV_FLAGS);
      setDevFlags(defaultFlags);
      saveDevFlagsToStorage(defaultFlags);
      if (isAdmin) {
        await saveDevFlagsApi(defaultFlags);
      }
      setDevFlagsStatus({ type: 'success', message: 'Flags reset to defaults.' });
    } catch (err) {
      setDevFlagsStatus({ type: 'error', message: err.message || 'Failed to reset flags.' });
    } finally {
      setDevFlagsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      setPasswordStatus({ type: 'error', message: 'Both password fields are required.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordStatus({ type: 'error', message: 'New password must be at least 8 characters long.' });
      return;
    }
    setPasswordLoading(true);
    setPasswordStatus(null);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true
      });
      if (error) {
        throw new Error(error.message || 'Failed to update password.');
      }
      setPasswordStatus({ type: 'success', message: 'Password updated successfully!' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPasswordStatus({ type: 'error', message: err.message || 'An error occurred while changing password.' });
    } finally {
      setPasswordLoading(false);
    }
  };

  // Diagnostics & Monitoring states
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagProgress, setDiagProgress] = useState(0);
  const [diagResults, setDiagResults] = useState([]);
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Bot Automation & AI Diagnostics states
  const [diagJobs, setDiagJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [newJobType, setNewJobType] = useState('all'); // 'static' | 'bot' | 'all'
  const [newJobTargetUrl, setNewJobTargetUrl] = useState('http://localhost:5173');
  const [newJobDuration, setNewJobDuration] = useState(8000);
  const [newJobPrompt, setNewJobPrompt] = useState('Explain any security flaws or logic bugs found.');
  const [newJobModel, setNewJobModel] = useState('byok');
  const [newJobTemp, setNewJobTemp] = useState(0.7);
  const [jobQueueLoading, setJobQueueLoading] = useState(false);

  // Fetch Diagnostics Jobs
  const fetchDiagJobs = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/diagnostics/jobs`, { credentials: 'include' });
      const data = await res.json();
      if (data.success) {
        setDiagJobs(data.jobs);

        // Refresh selected job details if currently viewing one
        if (selectedJob) {
          const updated = data.jobs.find(j => j.id === selectedJob.id);
          if (updated) setSelectedJob(updated);
        }
      }
    } catch (err) {
      console.error('Failed to fetch diagnostics jobs:', err);
    }
  };

  // Poll diagnostics jobs when the diagnostics tab is active
  useEffect(() => {
    if (activeTab !== 'bot-diagnostics') return;

    fetchDiagJobs();
    const interval = setInterval(() => {
      fetchDiagJobs();
    }, 1500);

    return () => clearInterval(interval);
  }, [activeTab, selectedJob?.id]);

  const handleRunDiagnosticsJob = async () => {
    setJobQueueLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/diagnostics/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: newJobType,
          targetUrl: newJobTargetUrl,
          duration: newJobDuration,
          prompt: newJobPrompt,
          aiModel: newJobModel,
          aiTemperature: newJobTemp,
          byok: {
            providerId: s.providerId,
            apiKey: s.apiKey,
            model: s.customModel || s.model,
            customBase: s.customBase
          }
        }),
        credentials: 'include'
      });
      const data = await res.json();
      if (data.success) {
        alert('Diagnostics job successfully queued in background!');
        fetchDiagJobs();
      } else {
        alert(`Failed to queue diagnostics job: ${data.error}`);
      }
    } catch (err) {
      alert(`Error queueing diagnostics job: ${err.message}`);
    } finally {
      setJobQueueLoading(false);
    }
  };

  const getJobReportMarkdown = (job) => {
    let text = `# MANTRA FORGE - AI AUDIT REPORT\n`;
    text += `**Job ID:** \${job.id}\n`;
    text += `**Type:** \${job.type.toUpperCase()}\n`;
    text += `**Status:** \${job.status.toUpperCase()}\n`;
    text += `**Date:** \${new Date(job.createdAt).toLocaleString()}\n`;
    text += `**Audit Model:** \${job.results.resolvedModel || job.params.aiModel || 'byok'}\n\n`;

    text += `## 📋 TERMINAL LOGS CONSOLE\n`;
    text += `\\\`\\\`\\\`\n\${job.logs.join('\\n')}\n\\\`\\\`\\\`\n\n`;

    if (job.results.staticReport) {
      text += `## 🔍 STATIC ANALYSIS FINDINGS (\${job.results.staticReport.findings.length})\n`;
      if (job.results.staticReport.findings.length > 0) {
        job.results.staticReport.findings.forEach(f => {
          text += `### [\${f.severity.toUpperCase()}] \${f.file}:\${f.line} (\${f.ruleId})\n`;
          text += `*Message:* \${f.message}\n`;
          if (f.snippet) {
            text += `\\\`\\\`\\\`\n\${f.snippet}\n\\\`\\\`\\\`\n`;
          }
          text += `\n`;
        });
      } else {
        text += `✓ No static analysis findings detected!\n\n`;
      }
    }

    if (job.results.botReport) {
      text += `## 🕷️ HEADLESS BOT CRAWL STATISTICS\n`;
      text += `- Elements Clicked: \${job.results.botReport.elementsClicked}\n`;
      text += `- Status: \${job.results.botReport.success ? 'Success' : 'Failed'}\n\n`;
    }

    if (job.results.aiExplanation) {
      text += `## 🧠 AI RED TEAM AUDIT ANALYSIS\n`;
      text += `\${job.results.aiExplanation}\n\n`;
    }

    return text;
  };

  const handleCopyJobReport = (job) => {
    const text = getJobReportMarkdown(job);
    navigator.clipboard.writeText(text);
    alert("Audit report copied to clipboard!");
  };

  const handleExportJobReport = (job, format = 'json') => {
    let dataStr = '';
    let mimeType = 'application/json';
    let filename = `audit-report-\${job.id}.json`;

    if (format === 'json') {
      dataStr = JSON.stringify(job, null, 2);
    } else {
      filename = `audit-report-\${job.id}.md`;
      mimeType = 'text/markdown';
      dataStr = getJobReportMarkdown(job);
    }

    const blob = new Blob([dataStr], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const [runtimeInfo, setRuntimeInfo] = useState(null);
  const [loadingRuntime, setLoadingRuntime] = useState(false);

  const fetchRuntimeInfo = async () => {
    setLoadingRuntime(true);
    try {
      const res = await fetch(`${API_BASE}/api/system/runtime`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setRuntimeInfo(data);
        return data;
      }
    } catch (err) {
      console.error('[System runtime fetch error]', err);
    } finally {
      setLoadingRuntime(false);
    }
    return null;
  };

  const getDetectedHostingPlatform = () => {
    if (runtimeInfo?.detectedPlatform) {
      return runtimeInfo.detectedPlatform;
    }
    return 'Detecting server runtime...';
  };

  const getDiagnosticReport = () => {
    let report = `## MANTRA FORGE SELF-DIAGNOSTIC REPORT\n`;
    report += `Generated: ${new Date().toISOString()}\n`;
    report += `Base API URL: ${API_BASE || window.location.origin}\n`;
    report += `Detected Hosting Platform: ${getDetectedHostingPlatform()}\n`;
    if (runtimeInfo) {
      report += `Host: ${runtimeInfo.host?.hostname} (${runtimeInfo.host?.platform}/${runtimeInfo.host?.arch}, ${runtimeInfo.host?.cpuCores} vCPU)\n`;
      report += `Node: ${runtimeInfo.runtime?.nodeVersion} | Uptime: ${runtimeInfo.runtime?.uptimeSec}s | RAM RSS: ${runtimeInfo.memory?.processRssMB} MB\n`;
      report += `SQLite: connected=${runtimeInfo.database?.connected} | journal=${runtimeInfo.database?.journalMode} | size=${runtimeInfo.database?.sizeKB ?? 'n/a'} KB\n`;
    }
    report += `\n### ACTIVE DEVELOPER FLAGS:\n`;
    report += `- ShowDebugLogsPanel: ${devFlags.showDebugLogs ? 'YES' : 'NO'}\n`;
    report += `- BypassValidationWarnings: ${devFlags.bypassValidationWarnings ? 'YES' : 'NO'}\n`;
    report += `- AutoMcpSyncing: ${devFlags.autoMcpSync ? 'YES' : 'NO'}\n`;
    report += `\n### AUTOMATED TEST RESULTS:\n`;
    diagResults.forEach(r => {
      report += `- [${r.status === 'pass' ? 'SUCCESS' : r.status === 'fail' ? 'FAILED' : 'WARN'}] ${r.name}: ${r.msg}\n`;
    });
    report += `\n### SYSTEM TRACES:\n`;
    report += `\`\`\`\n`;
    report += `User Email: ${user.email}\n`;
    report += `Role: ${user.role}\n`;
    report += `Browser UserAgent: ${navigator.userAgent}\n`;
    report += `\`\`\`\n`;
    return report;
  };

  const handleCopyDiagReport = () => {
    navigator.clipboard.writeText(getDiagnosticReport());
    setCopiedDiag(true);
    setTimeout(() => setCopiedDiag(false), 2000);
    alert("Diagnostics report copied to clipboard!");
  };

  const runDiagnostics = async () => {
    setDiagRunning(true);
    setDiagProgress(10);
    const tests = [
      { id: 'ping', name: 'API Server & Gateway Latency', status: 'pending', msg: 'Checking /api/health...' },
      { id: 'db', name: 'Database & Container Runtime', status: 'pending', msg: 'Inspecting /api/system/runtime...' },
      { id: 'byok', name: 'Active BYOK Key & Model Probe', status: 'pending', msg: 'Checking configured BYOK model...' },
      { id: 'mcp', name: 'MCP Streamable HTTP & ACP v1', status: 'pending', msg: 'Checking /api/acp/capabilities & token...' },
      { id: 'hosting', name: 'Hosting & External Endpoint Probe', status: 'pending', msg: 'Inspecting proxy, TLS & VPS URL...' }
    ];
    setDiagResults([...tests]);

    // 1. Real API Server Health & Latency
    try {
      const t0 = performance.now();
      const res = await fetch(`${API_BASE}/api/health`, { credentials: 'include' });
      const latency = Math.round(performance.now() - t0);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'ok') {
        tests[0].status = 'pass';
        tests[0].msg = `Online HTTP ${res.status} (${latency}ms) | uptime ${data.uptime ?? 0}s | env=${data.environment || 'unknown'}`;
      } else {
        tests[0].status = 'fail';
        tests[0].msg = `Health returned HTTP ${res.status}`;
      }
    } catch (e) {
      tests[0].status = 'fail';
      tests[0].msg = `API connection failed: ${e.message || 'Endpoint unreachable'}`;
    }
    setDiagProgress(28);
    setDiagResults([...tests]);

    // 2. Real Runtime & SQLite Check (non-destructive)
    let latestRuntime = runtimeInfo;
    try {
      latestRuntime = await fetchRuntimeInfo();
      if (latestRuntime?.database?.connected) {
        tests[1].status = 'pass';
        tests[1].msg = `SQLite connected (${latestRuntime.database.latencyMs ?? 0}ms) | journal=${latestRuntime.database.journalMode} | size=${latestRuntime.database.sizeKB ?? '?'} KB | RSS=${latestRuntime.memory?.processRssMB ?? '?'} MB`;
      } else {
        tests[1].status = 'fail';
        tests[1].msg = `Database check failed: ${latestRuntime?.database?.error || 'Runtime unavailable'}`;
      }
    } catch (e) {
      tests[1].status = 'fail';
      tests[1].msg = `Runtime check failed: ${e.message}`;
    }
    setDiagProgress(48);
    setDiagResults([...tests]);

    // 3. Real BYOK Key & Model Check (never faked)
    try {
      const storedByok = loadByokConfig();
      const effectiveKey = (s.apiKey || storedByok?.apiKey || '').trim();
      const effectiveModel = (s.customModel || s.model || storedByok?.selectedModel || '').trim();
      const effectiveProvider = s.apiKey ? s.providerId : (storedByok?.providerId || s.providerId);
      const effectiveBase = s.apiKey
        ? (s.providerId === 'custom' ? s.customBase : activeProvider?.base)
        : (storedByok?.baseUrl || '');

      if (!effectiveKey || !effectiveModel) {
        tests[2].status = 'warn';
        tests[2].msg = 'Belum ada API Key & Model BYOK aktif yang terkonfigurasi.';
      } else {
        const res = await fetch(`${API_BASE}/api/byok/test`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            providerId: effectiveProvider,
            baseUrl: effectiveBase || undefined,
            apiKey: effectiveKey,
            model: effectiveModel,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          tests[2].status = 'pass';
          tests[2].msg = `BYOK ${data.providerId}/${data.model} aktif (${data.latencyMs || 0}ms, respon: "${data.reply || 'OK'}")`;
        } else {
          tests[2].status = 'fail';
          tests[2].msg = `BYOK ${effectiveProvider}/${effectiveModel} gagal: ${data.error || `HTTP ${res.status}`}`;
        }
      }
    } catch (e) {
      tests[2].status = 'fail';
      tests[2].msg = `BYOK probe error: ${e.message}`;
    }
    setDiagProgress(68);
    setDiagResults([...tests]);

    // 4. Non-destructive MCP Streamable HTTP & ACP v1 Check
    try {
      const [acpRes, tokRes] = await Promise.all([
        fetch(`${API_BASE}/api/acp/capabilities`, { credentials: 'include' }),
        fetch(`${API_BASE}/api/user/mcp-token`, { credentials: 'include' }),
      ]);
      const acpData = await acpRes.json().catch(() => ({}));
      const tokData = await tokRes.json().catch(() => ({}));
      if (acpRes.ok && acpData.ok && tokRes.ok && tokData.mcpToken) {
        tests[3].status = 'pass';
        tests[3].msg = `ACP ${acpData.protocol || 'v1'} & MCP Streamable HTTP (/mcp) siap. Token user aktif.`;
      } else {
        tests[3].status = 'fail';
        tests[3].msg = `ACP/MCP check error: ACP=${acpRes.status}, Token=${tokRes.status}`;
      }
    } catch (e) {
      tests[3].status = 'fail';
      tests[3].msg = `MCP/ACP check error: ${e.message}`;
    }
    setDiagProgress(85);
    setDiagResults([...tests]);

    // 5. Real Hosting & External Probe
    try {
      const platformLabel = latestRuntime?.detectedPlatform || 'Unknown Runtime';
      const tlsLabel = latestRuntime?.request?.tlsActive ? 'HTTPS/TLS active' : 'HTTP (no TLS header)';
      if (coolifyUrl && coolifyUrl.trim()) {
        const probeRes = await fetch(`${API_BASE}/api/admin/probe-host`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ url: coolifyUrl.trim() }),
        });
        const probeData = await probeRes.json().catch(() => ({}));
        if (probeRes.ok && probeData.reachable) {
          tests[4].status = 'pass';
          tests[4].msg = `${platformLabel} (${tlsLabel}) | External endpoint HTTP ${probeData.status} (${probeData.latencyMs}ms)`;
        } else {
          tests[4].status = 'warn';
          tests[4].msg = `${platformLabel} (${tlsLabel}) | External endpoint unreachable: ${probeData.error || `HTTP ${probeData.status || probeRes.status}`}`;
        }
      } else {
        tests[4].status = 'pass';
        tests[4].msg = `${platformLabel} | ${tlsLabel} | Docker=${latestRuntime?.inDocker ? 'YES' : 'NO'}`;
      }
    } catch (e) {
      tests[4].status = 'fail';
      tests[4].msg = `Hosting probe error: ${e.message}`;
    }

    setDiagProgress(100);
    setDiagResults([...tests]);
    setDiagRunning(false);
  };

  // Providers states
  const [s, setS] = useState(() => {
    const base = { ...DEF_CFG, ...cfg };
    base.providerKeys = base.providerKeys || {};
    base.providerModels = base.providerModels || {};
    base.providerCustomModels = base.providerCustomModels || {};
    base.providerBases = base.providerBases || {};
    base.providerFetchedModels = base.providerFetchedModels || {};

    // Sync active values
    const activeProv = base.providerId;
    if (!base.providerKeys[activeProv]) base.providerKeys[activeProv] = base.apiKey || '';
    if (!base.providerModels[activeProv]) base.providerModels[activeProv] = base.model || '';
    if (!base.providerCustomModels[activeProv]) base.providerCustomModels[activeProv] = base.customModel || '';
    if (!base.providerBases[activeProv]) base.providerBases[activeProv] = base.customBase || '';

    return base;
  });

  const [test, setTest] = useState({ status: null, msg: '' });
  const [testing, setTesting] = useState(false);
  const [savedModelFlash, setSavedModelFlash] = useState(null);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchErr, setFetchErr] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [apiKeyValid, setApiKeyValid] = useState(false);
  const keyDebounceRef = useRef(null);

  // Superadmin dashboard states
  const [telemetry, setTelemetry] = useState(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [prompts, setPrompts] = useState({ MANTRA_SUGGEST_SYS: '', ENHANCE_SYS: '' });
  const [savingPrompts, setSavingPrompts] = useState(false);
  const [loadingPrompts, setLoadingPrompts] = useState(false);
  const [feedbackLogs, setFeedbackLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [tierFeatures, setTierFeatures] = useState(() => structuredClone(DEFAULT_TIER_FEATURES));
  const [loadingFeatures, setLoadingFeatures] = useState(false);
  const [savingFeatures, setSavingFeatures] = useState(false);

  const fetchTierFeaturesAdmin = async () => {
    setLoadingFeatures(true);
    try {
      const features = await fetchTierFeatures();
      setTierFeatures({
        free: { ...DEFAULT_TIER_FEATURES.free, ...features.free },
        pro: { ...DEFAULT_TIER_FEATURES.pro, ...features.pro },
        team: { ...DEFAULT_TIER_FEATURES.team, ...features.team },
      });
    } catch (err) {
      console.error('[Admin tier features error]', err);
    } finally {
      setLoadingFeatures(false);
    }
  };

  const handleSaveTierFeatures = async () => {
    setSavingFeatures(true);
    setTierFeaturesStatus(null);
    try {
      const updated = await saveTierFeatures(tierFeatures);
      setTierFeatures(updated);
      await refreshAppSettings();
      setTierFeaturesStatus({ type: 'success', message: 'Tier features updated — forge gates and workspace overview refresh immediately.' });
    } catch (err) {
      setTierFeaturesStatus({ type: 'error', message: err.message || 'Failed to update features.' });
    } finally {
      setSavingFeatures(false);
    }
  };

  // Generation auditing logs states
  const [adminSubTab, setAdminSubTab] = useState('dashboard'); // 'dashboard' | 'limits' | 'logs' | 'vps' | 'monitor' | 'users' | 'workspaces' | 'wiki'
  const [genLogs, setGenLogs] = useState([]);
  const [loadingGenLogs, setLoadingGenLogs] = useState(false);
  const [logsSearch, setLogsSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);
  const [logsSummary, setLogsSummary] = useState(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);

  // User and Workspace Management States
  const [adminUsers, setAdminUsers] = useState([]);
  const [loadingAdminUsers, setLoadingAdminUsers] = useState(false);
  const [adminWorkspaces, setAdminWorkspaces] = useState([]);
  const [loadingAdminWorkspaces, setLoadingAdminWorkspaces] = useState(false);

  const fetchAdminUsers = async () => {
    setLoadingAdminUsers(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/users`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.users) setAdminUsers(data.users);
    } catch (err) {
      console.error('[Fetch Admin Users Error]', err);
    } finally {
      setLoadingAdminUsers(false);
    }
  };

  const fetchAdminWorkspaces = async () => {
    setLoadingAdminWorkspaces(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/workspaces`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.workspaces) setAdminWorkspaces(data.workspaces);
    } catch (err) {
      console.error('[Fetch Admin Workspaces Error]', err);
    } finally {
      setLoadingAdminWorkspaces(false);
    }
  };

  const handleUpdateUser = async (userId, role, tier) => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, subscriptionTier: tier }),
        credentials: 'include'
      });
      if (res.ok) {
        alert("User updated successfully");
        fetchAdminUsers();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to update user");
      }
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm("Are you sure you want to permanently delete this user? This action cannot be undone.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        alert("User deleted");
        fetchAdminUsers();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to delete user");
      }
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleDeleteWorkspace = async (workspaceId) => {
    if (!confirm("Are you sure you want to permanently delete this workspace and ALL its contents?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/workspaces/${workspaceId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        alert("Workspace deleted");
        fetchAdminWorkspaces();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to delete workspace");
      }
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const user = session?.user || { name: 'Guest', email: '', role: 'member' };
  const isTeam = user.role === 'admin' || isSuperAdmin(user) || user.subscriptionTier === 'team' || user.memberType === 'team' || user.subscriptionTier === 'admin' || user.subscriptionTier === 'pro';
  const isPro = isTeam;
  const isAdmin = isSuperAdmin(user);
  const billingTier = getSubscriptionTier(session);
  const settingsAccess = useMemo(
    () => getSettingsAccess({ user, billingTier }),
    [user?.email, user?.role, user?.subscriptionTier, user?.memberType, billingTier],
  );
  const { refresh: refreshAppSettings, tierFeatures: runtimeTierFeatures } = useAppSettings();

  // Private Superadmin VPS and Coolify Configuration states
  const [vpsHost, setVpsHost] = useState('');
  const [vpsPort, setVpsPort] = useState('443');
  const [vpsToken, setVpsToken] = useState('');
  const [coolifyUrl, setCoolifyUrl] = useState('');
  const [coolifyToken, setCoolifyToken] = useState('');
  const [savingVpsConfig, setSavingVpsConfig] = useState(false);

  const fetchVpsConfigAdmin = async () => {
    try {
      const config = await fetchVpsConfig();
      setVpsHost(config.vpsHost || '');
      setVpsPort(config.vpsPort || '443');
      setVpsToken(config.vpsToken || '');
      setCoolifyUrl(config.coolifyUrl || '');
      setCoolifyToken(config.coolifyToken || '');
    } catch (err) {
      console.error('[Admin VPS Config load error]', err);
    }
  };

  const handleSaveVpsConfig = async () => {
    setSavingVpsConfig(true);
    try {
      await saveVpsConfig({ vpsHost, vpsPort, vpsToken, coolifyUrl, coolifyToken });
      const { clearVpsConfigCache } = await import('../../lib/vpsConfig');
      clearVpsConfigCache();
      alert('VPS and Coolify configurations saved to server successfully!');
    } catch (err) {
      alert('Failed to save config: ' + err.message);
    } finally {
      setSavingVpsConfig(false);
    }
  };

  const [vpsTesting, setVpsTesting] = useState(false);
  const [vpsTestStatus, setVpsTestStatus] = useState(null);
  const [coolifyTesting, setCoolifyTesting] = useState(false);
  const [coolifyTestStatus, setCoolifyTestStatus] = useState(null);

  // Deployments tracking states
  const [deployments, setDeployments] = useState([]);
  const [loadingDeployments, setLoadingDeployments] = useState(false);
  const [deployingSim, setDeployingSim] = useState(false);

  const [upgradingTier, setUpgradingTier] = useState(null);
  const [billingProvider, setBillingProvider] = useState('polar');

  useEffect(() => {
    if (activeTab !== 'billing') return;
    fetch(`${API_BASE}/api/billing/status`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d?.provider) setBillingProvider(d.provider); })
      .catch(() => {});
  }, [activeTab]);

  const handleUpgrade = async (tier) => {
    setUpgradingTier(tier);
    try {
      const response = await fetch(`${API_BASE}/api/checkouts/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ tier }),
        credentials: 'include'
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate checkout session');
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL received');
      }
    } catch (err) {
      console.error('[Upgrade Error]', err);
      alert('Failed to start checkout: ' + err.message);
    } finally {
      setUpgradingTier(null);
    }
  };

  const activeProvider = PMAP[s.providerId] || PROVIDERS[0];
  const activeModel = s.customModel || s.model;

  // Sync validation status
  useEffect(() => {
    const hasFetched = s.providerFetchedModels?.[s.providerId]?.length > 0;
    setApiKeyValid(hasFetched);
    setFetchErr('');
  }, [s.providerId]);

  // Sync config back to parent
  useEffect(() => {
    if (onCfgChange) {
      onCfgChange({ ...s });
    }
  }, [s]);

  // VPS config is server-authoritative via /api/admin/vps-config (no localStorage mirror).

  // Debounced auto background-fetching of models and ping test on API key change
  useEffect(() => {
    if (!activeProvider.needsKey && s.providerId !== 'custom') {
      return; // No key needed, no auto fetch on key change
    }

    const currentKey = s.apiKey;
    if (!currentKey || currentKey.length < 8) {
      return; // Key too short to fetch
    }

    clearTimeout(keyDebounceRef.current);
    keyDebounceRef.current = setTimeout(async () => {
      const parsed = await handleFetchModels(true);
      if (parsed && parsed.length > 0) {
        const testModel = s.model || parsed[0].id;
        await doTestWithModel(testModel);
      }
    }, 1200);

    return () => clearTimeout(keyDebounceRef.current);
  }, [s.apiKey, s.providerId]);

  // Trigger auto-fetch & ping if we change provider and it already has a key saved but no models fetched
  useEffect(() => {
    if (s.apiKey && s.apiKey.length >= 8) {
      const fetchedList = s.providerFetchedModels?.[s.providerId] || [];
      if (fetchedList.length === 0) {
        (async () => {
          const parsed = await handleFetchModels(true);
          if (parsed && parsed.length > 0) {
            const testModel = s.model || parsed[0].id;
            await doTestWithModel(testModel);
          }
        })();
      }
    }
  }, [s.providerId]);

  useEffect(() => {
    fetchDevFlags()
      .then(flags => {
        setDevFlags(flags);
        saveDevFlagsToStorage(flags);
      })
      .catch(() => {});
  }, []);

  // Fetch admin telemetry & prompts on admin tab switch
  useEffect(() => {
    if ((activeTab === 'admin' || activeTab === 'dev-flags') && isAdmin) {
      fetchRuntimeInfo();
      fetchAdminStats();
      fetchAdminPromptsLocal();
      fetchFeedbackLogs();
      fetchGenLogs(logsSearch);
      fetchDeployments();
      fetchTierFeaturesAdmin();
      fetchDevFlagsAdmin();
      fetchVpsConfigAdmin();
      fetchAdminUsers();
      fetchAdminWorkspaces();
    }
  }, [activeTab, logsSearch]);

  // Redirect if user lands on a tab their tier/role cannot access
  useEffect(() => {
    if (!canAccessSettingsTab(activeTab, settingsAccess)) {
      setActiveTab('details');
    }
  }, [activeTab, settingsAccess.superadmin, settingsAccess.isTeamTier]);

  const fetchDevFlagsAdmin = async () => {
    try {
      const flags = await fetchDevFlags();
      setDevFlags(flags);
      saveDevFlagsToStorage(flags);
    } catch (err) {
      console.error('[Admin dev flags error]', err);
    }
  };

  const fetchAdminPromptsLocal = async () => {
    setLoadingPrompts(true);
    try {
      const prompts = await fetchAdminPrompts();
      setPrompts(prompts);
    } catch (err) {
      console.error('[Admin prompts error]', err);
    } finally {
      setLoadingPrompts(false);
    }
  };

  const handleTestBackend = async () => {
    setBackendTesting(true);
    setBackendTestResult(null);
    try {
      const data = await testBackendHealth();
      setBackendTestResult({ ok: true, message: data.status || 'ok' });
    } catch (err) {
      setBackendTestResult({ ok: false, message: err.message });
    } finally {
      setBackendTesting(false);
    }
  };

  const handleDbStressTest = async () => {
    setDbStressLoading(true);
    setDbStressResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/health-db-stress`, { credentials: 'include' });
      const data = await res.json();
      setDbStressResult({ ok: res.ok && data.status === 'ok', ...data });
    } catch (err) {
      setDbStressResult({ ok: false, error: err.message });
    } finally {
      setDbStressLoading(false);
    }
  };

  const handlePushToggle = (e) => {
    const checked = e.target.checked;
    setPushEnabled(checked);
    localStorage.setItem('mantra-push-enabled', checked ? 'true' : 'false');
    if (checked && window.Notification && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  };

  const upd = (k) => (v) => {
    setS(prev => {
      const mapKey = k === 'apiKey' ? 'providerKeys' :
        k === 'model' ? 'providerModels' :
          k === 'customModel' ? 'providerCustomModels' :
            k === 'customBase' ? 'providerBases' : null;
      if (mapKey) {
        return {
          ...prev,
          [k]: v,
          [mapKey]: { ...prev[mapKey], [prev.providerId]: v }
        };
      }
      return { ...prev, [k]: v };
    });
  };

  const selectModel = (modelId, isCustom = false) => {
    setS(prev => ({
      ...prev,
      model: isCustom ? '' : modelId,
      customModel: isCustom ? modelId : '',
      providerModels: { ...prev.providerModels, [prev.providerId]: isCustom ? '' : modelId },
      providerCustomModels: { ...prev.providerCustomModels, [prev.providerId]: isCustom ? modelId : '' }
    }));
    setSavedModelFlash(modelId);
    setTimeout(() => setSavedModelFlash(null), 2500);
  };

  const sw = (id) => {
    const np = PMAP[id];
    setS(prev => {
      const newKeys = { ...prev.providerKeys };
      const newModels = { ...prev.providerModels };
      const newCustomModels = { ...prev.providerCustomModels };
      const newBases = { ...prev.providerBases };

      const nextKey = newKeys[id] !== undefined ? newKeys[id] : '';
      const nextModel = newModels[id] || np.pinned[0]?.id || '';
      const nextCustom = newCustomModels[id] || '';
      const nextBase = newBases[id] || '';

      return {
        ...prev,
        providerId: id,
        apiKey: nextKey,
        model: nextModel,
        customModel: nextCustom,
        customBase: nextBase,
        providerKeys: { ...newKeys, [prev.providerId]: prev.apiKey },
        providerModels: { ...newModels, [prev.providerId]: prev.model },
        providerCustomModels: { ...newCustomModels, [prev.providerId]: prev.customModel },
        providerBases: { ...newBases, [prev.providerId]: prev.customBase }
      };
    });
    setTest({ status: null, msg: '' });
    setFetchErr('');
    setModelSearch('');
  };

  const handleFetchModels = async (isBackground = false) => {
    if (activeProvider.needsKey && !s.apiKey) {
      if (!isBackground) setFetchErr('API key required');
      return null;
    }
    setFetchingModels(true);
    setFetchErr('');
    setApiKeyValid(false);
    try {
      const targetBase = s.providerId === 'custom' ? s.customBase : activeProvider.base;
      const res = await fetch(`${API_BASE}/api/byok/models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          providerId: s.providerId,
          baseUrl: targetBase,
          apiKey: s.apiKey,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      const rawIds = Array.isArray(data.models) ? data.models : [];
      const parsedModels = rawIds.map((id) => ({ id, name: id }));
      if (parsedModels.length === 0) {
        throw new Error('No models returned by provider');
      }

      setS(prev => {
        const currentSelected = prev.customModel || prev.model;
        const stillValid = currentSelected && rawIds.includes(currentSelected);
        const nextModel = stillValid ? prev.model : parsedModels[0].id;
        return {
          ...prev,
          model: nextModel,
          customModel: stillValid ? prev.customModel : '',
          providerModels: { ...prev.providerModels, [prev.providerId]: nextModel },
          providerFetchedModels: {
            ...prev.providerFetchedModels,
            [prev.providerId]: parsedModels
          }
        };
      });
      setApiKeyValid(true);
      return parsedModels;
    } catch (err) {
      console.error(err);
      setFetchErr(err.message || (isBackground ? 'Auto-fetch failed' : 'Fetch failed'));
      setApiKeyValid(false);
      return null;
    } finally {
      setFetchingModels(false);
    }
  };

  const doTestWithModel = async (modelToTest) => {
    if (activeProvider.needsKey && !s.apiKey) {
      setTest({ status: 'fail', msg: 'API key required' });
      return false;
    }
    if (!modelToTest) {
      setTest({ status: 'fail', msg: 'Select or fetch a model first' });
      return false;
    }
    setTesting(true);
    setTest({ status: 'testing', msg: `Testing connection with ${modelToTest}…` });
    try {
      const targetBase = s.providerId === 'custom' ? s.customBase : activeProvider.base;
      const response = await fetch(`${API_BASE}/api/byok/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          providerId: s.providerId,
          baseUrl: targetBase,
          apiKey: s.apiKey,
          model: modelToTest,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'Connection check failed');
      }

      const fetchedList = (s.providerFetchedModels?.[s.providerId] || []).map((m) => m.id || m);
      saveByokConfig({
        providerId: s.providerId,
        baseUrl: targetBase,
        apiKey: s.apiKey,
        selectedModel: modelToTest,
        models: fetchedList,
        verified: true,
        verifiedAt: data.verifiedAt || new Date().toISOString(),
        lastLatencyMs: data.latencyMs ?? null,
      });

      setTest({
        status: 'ok',
        msg: `Connected (${data.latencyMs || 0}ms): "${data.reply || 'OK'}"`,
      });
      return true;
    } catch (e) {
      setTest({ status: 'fail', msg: e.message || 'Failed' });
      return false;
    } finally {
      setTesting(false);
    }
  };

  const doTest = async () => {
    await doTestWithModel(activeModel);
  };

  const fetchAdminStats = async () => {
    setLoadingTelemetry(true);
    try {
      setTelemetry(await fetchAdminTelemetry());
    } catch (err) {
      console.error('[Admin stats error]', err);
    } finally {
      setLoadingTelemetry(false);
    }
  };

  const fetchFeedbackLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/feedback-logs`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.logs) {
        setFeedbackLogs(data.logs);
      }
    } catch (err) {
      console.error('[Admin feedback logs error]', err);
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleClearLogs = async () => {
    if (!confirm("Are you sure you want to purge all self-learning records? This cannot be undone.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/clear-feedback-logs`, {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        setFeedbackLogs([]);
        alert("Self-learning logs cleared successfully!");
      }
    } catch (err) {
      alert("Failed to clear logs: " + err.message);
    }
  };


  const handleUpdatePrompts = async () => {
    setSavingPrompts(true);
    try {
      await saveSystemPrompts(prompts);
      alert('System prompts updated. Enhance and AI Pick Tags now use the saved prompts.');
    } catch (err) {
      alert('Failed to update prompts: ' + err.message);
    } finally {
      setSavingPrompts(false);
    }
  };

  const fetchGenLogs = async (searchVal = '') => {
    setLoadingGenLogs(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/generation-logs?search=${encodeURIComponent(searchVal)}`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.logs) {
        setGenLogs(data.logs);
      }
    } catch (err) {
      console.error('[Admin gen logs error]', err);
    } finally {
      setLoadingGenLogs(false);
    }
  };

  const handleClearGenLogs = async () => {
    if (!confirm("Are you sure you want to delete all generation audit logs? This cannot be undone.")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/clear-generation-logs`, {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        setGenLogs([]);
        alert("Generation audit logs cleared!");
      }
    } catch (err) {
      alert("Failed to clear logs: " + err.message);
    }
  };

  const handleGenerateLogsSummary = async () => {
    setGeneratingSummary(true);
    setLogsSummary('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/generation-logs/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: s.providerId,
          model: activeModel,
          apiKey: s.apiKey,
          customBase: s.customBase
        }),
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.summary) {
        setLogsSummary(data.summary);
      } else {
        throw new Error(data.error || 'Server error');
      }
    } catch (err) {
      alert("Failed to generate report: " + err.message);
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleExportLogs = () => {
    const jsonStr = JSON.stringify(genLogs, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `generation_audit_logs_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifyVPS = async () => {
    if (!vpsHost) {
      setVpsTestStatus('error-missing');
      return;
    }
    setVpsTesting(true);
    setVpsTestStatus(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/vps-config/verify-vps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vpsHost, vpsPort, vpsToken }),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setVpsTestStatus('success');
          return;
        }
      }
      setVpsTestStatus('error');
    } catch (err) {
      console.error('VPS verification failed:', err);
      setVpsTestStatus('error');
    } finally {
      setVpsTesting(false);
    }
  };

  const handleVerifyCoolify = async () => {
    if (!coolifyUrl || !coolifyToken) {
      setCoolifyTestStatus('error-missing');
      return;
    }
    setCoolifyTesting(true);
    setCoolifyTestStatus(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/vps-config/verify-coolify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coolifyUrl, coolifyToken }),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setCoolifyTestStatus('success');
          return;
        }
      }
      setCoolifyTestStatus('error');
    } catch (err) {
      console.error('Coolify verification failed:', err);
      setCoolifyTestStatus('error');
    } finally {
      setCoolifyTesting(false);
    }
  };

  const fetchDeployments = async () => {
    setLoadingDeployments(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/deployments`, { credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.deployments) {
        setDeployments(data.deployments);
      }
    } catch (err) {
      console.error('[Admin deployments fetch error]', err);
    } finally {
      setLoadingDeployments(false);
    }
  };

  const simulateDeployment = async (projectName, platform) => {
    setDeployingSim(true);
    try {
      const versions = ['v1.2.0', 'v2.0.1-rc3', 'v3.0.0', 'v1.1.2-build', 'v0.9.8-hotfix'];
      const randomVer = versions[Math.floor(Math.random() * versions.length)];
      const logMessages = [
        `Initializing build for ${projectName} on ${platform}...`,
        `Checking environment parameters...`,
        `Compressing bundle and copying artifacts...`,
        `Configuring edge headers and TLS endpoints...`,
        `Deployment finished successfully. Notifying Superadmin Panel!`
      ].join('\n');

      const res = await fetch(`${API_BASE}/api/admin/deployments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName,
          platform,
          status: 'success',
          version: randomVer,
          logs: logMessages
        }),
        credentials: 'include'
      });
      if (!res.ok) {
        let errMsg = `HTTP ${res.status}`;
        try {
          const text = await res.text();
          if (text) errMsg = text;
        } catch { }
        throw new Error(errMsg);
      }
      const data = await res.json();
      if (data.success) {
        alert(`Deployment simulation triggered successfully! Notification sent to the superadmin panel.`);
        fetchDeployments();
      } else {
        throw new Error(data.error || 'Server rejected simulation');
      }
    } catch (err) {
      alert(`Simulation failed: ${err.message}`);
    } finally {
      setDeployingSim(false);
    }
  };

  const handleClearDeployments = async () => {
    if (!confirm("Are you sure you want to clear all deployment notification logs?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/clear-deployments`, {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        setDeployments([]);
        alert("Deployment notification logs cleared successfully.");
      }
    } catch (err) {
      alert("Failed to clear deployments: " + err.message);
    }
  };

  const fetchedList = s.providerFetchedModels?.[s.providerId] || [];
  const filteredFetched = fetchedList.filter(m =>
    m.id.toLowerCase().includes(modelSearch.toLowerCase()) ||
    m.name.toLowerCase().includes(modelSearch.toLowerCase())
  );

  const onSettingsDragStart = (e) => {
    if (isStacked || e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const pointerId = e.pointerId;
    modalDragRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: modalOffset.x,
      offsetY: modalOffset.y,
    };
    setModalDragging(true);
    e.currentTarget.setPointerCapture?.(pointerId);

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const dx = moveEvent.clientX - modalDragRef.current.x;
      const dy = moveEvent.clientY - modalDragRef.current.y;
      setModalOffset({
        x: modalDragRef.current.offsetX + dx,
        y: modalDragRef.current.offsetY + dy,
      });
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      setModalDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div 
      onClick={onClose}
      className="settings-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div 
        ref={settingsPanelRef}
        className={['fu', 'settings-modal-panel', modalDragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
        data-product-ui
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff',
          border: '1px solid rgba(0, 0, 0, 0.08)',
          borderRadius: 16,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.16)',
          transform: isStacked ? undefined : `translate(${modalOffset.x}px, ${modalOffset.y}px)`,
        }}
      >
        <div
          className="ui-modal-drag-bar settings-modal-drag-bar"
          onPointerDown={onSettingsDragStart}
          aria-label="Drag to reposition settings"
          role="button"
          tabIndex={0}
        />
        <SettingsMobileTabBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          settingsAccess={settingsAccess}
          onNavigateExternal={(target) => {
            if (target === 'docs' && onNavigateToDocs) {
              onClose();
              onNavigateToDocs();
            }
          }}
        />
        <div className="settings-modal-body-row">
        {/* Sidebar tabs inside settings modal */}
        <SettingsModalSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          settingsAccess={settingsAccess}
          onLogout={onLogout}
          onNavigateExternal={(target) => {
            if (target === 'docs' && onNavigateToDocs) {
              onClose();
              onNavigateToDocs();
            }
          }}
        />

        {/* Modal content */}
        <div className="settings-modal-content" style={{ position: 'relative' }}>
          <button
            onClick={onClose}
            className="settings-modal-close tap-target"
            style={{
              position: 'absolute',
              top: 24,
              right: 24,
              background: 'none',
              border: 'none',
              fontSize: 24,
              color: C.outline,
              cursor: 'pointer',
              outline: 'none',
              lineHeight: 1,
              zIndex: 100
            }}
          >
            ×
          </button>

          <div key={activeTab} className="settings-tab-panel" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {activeTab === 'details' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1 }} className="fi">
              <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 8 }}>Account Details</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>FULL NAME</label>
                  <div style={{ fontSize: 16, color: C.onSurf, marginTop: 4, fontWeight: 600 }}>{user.name || 'yura'}</div>
                </div>
                <div style={{ borderBottom: `1px solid ${C.outlineVar}33` }} />
                <div>
                  <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>EMAIL ADDRESS</label>
                  <div style={{ fontSize: 15, color: C.onSurf, marginTop: 4 }}>{user.email || 'yuradhyan@gmail.com'}</div>
                </div>
                <div style={{ borderBottom: `1px solid ${C.outlineVar}33` }} />
                <div>
                  <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>ROLE ACCESS</label>
                  <div style={{ fontSize: 12, fontFamily: C.mono, color: C.orange, marginTop: 4, textTransform: 'uppercase', fontWeight: 600 }}>
                    {user.role === 'admin' ? 'Superadmin' : (user.role || 'member')}
                  </div>
                </div>
                <div style={{ borderBottom: `1px solid ${C.outlineVar}33` }} />

                {/* Security & Password Section */}
                <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <h4 style={{ fontFamily: C.head, fontSize: 16, fontWeight: 700, color: C.navy, marginTop: 10, marginBottom: 4 }}>Security & Change Password</h4>

                  {passwordStatus && (
                    <div style={{
                      padding: '10px 14px',
                      borderRadius: 8,
                      fontSize: 12,
                      background: passwordStatus.type === 'success' ? 'rgba(52, 168, 83, 0.1)' : 'rgba(234, 67, 53, 0.1)',
                      color: passwordStatus.type === 'success' ? C.green : C.red,
                      border: `1px solid ${passwordStatus.type === 'success' ? '#34A85333' : '#EA433533'}`,
                      fontFamily: C.body
                    }}>
                      {passwordStatus.message}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                      <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 6, letterSpacing: '0.05em' }}>CURRENT PASSWORD</label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={e => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          name="current-password"
                          autoComplete="current-password"
                          style={{
                            width: '100%',
                            padding: '10px 40px 10px 14px',
                            border: `1px solid ${C.outlineVar}`,
                            borderRadius: 8,
                            fontSize: 13,
                            fontFamily: C.mono,
                            boxSizing: 'border-box',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          style={{
                            position: 'absolute',
                            right: 12,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 14,
                            padding: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: 0.6
                          }}
                        >
                          {showCurrentPassword ? '👁️' : '👁️‍🗨️'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 6, letterSpacing: '0.05em' }}>NEW PASSWORD</label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={e => setNewPassword(e.target.value)}
                          placeholder="Enter new password"
                          name="new-password"
                          autoComplete="new-password"
                          style={{
                            width: '100%',
                            padding: '10px 40px 10px 14px',
                            border: `1px solid ${C.outlineVar}`,
                            borderRadius: 8,
                            fontSize: 13,
                            fontFamily: C.mono,
                            boxSizing: 'border-box',
                            outline: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          style={{
                            position: 'absolute',
                            right: 12,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: 14,
                            padding: 0,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: 0.6
                          }}
                        >
                          {showNewPassword ? '👁️' : '👁️‍🗨️'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontFamily: C.body, color: C.onSurfVar, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={showCurrentPassword && showNewPassword}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setShowCurrentPassword(checked);
                          setShowNewPassword(checked);
                        }}
                        style={{ cursor: 'pointer' }}
                      />
                      <span>Show typed passwords</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={passwordLoading}
                    style={{
                      alignSelf: 'flex-start',
                      background: C.navy,
                      color: C.white,
                      border: 'none',
                      borderRadius: 8,
                      padding: '10px 20px',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: passwordLoading ? 'default' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginTop: 6
                    }}
                  >
                    {passwordLoading ? <Spin size={12} color="#fff" /> : '🔐'} Update Password
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1, overflowY: 'auto', paddingRight: 6 }} className="fi orange-scroll">
              <div>
                <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>Billings & Plan</h3>
                <p style={{ fontSize: 12, color: C.onSurfVar }}>Manage your subscriptions and explore plan features.</p>
              </div>

              {/* Active Plan Status Banner (Glassmorphism + Gradients) */}
              <div style={{
                background: isTeam ? C.surfLow : C.surfLow,
                border: isTeam 
                  ? `1px solid ${C.outlineVar}`
                  : `1px solid ${C.outlineVar}`,
                borderRadius: 16,
                padding: '20px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                boxShadow: 'none',
                backdropFilter: 'none'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontSize: 11, fontFamily: C.mono, color: C.outline, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Current Subscription</div>
                  <h4 style={{ fontSize: 18, fontWeight: 800, color: C.navy, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isTeam ? '⚡ Mantra Team Tier' : '🆓 Free Foundation Plan'}
                    {isAdmin && (
                      <span style={{
                        fontSize: 9,
                        fontFamily: C.mono,
                        color: C.orange,
                        background: `${C.orange}1a`,
                        border: `1px solid ${C.orange}33`,
                        padding: '2px 8px',
                        borderRadius: 99,
                        fontWeight: 700
                      }}>ADMIN BYPASS</span>
                    )}
                  </h4>
                  <div style={{ fontSize: 13, color: C.onSurfVar, marginTop: 4, lineHeight: 1.5 }}>
                    {isTeam
                      ? 'All features unlocked: 15-file agent blueprints, full custom parameters selection, local STDIO & SSE MCP Server, and collaborative branches.'
                      : 'You are currently on the Free Tier, limited to 3 documents per project compile. Upgrade to configure custom stacks and unlock AI agents.'}
                  </div>
                </div>
                {isTeam && (
                  <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: C.navy,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                    color: '#fff',
                    boxShadow: '0 4px 14px rgba(255, 68, 0, 0.25)',
                    flexShrink: 0
                  }}>
                    💎
                  </div>
                )}
              </div>

              {/* Pricing Cards Grid */}
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 24,
                marginTop: 12,
                justifyContent: 'center',
                width: '100%'
              }}>
                {/* Free Plan Card */}
                <div style={{
                  background: '#fff',
                  border: `1px solid ${C.outlineVar}33`,
                  borderRadius: 16,
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 20,
                  flex: '1 1 280px',
                  maxWidth: 340,
                  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.02)',
                  transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                  position: 'relative'
                }} className="plan-card">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 12, fontFamily: C.mono, color: C.outline, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Foundation</span>
                    <span style={{ fontSize: 20, fontWeight: 800, color: C.navy }}>Free Tier</span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2, marginTop: 4 }}>
                      <span style={{ fontSize: 36, fontWeight: 800, color: C.navy, fontFamily: C.head }}>$0</span>
                      <span style={{ fontSize: 12, color: C.outline }}>/ month</span>
                    </div>
                  </div>
                  
                  <div style={{ borderBottom: `1px solid ${C.outlineVar}22` }} />

                  <div style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.6, flexGrow: 1 }}>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> 3 core context files per compile
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> PRD, DB Schema & basic bootstrap
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Bring Your Own Key (BYOK)
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.5 }}>
                        <span style={{ color: C.red, fontWeight: 'bold' }}>✗</span> Locked framework tag parameters
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.5 }}>
                        <span style={{ color: C.red, fontWeight: 'bold' }}>✗</span> Locked MCP SSE connection channel
                      </li>
                    </ul>
                  </div>

                  <button
                    disabled={true}
                    style={{
                      background: '#f3f4f6',
                      color: '#9ca3af',
                      borderRadius: 10,
                      border: `1px solid ${C.outlineVar}22`,
                      padding: '12px 16px',
                      fontSize: 13,
                      fontWeight: 700,
                      textAlign: 'center',
                      cursor: 'default',
                      width: '100%',
                      marginTop: 8
                    }}
                  >
                    {!isTeam ? 'Active Foundation' : 'Inactive'}
                  </button>
                </div>

                {/* Team Plan Card (Premium Styled Card with Glow and Gradient Accent) */}
                <div style={{
                  background: '#fff',
                  border: `2px solid ${C.orange}`,
                  borderRadius: 16,
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 20,
                  flex: '1 1 280px',
                  maxWidth: 340,
                  boxShadow: '0 20px 40px rgba(255, 68, 0, 0.08)',
                  transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                  position: 'relative'
                }} className="plan-card premium-shadow">
                  <div style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    background: C.orange,
                    color: '#fff',
                    fontSize: 9,
                    fontWeight: 700,
                    fontFamily: C.mono,
                    padding: '3px 10px',
                    borderRadius: 99,
                    boxShadow: '0 2px 8px rgba(255, 68, 0, 0.3)'
                  }}>RECOMMENDED</div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 12, fontFamily: C.mono, color: C.orange, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Professional</span>
                    <span style={{ fontSize: 20, fontWeight: 800, color: C.navy }}>Mantra Team</span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 2, marginTop: 4 }}>
                      <span style={{ fontSize: 36, fontWeight: 800, color: C.navy, fontFamily: C.head }}>$8.80</span>
                      <span style={{ fontSize: 12, color: C.outline }}>/ month</span>
                    </div>
                  </div>

                  <div style={{ borderBottom: `1px solid ${C.outlineVar}22` }} />

                  <div style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.6, flexGrow: 1 }}>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Complete Agent Context Packs (15 files)
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Interactive parameter tag selector
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Model Context Protocol (MCP) Server
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Auto-Cost Optimizer & live telemetry
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Direct git collaborative branches
                      </li>
                      <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: C.green, fontWeight: 'bold' }}>✓</span> Custom knowledge base integration
                      </li>
                    </ul>
                  </div>

                  <button
                    disabled={isTeam || upgradingTier !== null}
                    onClick={() => handleUpgrade('team')}
                    style={{
                      background: isTeam 
                        ? '#f3f4f6' 
                        : C.orange,
                      color: isTeam ? '#9ca3af' : '#fff',
                      borderRadius: 10,
                      border: isTeam ? `1px solid ${C.outlineVar}22` : 'none',
                      padding: '12px 16px',
                      fontSize: 13,
                      fontWeight: 700,
                      textAlign: 'center',
                      cursor: (isTeam || upgradingTier !== null) ? 'default' : 'pointer',
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      boxShadow: isTeam ? 'none' : '0 4px 14px rgba(255, 68, 0, 0.25)',
                      transition: 'all 0.2s',
                      marginTop: 8
                    }}
                    className={isTeam ? "" : "hv-lift"}
                  >
                    {upgradingTier === 'team' && <Spin size={12} color="#fff" />}
                    {isTeam ? 'Active Team Plan' : 'Unlock Team Tier'}
                  </button>
                </div>
              </div>

              <div style={{ fontSize: 11, color: C.outline, fontStyle: 'italic', textAlign: 'center', marginTop: 12 }}>
                {billingProvider === 'mayar'
                  ? 'Payments via Mayar.id — QRIS, bank transfer & e-wallet. Mayar sends invoice, receipt & follow-up emails automatically. Your plan upgrades when payment is confirmed.'
                  : 'Payments processed securely via Polar.sh checkout. Tiers update automatically.'}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1 }} className="fi">
              <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 8 }}>Notification Settings</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={pushEnabled}
                    onChange={handlePushToggle}
                    style={{ marginTop: 5, cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: C.navy }}>Enable Push Notifications</div>
                    <div style={{ fontSize: 13, color: C.onSurfVar, marginTop: 4, lineHeight: 1.5 }}>
                      Receive a desktop notification when context compiling is completed in background browser tabs.
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'workspace-overview' && (
            <WorkspaceOverviewPanel
              tier={billingTier}
              isAdmin={isAdmin}
              tierFeatures={runtimeTierFeatures || tierFeatures}
              featureBucket={isAdmin ? 'team' : billingTier === 'team' ? 'team' : billingTier === 'pro' ? 'pro' : 'free'}
            />
          )}

          {activeTab === 'health' && settingsAccess.canMonitoring && (
            <HealthMonitorPanel
              cfg={s}
              tier={billingTier}
              isAdmin={isAdmin}
              onRunDbStress={isAdmin ? handleDbStressTest : undefined}
              dbStressLoading={dbStressLoading}
              dbStressResult={dbStressResult}
            />
          )}

          {activeTab === 'client-logs' && settingsAccess.canMonitoring && (
            <ClientLogPanel />
          )}

          {activeTab === 'system-events' && settingsAccess.canMonitoring && (
            <SystemEventsPanel isAdmin={isAdmin} />
          )}

          {activeTab === 'workspace-audit' && settingsAccess.canMonitoring && (
            <WorkspaceAuditPanel />
          )}

          {activeTab === 'ai-settings' && (
            <SettingsPanelShell tabId="ai-settings" title="Generation tuning">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={rtkEnabled}
                    onChange={(e) => setRtkEnabled(e.target.checked)}
                    style={{ marginTop: 5, cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: C.navy }}>RTK Token Saver (Lossless Context Compression)</div>
                    <div style={{ fontSize: 13, color: C.onSurfVar, marginTop: 4, lineHeight: 1.5 }}>
                      Filters files passed to AI context through RTK compression: drops repetitive logs, truncates massive traces, and collapses git diff hunks to save 20-40% input tokens.
                    </div>
                  </div>
                </label>

                <div style={{ borderBottom: `1px solid ${C.outlineVar}22` }} />

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={cavemanEnabled}
                    onChange={(e) => setCavemanEnabled(e.target.checked)}
                    style={{ marginTop: 5, cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: C.navy }}>Caveman Conciseness Mode</div>
                    <div style={{ fontSize: 13, color: C.onSurfVar, marginTop: 4, lineHeight: 1.5 }}>
                      Forces AI completions to be ultra-terse, skipping fluff, pleasantries, and articles. Saves output tokens and speeds up generation times.
                    </div>
                  </div>
                </label>

                {cavemanEnabled && (
                  <div className="fu" style={{ marginLeft: 26, background: C.surfLow, padding: 16, borderRadius: 10, border: `1px solid ${C.outlineVar}33` }}>
                    <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 8 }}>CONCISENESS LEVEL</label>
                    <select
                      value={cavemanLevel}
                      onChange={(e) => setCavemanLevel(e.target.value)}
                      style={{
                        padding: '10px 14px',
                        borderRadius: 6,
                        border: `1px solid ${C.outlineVar}`,
                        background: '#fff',
                        fontSize: 13,
                        width: '100%',
                        fontFamily: C.body,
                        color: C.onSurf,
                        outline: 'none'
                      }}
                    >
                      <option value="lite">Lite Caveman (Terseness without pleasantries)</option>
                      <option value="full">Full Caveman (Fragments, drop articles, [thing] [action] [reason])</option>
                      <option value="ultra">Ultra Caveman (Telegraphic abbreviations, arrows X {"->"} Y)</option>
                    </select>
                  </div>
                )}
              </div>
            </SettingsPanelShell>
          )}

          {activeTab === 'developer' && (
            settingsAccess.canIntegrations ? (
            <DeveloperConnectionPanel
              apiBase={API_BASE}
              onTest={handleTestBackend}
              testing={backendTesting}
              testResult={backendTestResult}
            />
            ) : (
            <SettingsTierGatePanel
              title="Backend connection"
              description="Connect external backends and verify API reachability. Available on the Team plan."
              onUpgrade={handleUpgrade}
              upgrading={upgradingTier === 'team'}
            />
            )
          )}

          {activeTab === 'providers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }} className="fi">
              <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>Bring Your Own Key (BYOK)</h3>
              <p style={{ fontSize: 12, color: C.onSurfVar, marginBottom: 8 }}>Select a provider and enter your API key. Pinned models are shown by default; others fetch in the background.</p>

              {/* Provider Row (Scrollable Horizontal list for visual premium feel) */}
              <div style={{
                display: 'flex',
                gap: 10,
                overflowX: 'auto',
                paddingBottom: 10,
                borderBottom: `1px solid ${C.outlineVar}33`,
                marginBottom: 10
              }}>
                {PROVIDERS.map(pv => {
                  const on = s.providerId === pv.id;
                  return (
                    <button
                      key={pv.id}
                      onClick={() => sw(pv.id)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: 8,
                        border: `1px solid ${on ? pv.color : C.outlineVar}`,
                        background: on ? `${pv.color}11` : C.white,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s',
                        fontSize: 12,
                        fontWeight: 600,
                        color: on ? pv.color : C.onSurfVar
                      }}
                    >
                      <span style={{ fontSize: 14 }}>{pv.icon}</span>
                      <span>{pv.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* API Key Form with Auto-Fetching indication */}
              {activeProvider.needsKey && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>API KEY</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {fetchingModels && (
                        <span style={{ fontSize: 10, color: C.orange, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Spin size={10} color={C.orange} /> Fetching models...
                        </span>
                      )}
                      {apiKeyValid && !fetchingModels && (
                        <span style={{
                          fontSize: 9,
                          color: C.green,
                          fontWeight: 700,
                          fontFamily: C.mono,
                          background: `${C.green}15`,
                          padding: '2px 8px',
                          borderRadius: 4
                        }}>
                          ✓ MODELS SYNCED
                        </span>
                      )}
                    </div>
                  </div>
                  <input
                    type="password"
                    value={s.apiKey}
                    onChange={e => upd('apiKey')(e.target.value)}
                    placeholder={activeProvider.keyPh}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      border: `1px solid ${C.outlineVar}`,
                      borderRadius: 6,
                      fontSize: 13,
                      fontFamily: C.mono,
                      outline: 'none'
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <span style={{ fontSize: 10, color: C.outline }}>{activeProvider.keyHint}</span>
                    {fetchErr && <span style={{ fontSize: 10, color: C.red, fontFamily: C.mono }}>{fetchErr}</span>}
                  </div>
                </div>
              )}

              {activeProvider.customBase && (
                <div style={{ marginTop: 8 }}>
                  <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 6, letterSpacing: '0.05em' }}>BASE URL</label>
                  <input
                    value={s.customBase || ''}
                    onChange={e => upd('customBase')(e.target.value)}
                    placeholder="https://your-endpoint.com/v1"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      border: `1px solid ${C.outlineVar}`,
                      borderRadius: 6,
                      fontSize: 13,
                      fontFamily: C.mono,
                      outline: 'none'
                    }}
                  />
                </div>
              )}

              {/* Connection Verification Banners */}
              {test.status === 'ok' && (
                <div style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: `${C.green}11`,
                  border: `1px solid ${C.green}33`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  marginTop: 8
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: C.green, fontSize: 13 }}>
                    <span>✓</span> Connection verified successfully!
                  </div>
                  <div style={{ fontSize: 11, color: C.onSurfVar }}>
                    Please select your preferred AI model from the options below to automatically activate it for the Mantra Forge engine.
                  </div>
                </div>
              )}

              {test.status === 'fail' && (
                <div style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: `${C.red}11`,
                  border: `1px solid ${C.red}33`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  marginTop: 8
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: C.red, fontSize: 13 }}>
                    <span>✗</span> Connection failed
                  </div>
                  <div style={{ fontSize: 11, color: C.onSurfVar, fontFamily: C.mono }}>
                    {test.msg}
                  </div>
                </div>
              )}

              {test.status === 'testing' && (
                <div style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: `${C.orange}11`,
                  border: `1px solid ${C.orange}33`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  marginTop: 8
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: C.orange, fontSize: 13 }}>
                    <Spin size={12} color={C.orange} /> Verifying connection...
                  </div>
                  <div style={{ fontSize: 11, color: C.onSurfVar }}>
                    {test.msg}
                  </div>
                </div>
              )}

              {/* Model selection */}
              <div style={{ marginTop: 8 }}>
                <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 6, letterSpacing: '0.05em' }}>MODEL SELECT</label>

                {fetchedList.length > 0 && (
                  <input
                    type="text"
                    value={modelSearch}
                    onChange={e => setModelSearch(e.target.value)}
                    placeholder="🔍 Search all models..."
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      border: `1px solid ${C.outlineVar}44`,
                      borderRadius: 6,
                      fontSize: 12,
                      fontFamily: C.mono,
                      marginBottom: 8,
                      outline: 'none'
                    }}
                  />
                )}

                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  maxHeight: 180,
                  overflowY: 'auto',
                  border: `1px solid ${C.outlineVar}33`,
                  borderRadius: 8,
                  padding: 6,
                  background: C.surfLow
                }}>
                  {/* Pinned Models */}
                  {activeProvider.pinned.map(m => {
                    const on = s.model === m.id && !s.customModel;
                    const isFlashed = savedModelFlash === m.id;
                    return (
                      <div
                        key={m.id}
                        onClick={() => selectModel(m.id)}
                        style={{
                          padding: '8px 12px',
                          border: `1px solid ${on ? C.orange : isFlashed ? C.green : 'transparent'}`,
                          borderRadius: 6,
                          background: on ? C.white : isFlashed ? `${C.green}15` : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          transform: isFlashed ? 'scale(1.02)' : 'none',
                          boxShadow: isFlashed ? `0 0 10px ${C.green}44` : 'none',
                          transition: 'all 0.15s'
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 500, color: C.navy, fontFamily: C.mono }}>{m.name}</span>
                        <span style={{ fontSize: 9, fontFamily: C.mono, color: C.outline }}>{m.id || 'Custom'}</span>
                      </div>
                    );
                  })}

                  {/* Fetched Models */}
                  {filteredFetched.length > 0 && (
                    <>
                      <div style={{ fontSize: 9, fontFamily: C.mono, color: C.outline, padding: '6px 8px 4px', borderTop: `1px solid ${C.outlineVar}22` }}>
                        SYNCED MODELS
                      </div>
                      {filteredFetched.map(m => {
                        const on = s.model === m.id && !s.customModel;
                        const isFlashed = savedModelFlash === m.id;
                        return (
                          <div
                            key={m.id}
                            onClick={() => selectModel(m.id)}
                            style={{
                              padding: '8px 12px',
                              border: `1px solid ${on ? C.orange : isFlashed ? C.green : 'transparent'}`,
                              borderRadius: 6,
                              background: on ? C.white : isFlashed ? `${C.green}15` : 'transparent',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              transform: isFlashed ? 'scale(1.02)' : 'none',
                              boxShadow: isFlashed ? `0 0 10px ${C.green}44` : 'none',
                              transition: 'all 0.15s'
                            }}
                          >
                            <span style={{ fontSize: 12, color: C.onSurf, fontFamily: C.mono }}>{m.name}</span>
                            <span style={{ fontSize: 9, fontFamily: C.mono, color: C.outline }}>{m.id}</span>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>

              {/* Custom Model ID */}
              <div style={{ marginTop: 8 }}>
                <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, display: 'block', marginBottom: 6, letterSpacing: '0.05em' }}>CUSTOM MODEL ID OVERRIDE</label>
                <input
                  value={s.customModel}
                  onChange={e => upd('customModel')(e.target.value)}
                  placeholder={activeProvider.pinned[0]?.id || 'Enter exact model ID'}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: `1px solid ${C.outlineVar}`,
                    borderRadius: 6,
                    fontSize: 12,
                    fontFamily: C.mono,
                    outline: 'none'
                  }}
                />
              </div>

              {/* Actions & connection test */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 12,
                background: C.surfLow,
                borderRadius: 8,
                padding: '12px 16px'
              }}>
                <div style={{ fontSize: 12, color: C.onSurfVar }}>
                  Active: <span style={{ fontFamily: C.mono, fontWeight: 700, color: C.orange }}>{activeModel || 'None'}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {test.msg && (
                    <span style={{
                      fontSize: 11,
                      fontFamily: C.mono,
                      fontWeight: 700,
                      color: test.status === 'ok' ? C.green : test.status === 'testing' ? C.amber : C.red
                    }}>
                      {test.status === 'ok' ? '✓ Connected' : test.msg}
                    </span>
                  )}
                  <button
                    onClick={doTest}
                    disabled={testing || !activeModel}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 6,
                      border: `1px solid ${C.outlineVar}`,
                      background: C.white,
                      cursor: testing ? 'default' : 'pointer',
                      fontSize: 11,
                      fontWeight: 600,
                      fontFamily: C.body,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                  >
                    {testing ? <Spin size={12} /> : '⚡'} Test API
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mcp' && (
            settingsAccess.canIntegrations ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 6 }} className="fi orange-scroll">
              <div>
                <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>
                  🔌 Model Context Protocol (MCP) Server
                </h3>
                <p style={{ fontSize: 12, color: C.onSurfVar }}>
                  Expose Mantra Forge as a standard MCP server to feed active project blueprints and self-correcting rules directly to your AI agents.
                </p>
              </div>

              {mcpLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, padding: 40 }}>
                  <Spin size={28} />
                  <span style={{ fontSize: 13, color: C.outline, marginTop: 12, fontFamily: C.body }}>Loading MCP configuration...</span>
                </div>
              ) : !mcpEligible ? (
                <div style={{
                  background: 'rgba(255, 68, 0, 0.03)',
                  border: `1px solid ${C.orange}33`,
                  borderRadius: 16,
                  padding: '32px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 16,
                  maxWidth: 600,
                  margin: '20px auto'
                }}>
                  <div style={{ fontSize: 48 }}>🔒</div>
                  <h4 style={{ fontFamily: C.head, fontSize: 18, fontWeight: 700, color: C.navy, margin: 0 }}>
                    Exclusive Team Tier Feature
                  </h4>
                  <p style={{ fontSize: 13, color: C.onSurfVar, lineHeight: 1.6, margin: 0 }}>
                    The local STDIO & SSE MCP Server transport allows agentic IDEs (like Cursor and Windsurf) to directly query the active blueprint schemas, product requirements, and validation logs generated in your workspace.
                  </p>
                  <button
                    onClick={() => setActiveTab('billing')}
                    style={{
                      background: C.orange,
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 10,
                      padding: '12px 28px',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(255, 68, 0, 0.2)',
                      transition: 'all 0.2s'
                    }}
                    className="hv-lift"
                  >
                    Upgrade to Team Plan
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  {mcpError && (
                    <div style={{ background: `${C.red}11`, border: `1px solid ${C.red}33`, color: C.red, borderRadius: 8, padding: 12, fontSize: 12, fontFamily: C.body }}>
                      ⚠️ Error: {mcpError}
                    </div>
                  )}

                  {/* Token Status / Generator Card */}
                  <div style={{
                    background: C.surfLow,
                    border: `1px solid ${C.outlineVar}44`,
                    borderRadius: 12,
                    padding: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 18 }}>🔑</span>
                        <span style={{ fontFamily: C.head, fontSize: 15, fontWeight: 600, color: C.onSurf }}>
                          MCP Access Token
                        </span>
                      </div>
                      <span style={{
                        fontSize: 10,
                        fontFamily: C.mono,
                        fontWeight: 700,
                        background: 'rgba(52, 168, 83, 0.12)',
                        color: C.green,
                        padding: '3px 8px',
                        borderRadius: 6
                      }}>
                        ACTIVE USER TIER
                      </span>
                    </div>

                    {!mcpToken ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
                        <p style={{ fontSize: 12, color: C.onSurfVar, margin: 0 }}>
                          You have not generated an MCP API token yet. Generate one below to enable connections.
                        </p>
                        <button
                          onClick={handleGenerateMcpToken}
                          disabled={generatingToken}
                          style={{
                            background: C.navy,
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: 8,
                            padding: '10px 20px',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: generatingToken ? 'default' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            transition: 'all 0.15s'
                          }}
                          className="hv-lift"
                        >
                          {generatingToken ? <Spin size={12} /> : '🔌'} Generate MCP Key
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {/* Token Input Row */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <label style={{ fontSize: 11, fontFamily: C.mono, color: C.outline }}>API KEY TOKEN</label>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input
                              type={showMcpToken ? "text" : "password"}
                              readOnly
                              value={mcpToken}
                              style={{
                                flex: 1,
                                padding: '10px 14px',
                                borderRadius: 8,
                                border: `1px solid ${C.outlineVar}66`,
                                background: C.white,
                                fontFamily: C.mono,
                                fontSize: 12,
                                color: C.onSurf,
                                outline: 'none'
                              }}
                            />
                            <button
                              onClick={() => setShowMcpToken(!showMcpToken)}
                              style={{
                                padding: '0 12px',
                                border: `1px solid ${C.outlineVar}66`,
                                borderRadius: 8,
                                background: C.white,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                fontFamily: C.body,
                                color: C.onSurfVar
                              }}
                            >
                              {showMcpToken ? "Hide" : "Show"}
                            </button>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(mcpToken);
                                alert('Mcp Token copied to clipboard!');
                              }}
                              style={{
                                padding: '0 12px',
                                border: `1px solid ${C.outlineVar}66`,
                                borderRadius: 8,
                                background: C.white,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                fontFamily: C.body,
                                color: C.onSurfVar
                              }}
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        {/* Streamable HTTP Endpoint Row */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <label style={{ fontSize: 11, fontFamily: C.mono, color: C.outline }}>STREAMABLE HTTP ENDPOINT (/mcp, Bearer auth)</label>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input
                              type="text"
                              readOnly
                              value={mcpStreamableUrl || `${API_BASE.startsWith('http') ? API_BASE.replace(/\/$/, '') : window.location.origin}/mcp`}
                              style={{
                                flex: 1,
                                padding: '10px 14px',
                                borderRadius: 8,
                                border: `1px solid ${C.outlineVar}66`,
                                background: C.white,
                                fontFamily: C.mono,
                                fontSize: 12,
                                color: C.onSurf,
                                outline: 'none'
                              }}
                            />
                            <button
                              onClick={() => {
                                const url = mcpStreamableUrl || `${API_BASE.startsWith('http') ? API_BASE.replace(/\/$/, '') : window.location.origin}/mcp`;
                                navigator.clipboard.writeText(url);
                                alert('Streamable HTTP endpoint URL copied!');
                              }}
                              style={{
                                padding: '0 12px',
                                border: `1px solid ${C.outlineVar}66`,
                                borderRadius: 8,
                                background: C.white,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                fontFamily: C.body,
                                color: C.onSurfVar
                              }}
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        {/* Legacy SSE Fallback URL Input Row */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <label style={{ fontSize: 11, fontFamily: C.mono, color: C.outline }}>LEGACY SSE FALLBACK URL</label>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <input
                              type="text"
                              readOnly
                              value={mcpConnectionUrl}
                              style={{
                                flex: 1,
                                padding: '10px 14px',
                                borderRadius: 8,
                                border: `1px solid ${C.outlineVar}66`,
                                background: C.white,
                                fontFamily: C.mono,
                                fontSize: 12,
                                color: C.onSurf,
                                outline: 'none'
                              }}
                            />
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(mcpConnectionUrl);
                                alert('Legacy SSE connection URL copied to clipboard!');
                              }}
                              style={{
                                padding: '0 12px',
                                border: `1px solid ${C.outlineVar}66`,
                                borderRadius: 8,
                                background: C.white,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                fontFamily: C.body,
                                color: C.onSurfVar
                              }}
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        {/* Revoke Option */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                          <button
                            onClick={handleRevokeMcpToken}
                            disabled={generatingToken}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: C.red,
                              cursor: generatingToken ? 'default' : 'pointer',
                              fontSize: 12,
                              fontWeight: 600,
                              textDecoration: 'underline',
                              padding: 0
                            }}
                          >
                            Revoke MCP API Key
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Documentation Guides (Streamable HTTP /mcp) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <h4 style={{ fontFamily: C.head, fontSize: 16, fontWeight: 600, color: C.navy, margin: 0 }}>
                      Setup Instructions (Streamable HTTP /mcp)
                    </h4>

                    {MCP_HARNESSES.map((harness) => {
                      const cfg = buildAgentHandoffConfig(harness.id, {
                        baseUrl: API_BASE,
                        mcpToken,
                      });
                      return (
                        <div key={harness.id} style={{ border: `1px solid ${C.outlineVar}33`, borderRadius: 10, padding: 16, background: C.white }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                            <strong style={{ fontSize: 13, color: C.onSurf }}>{cfg.name}</strong>
                            <span style={{ fontSize: 11, fontFamily: C.mono, color: C.outline }}>{cfg.configPath}</span>
                          </div>
                          <p style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.5, margin: '0 0 8px 0' }}>
                            {cfg.instructions}
                          </p>
                          <pre style={{
                            background: '#1a1a1a',
                            color: '#e5e7eb',
                            padding: '12px',
                            borderRadius: 8,
                            fontFamily: C.mono,
                            fontSize: 11,
                            overflowX: 'auto',
                            margin: 0
                          }}>
                            {cfg.snippet}
                          </pre>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            ) : (
            <SettingsTierGatePanel
              title="MCP server"
              description="Expose Mantra Forge as an MCP bridge for AI agents. Available on the Team plan."
              onUpgrade={handleUpgrade}
              upgrading={upgradingTier === 'team'}
            />
            )
          )}

          {activeTab === 'admin' && isAdmin && (
            <div className="admin-console fi">
              <div className="admin-console__intro">
                <h3 style={{ fontFamily: C.head, fontWeight: 700, color: C.navy }}>
                  Superadmin Management Console
                </h3>
                <p>
                  System telemetry, prompts, tier feature gates, and user management.
                  <strong style={{ display: 'block', marginTop: 6, fontWeight: 600, fontSize: 12 }}>
                    Tier Limits</strong> controls forge capabilities (generation gates).
                  Settings sidebar sections (Integrations, Monitoring) are gated by subscription tier and superadmin role separately.
                </p>
              </div>

              <nav className="admin-subtab-bar" aria-label="Admin console sections">
                {[
                  { id: 'dashboard', label: 'Console & Prompts', icon: '🖥️' },
                  { id: 'limits', label: 'Tier Limits', icon: '📋' },
                  { id: 'logs', label: `Audit Logs (${genLogs.length})`, icon: '📜' },
                  { id: 'vps', label: 'VPS & Coolify', icon: '☁️' },
                  { id: 'monitor', label: 'Diagnostics', icon: '🩺' },
                  { id: 'users', label: 'Users', icon: '👥' },
                  { id: 'workspaces', label: 'Workspaces', icon: '🏢' },
                  { id: 'wiki', label: 'Learning Wiki', icon: '🧠' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={adminSubTab === tab.id ? 'is-active' : ''}
                    onClick={() => setAdminSubTab(tab.id)}
                  >
                    <span aria-hidden="true">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>

              <div className="admin-console__body">
              {adminSubTab === 'users' ? (
                <AdminUsersView users={adminUsers} loading={loadingAdminUsers} onUpdate={handleUpdateUser} onDelete={handleDeleteUser} />
              ) : adminSubTab === 'workspaces' ? (
                <AdminWorkspacesView workspaces={adminWorkspaces} loading={loadingAdminWorkspaces} onDelete={handleDeleteWorkspace} />
              ) : adminSubTab === 'wiki' ? (
                <AdminWikiView logs={feedbackLogs} />
              ) : adminSubTab === 'dashboard' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, paddingRight: 4 }}>
                  {/* Database stats */}
                  <div className="admin-metrics-card">
                    <div className="product-eyebrow" style={{ marginBottom: 12 }}>System metrics</div>
                    {loadingTelemetry ? (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><Spin size={12} /> Loading telemetry...</div>
                    ) : telemetry ? (
                      <div className="admin-metrics-grid">
                        <div>
                          <div className="metric-label">Users</div>
                          <div className="metric-value">{telemetry.totalUsers ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Workspaces</div>
                          <div className="metric-value">{telemetry.totalWorkspaces ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Context packs</div>
                          <div className="metric-value">{telemetry.totalPacks ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Presets</div>
                          <div className="metric-value">{telemetry.totalPresets ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Active sessions</div>
                          <div className="metric-value">{telemetry.activeConnections ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Errors (24h)</div>
                          <div className="metric-value">{telemetry.recentErrors24h ?? 0}</div>
                        </div>
                        <div>
                          <div className="metric-label">Avg latency</div>
                          <div className="metric-value">{telemetry.averageLatencyMs ?? 0}ms</div>
                        </div>
                        <div>
                          <div className="metric-label">Process RAM</div>
                          <div className="metric-value">{telemetry.memoryRssMB ?? 0} MB</div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: C.red }}>Failed to load system metrics.</div>
                    )}
                  </div>

                  {/* CLI command card */}
                  <div style={{
                    background: '#1e1e1e',
                    color: '#fff',
                    borderRadius: 12,
                    padding: 16,
                    fontFamily: C.mono,
                    fontSize: 12
                  }}>
                    <div style={{ color: C.orange, fontSize: 10, fontWeight: 'bold', marginBottom: 6 }}>DATABASE CLI EMERGENCY SESSION GENERATOR</div>
                    <div style={{ color: '#a9a9a9', fontSize: 11, marginBottom: 8 }}>Run this command in the terminal root to bypass OAuth / TOTP recovery locks:</div>
                    <div style={{ background: '#2d2d2d', padding: 10, borderRadius: 6, overflowX: 'auto', color: '#82C98F' }}>
                      npx tsx scripts/admin-session.ts --email={user.email}
                    </div>
                  </div>

                  {/* System prompts editor */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 4 }}>
                    <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>SYSTEM PROMPTS EDITORS</div>

                    <div>
                      <label style={{ fontSize: 11, fontWeight: 600, color: C.navy, display: 'block', marginBottom: 6 }}>
                        Mantra Architect / Tag Recommender System Prompt
                      </label>
                      <textarea
                        value={prompts.MANTRA_SUGGEST_SYS}
                        onChange={e => setPrompts(prev => ({ ...prev, MANTRA_SUGGEST_SYS: e.target.value }))}
                        style={{
                          width: '100%',
                          height: 80,
                          padding: 10,
                          fontSize: 11,
                          fontFamily: C.mono,
                          borderRadius: 6,
                          border: `1px solid ${C.outlineVar}`,
                          outline: 'none',
                          resize: 'vertical'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 11, fontWeight: 600, color: C.navy, display: 'block', marginBottom: 6 }}>
                        Project Idea Enhancer System Prompt
                      </label>
                      <textarea
                        value={prompts.ENHANCE_SYS}
                        onChange={e => setPrompts(prev => ({ ...prev, ENHANCE_SYS: e.target.value }))}
                        style={{
                          width: '100%',
                          height: 80,
                          padding: 10,
                          fontSize: 11,
                          fontFamily: C.mono,
                          borderRadius: 6,
                          border: `1px solid ${C.outlineVar}`,
                          outline: 'none',
                          resize: 'vertical'
                        }}
                      />
                    </div>

                    <button
                      onClick={handleUpdatePrompts}
                      disabled={savingPrompts}
                      style={{
                        background: C.navy,
                        color: '#fff',
                        border: 'none',
                        borderRadius: 6,
                        padding: '10px 20px',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        alignSelf: 'flex-end',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      {savingPrompts ? <Spin size={12} color="#fff" /> : '💾'} Save Prompts Config
                    </button>

                    {/* Self-Learning Loop Logs Dashboard */}
                    <div style={{ borderBottom: `1px solid ${C.outlineVar}22`, margin: '10px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>SELF-LEARNING RECOGNITION REGISTRY</div>
                      {feedbackLogs.length > 0 && (
                        <button
                          onClick={handleClearLogs}
                          style={{
                            background: 'rgba(234, 67, 53, 0.08)',
                            border: '1px solid rgba(234, 67, 53, 0.15)',
                            borderRadius: 6,
                            color: '#EA4335',
                            padding: '4px 10px',
                            cursor: 'pointer',
                            fontSize: 10,
                            fontWeight: 'bold',
                            fontFamily: C.mono
                          }}
                        >
                          🗑️ Purge Logs
                        </button>
                      )}
                    </div>

                    {loadingLogs ? (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: C.outlineVar }}><Spin size={12} /> Loading loop memory...</div>
                    ) : feedbackLogs.length === 0 ? (
                      <div style={{ fontSize: 12, color: C.outline, padding: 12, background: C.surfLow, borderRadius: 8, textAlign: 'center' }}>
                        No learning logs recorded yet. Telemetry and user feedback will populate this registry.
                      </div>
                    ) : (
                      <div style={{
                        maxHeight: 180,
                        overflowY: 'auto',
                        border: `1px solid ${C.outlineVar}33`,
                        borderRadius: 8,
                        background: C.surfLow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1
                      }}>
                        {feedbackLogs.map(log => (
                          <div key={log.id} style={{
                            background: '#fff',
                            padding: '10px 14px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            borderBottom: `1px solid ${C.outlineVar}11`
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 12, fontWeight: 600, color: C.navy }}>{log.projectName}</span>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                <span style={{
                                  fontSize: 9,
                                  fontFamily: C.mono,
                                  fontWeight: 700,
                                  background: log.success ? 'rgba(52, 168, 83, 0.12)' : 'rgba(234, 67, 53, 0.12)',
                                  color: log.success ? C.green : C.red,
                                  padding: '2px 6px',
                                  borderRadius: 4
                                }}>
                                  {log.success ? 'SUCCESS' : 'FAILURE'}
                                </span>
                                {log.rating && (
                                  <span style={{ fontSize: 11, color: C.orange, fontWeight: 'bold' }}>
                                    ⭐ {log.rating}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div style={{ fontSize: 11, color: C.onSurfVar }}>
                              File key: <code style={{ fontFamily: C.mono, background: C.surfLow, padding: '2px 4px', borderRadius: 4 }}>{log.fileKey}</code>
                            </div>
                            {log.validationErrors && (
                              <div style={{
                                fontSize: 10,
                                fontFamily: C.mono,
                                color: '#EA4335',
                                background: 'rgba(234, 67, 53, 0.04)',
                                padding: 8,
                                borderRadius: 6,
                                border: '1px solid rgba(234, 67, 53, 0.12)',
                                whiteSpace: 'pre-wrap'
                              }}>
                                {log.validationErrors}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : adminSubTab === 'limits' ? (
                <TierFeaturesPanel
                  tierFeatures={tierFeatures}
                  loading={loadingFeatures}
                  saving={savingFeatures}
                  status={tierFeaturesStatus}
                  onChange={(tier, featKey, checked) => {
                    setTierFeaturesStatus(null);
                    setTierFeatures(prev => ({
                      ...prev,
                      [tier]: { ...prev[tier], [featKey]: checked },
                    }));
                  }}
                  onSave={handleSaveTierFeatures}
                />
              ) : adminSubTab === 'logs' ? (
                /* Generation Audit logs view */
                <div style={{ display: 'flex', gap: 24, flex: 1, minHeight: 0 }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
                    {/* Toolbar search & controls */}
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="Search logs by project idea..."
                        value={logsSearch}
                        onChange={e => setLogsSearch(e.target.value)}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: `1px solid ${C.outlineVar}`,
                          outline: 'none',
                          fontSize: 12,
                          fontFamily: C.body
                        }}
                      />
                      <button
                        onClick={handleExportLogs}
                        disabled={genLogs.length === 0}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: `1px solid ${C.outlineVar}`,
                          background: C.white,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        className="hv-lift"
                      >
                        📥 Export JSON
                      </button>
                      <button
                        onClick={handleClearGenLogs}
                        disabled={genLogs.length === 0}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: 'none',
                          background: 'rgba(234, 67, 53, 0.1)',
                          color: C.red,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        className="hv-lift"
                      >
                        🗑️ Purge Logs
                      </button>
                    </div>

                    {/* Logs list */}
                    {loadingGenLogs ? (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: C.outlineVar, padding: 20, justifyContent: 'center' }}>
                        <Spin size={14} /> Loading audit logs...
                      </div>
                    ) : genLogs.length === 0 ? (
                      <div style={{ fontSize: 13, color: C.outline, padding: 32, background: C.surfLow, borderRadius: 12, textAlign: 'center', flex: 1 }}>
                        No generation audit records found.
                      </div>
                    ) : (
                      <div style={{
                        flex: 1,
                        overflowY: 'auto',
                        border: `1px solid ${C.outlineVar}33`,
                        borderRadius: 12,
                        background: C.surfLow,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1
                      }}>
                        {genLogs.map(log => (
                          <div
                            key={log.id}
                            onClick={() => setSelectedLog(log)}
                            style={{
                              background: selectedLog?.id === log.id ? `${C.orange}0a` : '#fff',
                              padding: '12px 16px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 6,
                              borderBottom: `1px solid ${C.outlineVar}11`,
                              cursor: 'pointer',
                              borderLeft: `3px solid ${selectedLog?.id === log.id ? C.orange : 'transparent'}`,
                              transition: 'all 0.15s'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: 11, fontFamily: C.mono, color: C.outline }}>
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                <span style={{
                                  fontSize: 8.5,
                                  fontFamily: C.mono,
                                  fontWeight: 700,
                                  background: log.status === 'success' ? 'rgba(52, 168, 83, 0.1)' : 'rgba(234, 67, 53, 0.1)',
                                  color: log.status === 'success' ? C.green : C.red,
                                  padding: '2px 6px',
                                  borderRadius: 4
                                }}>
                                  {log.status.toUpperCase()}
                                </span>
                                <span style={{ fontSize: 9, fontFamily: C.mono, background: C.surfLow, padding: '2px 4px', borderRadius: 4 }}>
                                  {log.mode.toUpperCase()}
                                </span>
                              </div>
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: C.navy, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {log.idea}
                            </div>
                            <div style={{ fontSize: 9.5, color: C.onSurfVar, fontFamily: C.mono, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              Tags: {log.tags}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Detail Panel & AI summary report */}
                  <div style={{
                    width: 320,
                    borderLeft: `1px solid ${C.outlineVar}33`,
                    paddingLeft: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                    minHeight: 0
                  }}>
                    {/* executive trends summarizer card */}
                    <div style={{
                      background: C.surfLow,
                      border: `1px solid ${C.orange}22`,
                      borderRadius: 12,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: C.orange, display: 'flex', alignItems: 'center', gap: 6 }}>
                        ✨ AI Trend Summary Report
                      </div>
                      <p style={{ fontSize: 10.5, color: C.onSurfVar, lineHeight: 1.5 }}>
                        Generate a comprehensive markdown summary based on user generation logs.
                      </p>
                      <button
                        onClick={handleGenerateLogsSummary}
                        disabled={generatingSummary || genLogs.length === 0}
                        style={{
                          background: C.orange,
                          color: '#fff',
                          border: 'none',
                          borderRadius: 6,
                          padding: '8px 12px',
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        className="hv-lift"
                      >
                        {generatingSummary ? <Spin size={10} color="#fff" /> : '📊 Generate Report'}
                      </button>
                    </div>

                    {/* Report display or Log details */}
                    {logsSummary ? (
                      <div style={{
                        flex: 1,
                        border: `1px solid ${C.outlineVar}33`,
                        borderRadius: 12,
                        background: '#fff',
                        padding: 16,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${C.outlineVar}22`, paddingBottom: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 'bold', color: C.navy }}>Executive Report</span>
                          <button onClick={() => setLogsSummary(null)} style={{ background: 'none', border: 'none', color: C.outline, fontSize: 10, cursor: 'pointer' }}>Close</button>
                        </div>
                        <div style={{ fontSize: 11, color: C.onSurf, whiteSpace: 'pre-wrap', fontFamily: C.body, lineHeight: 1.5, textAlign: 'left' }}>
                          {logsSummary}
                        </div>
                      </div>
                    ) : selectedLog ? (
                      <div style={{
                        flex: 1,
                        border: `1px solid ${C.outlineVar}33`,
                        borderRadius: 12,
                        background: '#fff',
                        padding: 16,
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        textAlign: 'left'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${C.outlineVar}22`, paddingBottom: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 'bold', color: C.navy }}>Log Details</span>
                          <button onClick={() => setSelectedLog(null)} style={{ background: 'none', border: 'none', color: C.outline, fontSize: 10, cursor: 'pointer' }}>Close</button>
                        </div>
                        <div>
                          <label style={{ fontFamily: C.mono, fontSize: 8, color: C.outline }}>IDEA/INPUT</label>
                          <div style={{ fontSize: 11, color: C.onSurf, marginTop: 2, background: C.surfLow, padding: 8, borderRadius: 6, maxHeight: 100, overflowY: 'auto' }}>
                            {selectedLog.idea}
                          </div>
                        </div>
                        <div>
                          <label style={{ fontFamily: C.mono, fontSize: 8, color: C.outline }}>ACTIVE TAGS</label>
                          <div style={{ fontSize: 10, color: C.onSurf, marginTop: 2, background: C.surfLow, padding: 8, borderRadius: 6, fontFamily: C.mono }}>
                            {selectedLog.tags}
                          </div>
                        </div>
                        <div>
                          <label style={{ fontFamily: C.mono, fontSize: 8, color: C.outline }}>METRICS</label>
                          <div style={{ fontSize: 10, color: C.onSurf, marginTop: 2, display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <div>Latency: <span style={{ fontFamily: C.mono }}>{selectedLog.latencyMs} ms</span></div>
                            <div>Status: <span style={{ fontFamily: C.mono, color: selectedLog.status === 'success' ? C.green : C.red }}>{selectedLog.status.toUpperCase()}</span></div>
                          </div>
                        </div>
                        {selectedLog.errorMessage && (
                          <div>
                            <label style={{ fontFamily: C.mono, fontSize: 8, color: C.red }}>ERROR TRACE</label>
                            <div style={{ fontSize: 10, color: C.red, marginTop: 2, background: 'rgba(234, 67, 53, 0.05)', padding: 8, borderRadius: 6, fontFamily: C.mono, border: `1px solid ${C.red}1a`, overflowX: 'auto' }}>
                              {selectedLog.errorMessage}
                            </div>
                          </div>
                        )}
                        {selectedLog.rawResponse && (
                          <div>
                            <label style={{ fontFamily: C.mono, fontSize: 8, color: C.outline }}>RAW AI RESPONSE</label>
                            <div style={{ fontSize: 10, color: C.onSurfVar, marginTop: 2, background: C.surfLow, padding: 8, borderRadius: 6, fontFamily: C.mono, maxHeight: 150, overflowY: 'auto', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                              {selectedLog.rawResponse}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{
                        flex: 1,
                        border: `1px dashed ${C.outlineVar}`,
                        borderRadius: 12,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: C.outline,
                        fontSize: 11,
                        padding: 20,
                        textAlign: 'center'
                      }}>
                        Select a log row on the left to inspect raw AI responses, prompts, and performance latency.
                      </div>
                    )}
                  </div>
                </div>
              ) : adminSubTab === 'vps' ? (
                /* VPS & Coolify Config Tab */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
                  {/* Secure notice banner */}
                  <div style={{
                    background: 'rgba(123, 97, 255, 0.06)',
                    border: `1px solid ${C.navy}33`,
                    borderRadius: 12,
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12
                  }}>
                    <span style={{ fontSize: 20 }}>🔒</span>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 'bold', color: C.navy }}>Private Superadmin VPS Console</div>
                      <div style={{ fontSize: 11, color: C.onSurfVar, marginTop: 2 }}>
                        These credentials are used exclusively by the background deployment service and the remote Nous Research Hermes agent. Credential details are stored locally on this machine and never exposed to standard users.
                      </div>
                    </div>
                  </div>

                  {/* Config Cards Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                    {/* VPS Card */}
                    <div style={{
                      background: C.surfLow,
                      borderRadius: 12,
                      padding: 18,
                      border: `1px solid ${C.outlineVar}33`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>HERMES VPS HOST</div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 11,
                          color: C.onSurfVar
                        }}>
                          {vpsTesting ? (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Spin size={10} /> Checking...</span>
                          ) : vpsTestStatus === 'success' ? (
                            <span style={{ color: C.green }}>🟢 Connected</span>
                          ) : vpsTestStatus === 'error' ? (
                            <span style={{ color: C.red }}>🔴 Error Connecting</span>
                          ) : vpsTestStatus === 'error-missing' ? (
                            <span style={{ color: C.outline }}>⚪ Missing Fields</span>
                          ) : (
                            <span style={{ color: C.outline }}>⚪ Not Tested</span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: '600', color: C.navy, marginBottom: 4 }}>Host Address</label>
                        <input
                          type="text"
                          placeholder="e.g. 192.168.1.100 or vps.domain.com"
                          value={vpsHost}
                          onChange={e => setVpsHost(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1px solid ${C.outlineVar}`,
                            outline: 'none',
                            fontSize: 12,
                            fontFamily: C.body,
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: '600', color: C.navy, marginBottom: 4 }}>SSH / API Port</label>
                        <input
                          type="text"
                          placeholder="e.g. 8002"
                          value={vpsPort}
                          onChange={e => setVpsPort(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1px solid ${C.outlineVar}`,
                            outline: 'none',
                            fontSize: 12,
                            fontFamily: C.body,
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: '600', color: C.navy, marginBottom: 4 }}>SSH / API Token</label>
                        <input
                          type="password"
                          placeholder="••••••••••••••••"
                          value={vpsToken}
                          onChange={e => setVpsToken(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1px solid ${C.outlineVar}`,
                            outline: 'none',
                            fontSize: 12,
                            fontFamily: C.mono,
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <button
                        onClick={handleVerifyVPS}
                        disabled={vpsTesting}
                        style={{
                          marginTop: 'auto',
                          padding: '8px 16px',
                          background: C.navy,
                          color: C.white,
                          border: 'none',
                          borderRadius: 8,
                          fontSize: 11,
                          fontWeight: '600',
                          cursor: vpsTesting ? 'not-allowed' : 'pointer',
                          transition: 'background 0.2s',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = C.orange}
                        onMouseLeave={e => e.currentTarget.style.background = C.navy}
                      >
                        {vpsTesting ? <Spin size={10} color={C.white} /> : null}
                        Verify VPS Connectivity
                      </button>
                    </div>

                    {/* Coolify Card */}
                    <div style={{
                      background: C.surfLow,
                      borderRadius: 12,
                      padding: 18,
                      border: `1px solid ${C.outlineVar}33`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>COOLIFY API INTEGRATION</div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 11,
                          color: C.onSurfVar
                        }}>
                          {coolifyTesting ? (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Spin size={10} /> Checking...</span>
                          ) : coolifyTestStatus === 'success' ? (
                            <span style={{ color: C.green }}>🟢 Connected</span>
                          ) : coolifyTestStatus === 'error' ? (
                            <span style={{ color: C.red }}>🔴 Auth Failed</span>
                          ) : coolifyTestStatus === 'error-missing' ? (
                            <span style={{ color: C.outline }}>⚪ Missing Fields</span>
                          ) : (
                            <span style={{ color: C.outline }}>⚪ Not Tested</span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: '600', color: C.navy, marginBottom: 4 }}>Coolify Instance URL</label>
                        <input
                          type="text"
                          placeholder="e.g. https://coolify.my-vps.com"
                          value={coolifyUrl}
                          onChange={e => setCoolifyUrl(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1px solid ${C.outlineVar}`,
                            outline: 'none',
                            fontSize: 12,
                            fontFamily: C.body,
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: '600', color: C.navy, marginBottom: 4 }}>API Token</label>
                        <input
                          type="password"
                          placeholder="••••••••••••••••"
                          value={coolifyToken}
                          onChange={e => setCoolifyToken(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 8,
                            border: `1px solid ${C.outlineVar}`,
                            outline: 'none',
                            fontSize: 12,
                            fontFamily: C.mono,
                            boxSizing: 'border-box'
                          }}
                        />
                      </div>

                      <button
                        onClick={handleVerifyCoolify}
                        disabled={coolifyTesting}
                        style={{
                          marginTop: 'auto',
                          padding: '8px 16px',
                          background: C.navy,
                          color: C.white,
                          border: 'none',
                          borderRadius: 8,
                          fontSize: 11,
                          fontWeight: '600',
                          cursor: coolifyTesting ? 'not-allowed' : 'pointer',
                          transition: 'background 0.2s',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = C.orange}
                        onMouseLeave={e => e.currentTarget.style.background = C.navy}
                      >
                        {coolifyTesting ? <Spin size={10} color={C.white} /> : null}
                        Verify API Connection
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                    <button
                      onClick={handleSaveVpsConfig}
                      disabled={savingVpsConfig}
                      style={{
                        padding: '10px 20px',
                        background: C.orange,
                        color: C.white,
                        border: 'none',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: '600',
                        cursor: savingVpsConfig ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                      className="hv-lift"
                    >
                      {savingVpsConfig ? <Spin size={12} color="#fff" /> : '💾'} Save VPS & Coolify Config
                    </button>
                  </div>
                </div>
              ) : adminSubTab === 'monitor' ? (
                <div style={{ display: 'flex', gap: 24, flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
                  <style>{`
                    @keyframes pulse-green {
                      0% { box-shadow: 0 0 0 0 rgba(52, 168, 83, 0.7); }
                      70% { box-shadow: 0 0 0 6px rgba(52, 168, 83, 0); }
                      100% { box-shadow: 0 0 0 0 rgba(52, 168, 83, 0); }
                    }
                    @keyframes pulse-orange {
                      0% { box-shadow: 0 0 0 0 rgba(251, 188, 5, 0.7); }
                      70% { box-shadow: 0 0 0 6px rgba(251, 188, 5, 0); }
                      100% { box-shadow: 0 0 0 0 rgba(251, 188, 5, 0); }
                    }
                    @keyframes pulse-purple {
                      0% { box-shadow: 0 0 0 0 rgba(123, 97, 255, 0.7); }
                      70% { box-shadow: 0 0 0 6px rgba(123, 97, 255, 0); }
                      100% { box-shadow: 0 0 0 0 rgba(123, 97, 255, 0); }
                    }
                    .pulse-green {
                      animation: pulse-green 1.8s infinite;
                    }
                    .pulse-orange {
                      animation: pulse-orange 1.8s infinite;
                    }
                    .pulse-purple {
                      animation: pulse-purple 1.8s infinite;
                    }
                  `}</style>

                  {/* Left Column: Diagnostics & Hosting */}
                  <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
                    {/* Hosting Status Cards */}
                    <div style={{
                      background: C.surfLow,
                      border: `1px solid ${C.outlineVar}33`,
                      borderRadius: 12,
                      padding: 16
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>LIVE RUNTIME & HOSTING DETECTION</div>
                        <button
                          type="button"
                          onClick={fetchRuntimeInfo}
                          disabled={loadingRuntime}
                          style={{
                            background: '#fff',
                            border: `1px solid ${C.outlineVar}44`,
                            borderRadius: 6,
                            padding: '4px 8px',
                            fontSize: 9.5,
                            fontWeight: 600,
                            cursor: 'pointer',
                            color: C.navy,
                          }}
                        >
                          {loadingRuntime ? 'Detecting...' : 'Refresh'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {[
                          {
                            id: 'runtime',
                            name: runtimeInfo?.detectedPlatform || 'Detecting server runtime...',
                            detected: Boolean(runtimeInfo?.detectedPlatform),
                            details: runtimeInfo
                              ? `${runtimeInfo.host?.hostname} • ${runtimeInfo.host?.platform}/${runtimeInfo.host?.arch} • ${runtimeInfo.runtime?.nodeVersion}`
                              : 'Querying /api/system/runtime...',
                            pulseClass: 'pulse-green',
                            color: '#34A853',
                            icon: runtimeInfo?.inDocker ? '🐳' : '🖥️'
                          },
                          {
                            id: 'tls',
                            name: 'Reverse Proxy & HTTPS TLS',
                            detected: Boolean(runtimeInfo?.request?.tlsActive),
                            details: runtimeInfo
                              ? `Host: ${runtimeInfo.request?.host} | Proto: ${runtimeInfo.request?.protocol} | Proxy: ${runtimeInfo.request?.proxyDetected ? 'Detected' : 'Direct'}`
                              : 'Inspecting forwarded headers...',
                            pulseClass: 'pulse-orange',
                            color: '#4285F4',
                            icon: '🔒'
                          },
                          {
                            id: 'resources',
                            name: 'Host Resources & Uptime',
                            detected: Boolean(runtimeInfo?.host),
                            details: runtimeInfo
                              ? `${runtimeInfo.host?.cpuCores} vCPU | RAM ${runtimeInfo.memory?.usedMB}/${runtimeInfo.memory?.totalMB} MB | RSS ${runtimeInfo.memory?.processRssMB} MB | Uptime ${runtimeInfo.runtime?.uptimeSec}s`
                              : 'Inspecting OS metrics...',
                            pulseClass: 'pulse-purple',
                            color: C.navy,
                            icon: '📊'
                          },
                          {
                            id: 'sqlite',
                            name: 'Database Engine & Journal Mode',
                            detected: Boolean(runtimeInfo?.database?.connected),
                            details: runtimeInfo?.database
                              ? `${runtimeInfo.database.kind} (${runtimeInfo.database.fileName || 'remote'}) | mode=${runtimeInfo.database.journalMode} | ${runtimeInfo.database.sizeKB ?? '?'} KB (${runtimeInfo.database.latencyMs ?? 0}ms)`
                              : 'Checking database health...',
                            pulseClass: 'pulse-green',
                            color: '#008080',
                            icon: '🗄️'
                          }
                        ].map(platform => {
                          const isActive = platform.detected;
                          return (
                            <div
                              key={platform.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                padding: '10px 14px',
                                borderRadius: 8,
                                background: isActive ? '#fff' : 'rgba(0, 0, 0, 0.02)',
                                border: isActive ? `1px solid ${platform.color}44` : `1px dashed ${C.outlineVar}22`,
                                opacity: isActive ? 1 : 0.7
                              }}
                            >
                              <div style={{
                                fontSize: 16,
                                width: 28,
                                height: 28,
                                borderRadius: 6,
                                background: isActive ? `${platform.color}11` : 'rgba(0, 0, 0, 0.04)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: isActive ? platform.color : C.outline
                              }}>
                                {platform.icon}
                              </div>
                              <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                                <div style={{ fontSize: 12, fontWeight: isActive ? 700 : 500, color: C.navy }}>{platform.name}</div>
                                <div style={{ fontSize: 10, color: C.outline, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', marginTop: 2 }}>{platform.details}</div>
                              </div>
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                fontSize: 9,
                                fontWeight: 700,
                                fontFamily: C.mono,
                                color: isActive ? platform.color : C.outline,
                                background: isActive ? `${platform.color}15` : 'rgba(0, 0, 0, 0.04)',
                                padding: '2px 8px',
                                borderRadius: 4
                              }}>
                                {isActive ? 'VERIFIED' : 'INACTIVE'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Troubleshooting Diagnostic Checklist */}
                    <div style={{
                      background: C.surfLow,
                      border: `1px solid ${C.outlineVar}33`,
                      borderRadius: 12,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>🩺 SELF-DIAGNOSTIC TEST RUNNER</div>
                        <button
                          onClick={runDiagnostics}
                          disabled={diagRunning}
                          style={{
                            background: C.navy,
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            padding: '6px 12px',
                            fontSize: 10,
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6
                          }}
                        >
                          {diagRunning ? <Spin size={10} color="#fff" /> : '⚡'} {diagRunning ? 'Running...' : 'Run Suite'}
                        </button>
                      </div>

                      {/* Progress bar */}
                      {diagProgress > 0 && (
                        <div style={{ width: '100%', height: 4, background: `${C.outlineVar}22`, borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ width: `${diagProgress}%`, height: '100%', background: C.orange, transition: 'width 0.3s' }} />
                        </div>
                      )}

                      {/* Diagnostic list */}
                      {diagResults.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {diagResults.map(r => (
                            <div
                              key={r.id}
                              style={{
                                background: '#fff',
                                border: `1px solid ${C.outlineVar}22`,
                                borderRadius: 8,
                                padding: 10,
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 10
                              }}
                            >
                              <div style={{ fontSize: 14 }}>
                                {r.status === 'pass' ? '🟢' : r.status === 'fail' ? '🔴' : r.status === 'warn' ? '🟡' : '⏳'}
                              </div>
                              <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>{r.name}</div>
                                <div style={{ fontSize: 9.5, color: r.status === 'fail' ? C.red : r.status === 'warn' ? C.orange : C.onSurfVar, marginTop: 2, fontFamily: C.mono, wordBreak: 'break-all' }}>
                                  {r.msg}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: C.outline, padding: '20px 0', textAlign: 'center' }}>
                          No diagnostic checks executed yet. Click "Run Suite" to troubleshoot local server, DB status, and MCP connections.
                        </div>
                      )}

                      {/* Diagnostic Report Copy Button */}
                      {diagResults.length > 0 && (
                        <button
                          onClick={handleCopyDiagReport}
                          style={{
                            background: copiedDiag ? C.green : 'rgba(255, 68, 0, 0.08)',
                            border: `1px solid ${copiedDiag ? C.green : C.orange}33`,
                            borderRadius: 8,
                            color: copiedDiag ? '#fff' : C.orange,
                            padding: '10px',
                            cursor: 'pointer',
                            fontSize: 11,
                            fontWeight: 'bold',
                            fontFamily: C.body,
                            width: '100%',
                            transition: 'all 0.2s',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            marginTop: 4
                          }}
                        >
                          {copiedDiag ? '✓ Copied!' : '📋 Copy Diagnostic Error Report for AI Assistance'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Workflow Stepper & Deploy Monitor */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>

                    {/* Workflow Stepper */}
                    <div style={{
                      background: C.surfLow,
                      border: `1px solid ${C.outlineVar}33`,
                      borderRadius: 12,
                      padding: 16
                    }}>
                      <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, marginBottom: 16, letterSpacing: '0.05em', textAlign: 'left' }}>MANTRA FORGE PIPELINE WORKFLOW</div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, position: 'relative', paddingLeft: 4 }}>
                        {[
                          { step: 1, title: 'Concept Extractor & Recommendation', desc: 'Analyzes project prompt idea and maps tags recommendations.' },
                          { step: 2, title: 'Bootstrap Grounding Document (AGENTS.md)', desc: 'Prepares quick start instructions & development roadmap.' },
                          { step: 3, title: 'Entity Relation Schema (database-schema.md)', desc: 'Generates physical schema tables matching database selection.' },
                          { step: 4, title: 'Typed Request/Response API Conventions', desc: 'Prepares schemas validation via zod-schemas.' },
                          { step: 5, title: 'Visual Styling & Theme Tokens (design.md)', desc: 'Establishes visual styling rules matching Google Labs spec.' },
                          { step: 6, title: 'Cooperative Orchestrator (.agent/harness.ts)', desc: 'Hooks state context routing, input guards, and Langfuse tracing.' },
                          { step: 7, title: 'Linter & Code Health CI validation', desc: 'Runs Biome ci formats check and compile checks.' }
                        ].map((item, idx, arr) => (
                          <div key={item.step} style={{ display: 'flex', gap: 12, position: 'relative', zIndex: 2 }}>
                            {idx < arr.length - 1 && (
                              <div style={{
                                position: 'absolute',
                                left: 11,
                                top: 22,
                                bottom: -20,
                                width: 2,
                                background: `linear-gradient(to bottom, ${C.navy}88, ${C.outlineVar}44)`
                              }} />
                            )}
                            <div style={{
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              background: C.orange,
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 10,
                              fontWeight: 'bold',
                              flexShrink: 0
                            }}>
                              {item.step}
                            </div>
                            <div style={{ textAlign: 'left' }}>
                              <div style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>{item.title}</div>
                              <div style={{ fontSize: 9.5, color: C.onSurfVar, marginTop: 2, lineHeight: 1.4 }}>{item.desc}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Deployment Monitor / Sim */}
                    <div style={{
                      background: C.surfLow,
                      border: `1px solid ${C.outlineVar}33`,
                      borderRadius: 12,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      flex: 1,
                      minHeight: 0
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>SERVER BOOT & DEPLOYMENT LOGS</div>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                          <button
                            type="button"
                            onClick={() => { fetchDeployments(); fetchRuntimeInfo(); }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: C.navy,
                              cursor: 'pointer',
                              fontSize: 9,
                              fontWeight: 'bold',
                              fontFamily: C.mono
                            }}
                          >
                            REFRESH
                          </button>
                          {deployments.length > 0 && (
                            <button
                              onClick={handleClearDeployments}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: C.red,
                                cursor: 'pointer',
                                fontSize: 9,
                                fontWeight: 'bold',
                                fontFamily: C.mono
                              }}
                            >
                              CLEAR HISTORY
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Deploy list */}
                      <div style={{
                        flex: 1,
                        overflowY: 'auto',
                        border: `1px solid ${C.outlineVar}22`,
                        borderRadius: 8,
                        background: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1
                      }}>
                        {loadingDeployments ? (
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 11, color: C.outline, padding: 12, justifyContent: 'center' }}>
                            <Spin size={10} /> Syncing deployments...
                          </div>
                        ) : deployments.length === 0 ? (
                          <div style={{ fontSize: 10, color: C.outline, padding: 16, textAlign: 'center' }}>
                            No deployment notifications received yet. When you push, webhooks notify here.
                          </div>
                        ) : (
                          deployments.map(d => (
                            <div
                              key={d.id}
                              style={{
                                padding: 8,
                                borderBottom: `1px solid ${C.outlineVar}11`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 4
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: 10, fontWeight: 700, color: C.navy }}>{d.projectName}</span>
                                <span style={{
                                  fontSize: 8,
                                  fontFamily: C.mono,
                                  fontWeight: 700,
                                  background: 'rgba(52, 168, 83, 0.12)',
                                  color: C.green,
                                  padding: '1px 4px',
                                  borderRadius: 3
                                }}>
                                  {d.status.toUpperCase()}
                                </span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, color: C.outline }}>
                                <span>Platform: {d.platform}</span>
                                <span style={{ fontFamily: C.mono }}>{d.version}</span>
                              </div>
                              <div style={{ fontSize: 8.5, color: C.onSurfVar, fontFamily: C.mono, background: C.surfLow, padding: 4, borderRadius: 3, whiteSpace: 'pre-wrap', textAlign: 'left', maxHeight: 60, overflowY: 'auto' }}>
                                {d.logs}
                              </div>
                              <div style={{ fontSize: 7.5, color: C.outline, textAlign: 'right', fontStyle: 'italic' }}>
                                {new Date(d.createdAt).toLocaleString()}
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                    </div>

                  </div>
                </div>
              ) : null}
              </div>
            </div>
          )}

          {activeTab === 'dev-flags' && isAdmin && (
            <DevFlagsPanel
              devFlags={devFlags}
              devFlagsTier={devFlagsTier}
              setDevFlagsTier={setDevFlagsTier}
              onFlagChange={handleFlagChange}
              onSave={handleSaveFlags}
              onReset={handleResetFlags}
              saving={devFlagsSaving}
              status={devFlagsStatus}
            />
          )}

          {activeTab === 'bot-diagnostics' && isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, minHeight: 0 }} className="fi">
              <div>
                <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>
                  🤖 Bot Automation & Red Teaming Console
                </h3>
                <p style={{ fontSize: 12, color: C.onSurfVar }}>
                  Run automatic static analysis checks and headless browser crawler testing with async AI orchestration.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 20, flex: 1, minHeight: 0 }}>
                {/* Left Column: Create Run */}
                <div style={{
                  flex: '0 0 320px',
                  background: C.surfLow,
                  border: `1px solid ${C.outlineVar}33`,
                  borderRadius: 12,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  overflowY: 'auto'
                }}>
                  <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>🚀 NEW RUN CONFIGURATION</div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>Diagnostic Type</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {['static', 'bot', 'all'].map(t => (
                        <button
                          key={t}
                          onClick={() => setNewJobType(t)}
                          style={{
                            flex: 1,
                            padding: '6px 0',
                            borderRadius: 6,
                            border: `1px solid ${newJobType === t ? C.orange : C.outlineVar}`,
                            background: newJobType === t ? C.orange : C.white,
                            color: newJobType === t ? '#fff' : C.onSurfVar,
                            fontSize: 10,
                            fontWeight: 700,
                            cursor: 'pointer',
                            textTransform: 'capitalize'
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(newJobType === 'bot' || newJobType === 'all') && (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>Target URL (Bot Crawler)</label>
                        <input
                          type="text"
                          value={newJobTargetUrl}
                          onChange={e => setNewJobTargetUrl(e.target.value)}
                          placeholder="http://localhost:5173"
                          style={{
                            padding: '8px 10px',
                            borderRadius: 6,
                            border: `1px solid ${C.outlineVar}`,
                            fontSize: 12,
                            fontFamily: C.mono
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <label style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>Bot Duration: {newJobDuration}ms</label>
                        <input
                          type="range"
                          min="4000"
                          max="20000"
                          step="1000"
                          value={newJobDuration}
                          onChange={e => setNewJobDuration(parseInt(e.target.value))}
                          style={{ accentColor: C.orange }}
                        />
                      </div>
                    </>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>AI Audit Model</label>
                    <select
                      value={newJobModel}
                      onChange={e => setNewJobModel(e.target.value)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: `1px solid ${C.outlineVar}`,
                        fontSize: 12
                      }}
                    >
                      <option value="byok">Use Active BYOK Model ({s.customModel || s.model || 'none'})</option>
                      {s.providerFetchedModels?.[s.providerId] && s.providerFetchedModels[s.providerId].length > 0 ? (
                        s.providerFetchedModels[s.providerId]
                          .filter(model => {
                            const modelId = typeof model === 'string' ? model : model.id;
                            return /gpt|claude|gemini|deepseek|llama|mistral|mixtral|qwen|phi|command-r/i.test(modelId) && 
                                   !/embedding|whisper|tts|moderation|dall-e/i.test(modelId);
                          })
                          .sort((a, b) => {
                            const aId = typeof a === 'string' ? a : a.id;
                            const bId = typeof b === 'string' ? b : b.id;
                            return getModelCostScore(aId) - getModelCostScore(bId);
                          })
                          .map(model => {
                            const modelId = typeof model === 'string' ? model : model.id;
                            const modelName = typeof model === 'string' ? model : (model.name || model.id);
                            const pricing = getModelPricing(modelId);
                            const priceLabel = pricing.input !== 1.0 
                              ? ` (est. $${pricing.input}/1M in, $${pricing.output}/1M out)` 
                              : '';
                            return (
                              <option key={modelId} value={`byok:${modelId}`}>
                                BYOK: {modelName}{priceLabel}
                              </option>
                            );
                          })
                      ) : (
                        <>
                          <option value="gemini-2.0-flash">Gemini 2.0 Flash (est. $0.075/1M in, $0.30/1M out)</option>
                          <option value="gemini-1.5-pro">Gemini 1.5 Pro (est. $1.25/1M in, $5.00/1M out)</option>
                          <option value="gpt-4o-mini">GPT-4o Mini (est. $0.15/1M in, $0.60/1M out)</option>
                          <option value="gpt-4o">GPT-4o (est. $2.50/1M in, $10.00/1M out)</option>
                          <option value="claude-3-5-sonnet-4-20250514">Claude Sonnet 4 (est. $3.00/1M in, $15.00/1M out)</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>Audit Temperature: {newJobTemp}</label>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.1"
                      value={newJobTemp}
                      onChange={e => setNewJobTemp(parseFloat(e.target.value))}
                      style={{ accentColor: C.orange }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>AI Prompt / Instructions</label>
                    <textarea
                      value={newJobPrompt}
                      onChange={e => setNewJobPrompt(e.target.value)}
                      rows={3}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 6,
                        border: `1px solid ${C.outlineVar}`,
                        fontSize: 11,
                        resize: 'none'
                      }}
                    />
                  </div>

                  <button
                    onClick={handleRunDiagnosticsJob}
                    disabled={jobQueueLoading}
                    style={{
                      background: C.orange,
                      color: '#fff',
                      border: 'none',
                      borderRadius: 8,
                      padding: '10px',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      marginTop: 10
                    }}
                  >
                    {jobQueueLoading ? <Spin size={12} color="#fff" /> : '🚀'}
                    {jobQueueLoading ? 'Queueing...' : 'Start Diagnostics Run'}
                  </button>
                </div>

                {/* Right Column: Jobs History & Details */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                  <div style={{
                    flex: '0 0 180px',
                    background: C.white,
                    border: `1px solid ${C.outlineVar}22`,
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    minHeight: 0
                  }}>
                    <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>📋 JOB RUNS HISTORY</div>
                    <div style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {diagJobs.length > 0 ? (
                        diagJobs.map(job => (
                          <div
                            key={job.id}
                            onClick={() => setSelectedJob(job)}
                            style={{
                              padding: '8px 12px',
                              borderRadius: 8,
                              border: `1px solid ${selectedJob?.id === job.id ? C.orange : `${C.outlineVar}33`}`,
                              background: selectedJob?.id === job.id ? `${C.orange}08` : C.surfLow,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between'
                            }}
                          >
                            <div style={{ textAlign: 'left' }}>
                              <div style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>{job.id} ({job.type})</div>
                              <div style={{ fontSize: 9, color: C.outline }}>{new Date(job.createdAt).toLocaleTimeString()}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{
                                fontSize: 9,
                                fontWeight: 'bold',
                                color: job.status === 'completed' ? C.green : job.status === 'failed' ? C.red : C.amber,
                                textTransform: 'uppercase'
                              }}>
                                {job.status}
                              </div>
                              <div style={{ fontSize: 10 }}>{job.progress}%</div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div style={{ fontSize: 11, color: C.outline, padding: '20px 0', textAlign: 'center' }}>
                          No diagnostic jobs run yet.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Selected Job Details Panel */}
                  <div style={{
                    flex: 1,
                    background: C.white,
                    border: `1px solid ${C.outlineVar}22`,
                    borderRadius: 12,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    minHeight: 0,
                    overflowY: 'auto'
                  }}>
                    {selectedJob ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${C.outlineVar}22`, paddingBottom: 8 }}>
                          <div>
                            <span style={{ fontSize: 14, fontWeight: 'bold', color: C.navy }}>{selectedJob.id}</span>
                            <span style={{ fontSize: 11, color: C.outline, marginLeft: 8 }}>{new Date(selectedJob.createdAt).toLocaleString()}</span>
                          </div>
                          <span style={{
                            fontSize: 10,
                            padding: '3px 8px',
                            borderRadius: 4,
                            background: selectedJob.status === 'completed' ? `${C.green}22` : selectedJob.status === 'failed' ? `${C.red}22` : `${C.amber}22`,
                            color: selectedJob.status === 'completed' ? C.green : selectedJob.status === 'failed' ? C.red : C.amber,
                            fontWeight: 'bold',
                            textTransform: 'uppercase'
                          }}>
                            {selectedJob.status}
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderBottom: `1px solid ${C.outlineVar}11`, paddingBottom: 8 }}>
                          <button
                            onClick={() => handleCopyJobReport(selectedJob)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: 4,
                              border: `1px solid ${C.outlineVar}`,
                              background: '#fff',
                              color: C.onSurfVar,
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            📋 Copy Report (MD)
                          </button>
                          <button
                            onClick={() => handleExportJobReport(selectedJob, 'md')}
                            style={{
                              padding: '4px 8px',
                              borderRadius: 4,
                              border: `1px solid ${C.outlineVar}`,
                              background: '#fff',
                              color: C.onSurfVar,
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            📥 Export MD
                          </button>
                          <button
                            onClick={() => handleExportJobReport(selectedJob, 'json')}
                            style={{
                              padding: '4px 8px',
                              borderRadius: 4,
                              border: `1px solid ${C.outlineVar}`,
                              background: '#fff',
                              color: C.onSurfVar,
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            📥 Export JSON
                          </button>
                        </div>

                        {/* Logs Console */}
                        <div>
                          <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, marginBottom: 4 }}>TERMINAL LOGS CONSOLE</div>
                          <div style={{
                            background: C.navy,
                            color: '#00FF00',
                            borderRadius: 8,
                            padding: 10,
                            fontFamily: C.mono,
                            fontSize: 9.5,
                            maxHeight: 120,
                            overflowY: 'auto',
                            whiteSpace: 'pre-wrap',
                            textAlign: 'left'
                          }}>
                            {selectedJob.logs.join('\n')}
                          </div>
                        </div>

                        {/* Static Report Results */}
                        {selectedJob.results.staticReport && (
                          <div>
                            <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, marginBottom: 4 }}>🔍 STATIC ANALYSIS FINDINGS ({selectedJob.results.staticReport.findings.length})</div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                              {selectedJob.results.staticReport.findings.length > 0 ? (
                                selectedJob.results.staticReport.findings.map((finding, idx) => (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: '8px 10px',
                                      borderRadius: 6,
                                      background: finding.severity === 'error' ? 'rgba(234, 67, 53, 0.08)' : 'rgba(251, 188, 5, 0.08)',
                                      borderLeft: `4px solid ${finding.severity === 'error' ? C.red : C.amber}`,
                                      fontSize: 11
                                    }}
                                  >
                                    <div style={{ fontWeight: 700, color: finding.severity === 'error' ? C.red : C.amber }}>
                                      {finding.file}:{finding.line} ({finding.ruleId})
                                    </div>
                                    <div style={{ color: C.onSurfVar, marginTop: 2 }}>{finding.message}</div>
                                    {finding.snippet && (
                                      <pre style={{
                                        margin: '4px 0 0 0',
                                        background: 'rgba(0,0,0,0.04)',
                                        padding: '4px 6px',
                                        borderRadius: 4,
                                        fontFamily: C.mono,
                                        fontSize: 9.5,
                                        color: C.navy
                                      }}>{finding.snippet}</pre>
                                    )}
                                  </div>
                                ))
                              ) : (
                                <div style={{ fontSize: 11, color: C.green, padding: '10px 0' }}>✓ No static analysis findings detected!</div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Bot Report Results */}
                        {selectedJob.results.botReport && (
                          <div>
                            <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, marginBottom: 4 }}>🕷️ HEADLESS BOT CRAWL STATISTICS</div>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: 10,
                              background: C.surfLow,
                              padding: 10,
                              borderRadius: 8,
                              fontSize: 11
                            }}>
                              <div><strong>Elements Clicked:</strong> {selectedJob.results.botReport.elementsClicked}</div>
                              <div><strong>Status:</strong> {selectedJob.results.botReport.success ? 'Success' : 'Failed'}</div>
                            </div>

                            {/* Render screenshot if available */}
                            {selectedJob.results.botReport.screenshotPath && (
                              <div style={{ marginTop: 8 }}>
                                <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, marginBottom: 4 }}>📸 BOT FINAL SCREENSHOT PREVIEW</div>
                                <img
                                  src={selectedJob.results.botReport.screenshotPath}
                                  alt="Bot crawling final view"
                                  style={{
                                    width: '100%',
                                    borderRadius: 8,
                                    border: `1px solid ${C.outlineVar}44`,
                                    maxHeight: 180,
                                    objectFit: 'contain',
                                    background: '#000'
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {/* AI Report Audit Report */}
                        {selectedJob.results.aiExplanation && (
                          <div>
                            <div style={{ fontFamily: C.mono, fontSize: 9, color: C.outline, marginBottom: 4 }}>🧠 AI RED TEAM AUDIT ANALYSIS</div>
                            <div style={{
                              background: `${C.orange}05`,
                              border: `1px solid ${C.orange}33`,
                              borderRadius: 8,
                              padding: 12,
                              fontSize: 11.5,
                              lineHeight: 1.5,
                              color: C.onSurfVar,
                              whiteSpace: 'pre-wrap',
                              maxHeight: 200,
                              overflowY: 'auto'
                            }}>
                              {selectedJob.results.aiExplanation}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, color: C.outline, gap: 8 }}>
                        <span style={{ fontSize: 32 }}>🤖</span>
                        <span style={{ fontSize: 11 }}>Select a job from the history to view its analysis, browser screenshots, and AI red teaming audits.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
