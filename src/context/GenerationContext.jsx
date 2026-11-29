import React, { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { getFiles, FORGE_META_SYS, FORGE_PERSONA, buildMetaPrompt, buildFilePrompt, callAI, EXPERT_PROMPTS } from '../lib/forgeEngine';
import { isScaffoldFile, buildDeterministicScaffold, buildScaffoldBatch } from '../lib/scaffoldEngine';
import { loadIdx, loadPack, savePack, syncActivePackToServer, syncPackToHistory } from '../lib/storage';
import { validatePack, getValidationSummary } from '../lib/validator';
import { buildProjectIR } from '../lib/projectIR';
import { checkIRConsistency } from '../lib/irConsistency';
import { getSubscriptionTier, PROVIDERS, PMAP } from '../data/configConstants';
import { isFileAllowedForTier } from '../lib/tierFileGate';
import { getResolvedTierFlags, loadDevFlagsFromStorage } from '../lib/devFlags';
import { checkBootReadiness } from '../lib/bootCheck';

import { DEFAULT_TIER_FEATURES } from '../data/settingsConstants';

const GenerationContext = createContext(null);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const API_BASE = import.meta.env.VITE_API_URL || "";

const defaultTierFeatures = DEFAULT_TIER_FEATURES;

function isFileAllowed(fileKey, tier, features) {
  return isFileAllowedForTier(fileKey, tier, features);
}

export function GenerationProvider({ children }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [phase, setPhase] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [logs, setLogs] = useState([]);
  const [pack, setPack] = useState(null);
  const [error, setError] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'failed'

  const stopped = useRef(false);
  const onDoneCallback = useRef(null);
  const abortControllerRef = useRef(null);

  const addLog = useCallback(m => {
    setStatusText(m);
    setLogs(p => [...p.slice(-4), m]);
  }, []);

  const cancelGeneration = useCallback(() => {
    stopped.current = true;
    if (abortControllerRef.current) {
      try { abortControllerRef.current.abort(); } catch (e) { /* already aborted */ }
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setStatusText('Cancelled');
  }, []);

  const logGeneration = useCallback(async ({ idea, mode, tags, rawResponse, status, errorMessage, latencyMs }) => {
    try {
      await fetch(`${API_BASE}/api/admin/generation-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, mode, tags, rawResponse, status, errorMessage, latencyMs }),
        credentials: 'include'
      });
    } catch (e) {
      console.warn('[Audit Log] Failed to log generation event:', e);
    }
  }, []);

  const startGeneration = useCallback(async ({ idea, mode, tags, cfg, session, overrideProjectName, branchName }, onDone) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setPhase(-1);
    setProgress(0);
    setLogs([]);
    setError('');
    setPack(null);
    setSaveStatus('idle');
    stopped.current = false;
    onDoneCallback.current = onDone;

    const startTime = Date.now();
    const isFree = getSubscriptionTier(session) === 'free';
    const tier = getSubscriptionTier(session);
    // Product plans are free | team only (superadmin/admin is not a customer plan).
    const billingTier = session?.user?.subscriptionTier || session?.user?.memberType || (tier === 'admin' ? 'admin' : isFree ? 'free' : 'team');

    let activeFiles = getFiles(mode, tags);
    const cs = {
      providerId: cfg.providerId,
      model: cfg.customModel || cfg.model,
      apiKey: cfg.apiKey,
      customBase: cfg.customBase || ''
    };

    try {
      let features = null;
      try {
        const res = await fetch(`${API_BASE}/api/tier-features`, { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data.features) features = data.features;
        }
      } catch (e) {
        console.warn('Failed to load tier features:', e);
      }

      // Phase 1: Blueprint Architect
      setPhase(-1);
      addLog('FORGE analyzing project...');
      
      const raw = await callAI({
        ...cs,
        systemPrompt: FORGE_META_SYS,
        userPrompt: buildMetaPrompt(idea, mode, tags),
        maxTokens: 3000,
        billingTier,
        signal: controller.signal,
      });

      if (stopped.current) return;
      
      let m = {
        projectName: 'Project',
        oneLiner: '',
        appType: mode === 'agent' ? 'AIAgent' : 'SaaS',
        isMultiTenant: mode === 'app',
        isAgent: mode === 'agent',
        techStack: {},
        entities: [],
        roles: ['admin', 'member'],
        coreFeatures: [],
        externalIntegrations: [],
        pricingModel: 'freemium',
        keyFlows: ['Authentication', 'Core Operation', 'Onboarding'],
        constraints: [],
        vpsSpec: '2vCPU/4GB'
      };

      try {
        const clean = raw.replace(/```json|```/g, '').trim();
        const match = clean.match(/\{[\s\S]*\}/);
        if (match) m = { ...m, ...JSON.parse(match[0]) };
      } catch (err) {
        console.error('[Blueprint] Failed to parse project metadata JSON:', err);
        addLog('⚠️ Meta JSON parsing failed. Using robust fallback.');
      }

      if (overrideProjectName) m.projectName = overrideProjectName;

      m.projectIR = buildProjectIR(m, tags);
      addLog(`Project IR: ${m.projectIR.entities.length} entities, tenancy=${m.projectIR.tenancy}`);

      addLog(`Project identified: ${m.projectName}`);
      
      let finalId = uid();
      const idx = await loadIdx();
      const existing = idx.find(p => p.name === m.projectName);
      if (existing) {
        finalId = existing.id;
      }

      let gen = {};

      const savePartialPack = async (currentGen) => {
        const selectedBranch = branchName || 'main';
        let finalFiles = { [selectedBranch]: currentGen };

        if (existing) {
          const oldPack = await loadPack(existing.id);
          if (oldPack) {
            const oldFiles = oldPack.files.main ? oldPack.files : { main: oldPack.files };
            const activeB = branchName || oldPack.activeBranch || 'main';
            finalFiles = { ...oldFiles, [activeB]: { ...oldFiles[activeB], ...currentGen } };
          }
        }

        const partialPack = { 
          id: finalId, 
          meta: { ...m, userIdea: idea, tags }, 
          mode, 
          files: finalFiles, 
          activeBranch: selectedBranch,
          createdAt: Date.now() 
        };
        await savePack(partialPack);
      };

      // Debounced partial-save: coalesce the per-file parallel saves into one
      // trailing write per burst (HIGH 8). `gen` is mutated in place, so the
      // deferred write always persists the latest state. Flush at phase
      // boundaries and before the final save to preserve ordering.
      let partialSaveTimer = null;
      let pendingPartialGen = null;
      const schedulePartialSave = (currentGen) => {
        pendingPartialGen = currentGen;
        if (partialSaveTimer) clearTimeout(partialSaveTimer);
        partialSaveTimer = setTimeout(async () => {
          partialSaveTimer = null;
          const g = pendingPartialGen;
          pendingPartialGen = null;
          if (stopped.current) return;
          try { await savePartialPack(g); } catch (e) { /* savePartialPack already logs */ }
        }, 500);
      };
      const flushPartialSave = async () => {
        if (partialSaveTimer) { clearTimeout(partialSaveTimer); partialSaveTimer = null; }
        if (pendingPartialGen) {
          const g = pendingPartialGen;
          pendingPartialGen = null;
          await savePartialPack(g);
        }
      };

      const filesToGenerate = activeFiles.filter(f => isFileAllowed(f.key, billingTier === 'team' ? 'team' : billingTier === 'admin' ? 'admin' : billingTier, features));

      // Phase 1.5: Deterministic scaffold (templates — no LLM, instant, runnable)
      const scaffoldKeys = filesToGenerate.map(f => f.key).filter(isScaffoldFile);
      Object.assign(gen, buildScaffoldBatch(scaffoldKeys, m, tags, idea));
      if (Object.keys(gen).length > 0) {
        addLog(`Scaffold: ${Object.keys(gen).length} runnable boilerplate files (templates)`);
        await savePartialPack(gen);
      }

      // Separate Phase 2 and Phase 3 — skip keys already filled by scaffold engine
      const phase2Files = filesToGenerate.filter(f => f.phase === 2 && !gen[f.key]);
      const phase3Files = filesToGenerate.filter(f => (f.phase === 3 || !f.phase) && !gen[f.key]);

      let completedCount = 0;
      const totalFiles = filesToGenerate.length;

      const updateProgress = (fn) => {
        completedCount++;
        setProgress(Math.round((completedCount / totalFiles) * 100));
      };

      // Phase 2: Specialist Experts (Parallel)
      if (phase2Files.length > 0) {
        addLog(`Phase 2: Generating ${phase2Files.length} core specifications in parallel…`);
        
        const phase2Promises = phase2Files.map(async (file) => {
          if (stopped.current) return;
          const expertPrompt = EXPERT_PROMPTS[file.expertRole] || FORGE_PERSONA;
          
          try {
            const content = await callAI({
              ...cs,
              systemPrompt: expertPrompt,
              userPrompt: buildFilePrompt(file.key, m, idea, tags, null),
              maxTokens: file.maxT,
              billingTier,
              signal: controller.signal,
            });

            if (stopped.current) return;
            gen[file.key] = content;
            addLog(`✓ ${file.fn} (${content.length.toLocaleString()} chars)`);
            updateProgress(file.fn);
            schedulePartialSave(gen);
          } catch (err) {
            addLog(`❌ Failed ${file.fn}: ${err.message}`);
            console.error(`Error generating ${file.key}:`, err);
            updateProgress(file.fn); // still step progress to keep bar moving
          }
        });
        
        await Promise.allSettled(phase2Promises);

        if (stopped.current) return;
        await flushPartialSave();

        // Refresh IDE rule files now that Phase 2 knowledge docs exist
        const ruleKeys = ['agents_md', 'claude_md', 'cursor_mdc', 'windsurf_rules', 'clinerules'];
        Object.assign(gen, buildScaffoldBatch(ruleKeys, m, tags, idea, gen));
        await savePartialPack(gen);
      }

      // Phase 3: Context Synthesizer (Parallel)
      if (phase3Files.length > 0) {
        if (stopped.current) return;
        addLog(`Phase 3: Synthesizing ${phase3Files.length} context and integration files in parallel…`);
        
        // Gather Phase 2 outputs
        const phase2Outputs = {};
        for (const file of phase2Files) {
          if (gen[file.key]) {
            phase2Outputs[file.key] = gen[file.key];
          }
        }
        
        const phase3Promises = phase3Files.map(async (file) => {
          if (stopped.current) return;
          const expertPrompt = EXPERT_PROMPTS[file.expertRole] || FORGE_PERSONA;
          
          try {
            const content = await callAI({
              ...cs,
              systemPrompt: expertPrompt,
              userPrompt: buildFilePrompt(file.key, m, idea, tags, null, phase2Outputs),
              maxTokens: file.maxT,
              billingTier,
              signal: controller.signal,
            });

            if (stopped.current) return;
            gen[file.key] = content;
            addLog(`✓ ${file.fn} (${content.length.toLocaleString()} chars)`);
            updateProgress(file.fn);
            schedulePartialSave(gen);
          } catch (err) {
            addLog(`❌ Failed ${file.fn}: ${err.message}`);
            console.error(`Error generating ${file.key}:`, err);
            updateProgress(file.fn);
          }
        });
        
        await Promise.allSettled(phase3Promises);
      }

      if (stopped.current) return;
      await flushPartialSave();

      setProgress(100);
      addLog('Running validation checks…');
      let vResults = validatePack(gen, m);

      const irResult = checkIRConsistency(gen, m, tags);
      if (!irResult.valid && billingTier !== 'free') {
        addLog(`IR refresh: ${irResult.detail}`);
        for (const key of ['prisma_schema', 'schema_md', 'openapi_yaml', 'server_routes_resource', 'api_client', 'src_resource_list']) {
          const fixed = buildDeterministicScaffold(key, m, tags, idea, { ...gen });
          if (fixed) gen[key] = fixed;
        }
        vResults = validatePack(gen, m);
      }

      const tierFlags = getResolvedTierFlags(loadDevFlagsFromStorage(), billingTier);
      if (tierFlags.enableSelfCorrection) {
        const failedKeys = Object.entries(vResults)
          .filter(([, r]) => r.status === 'fail')
          .map(([k]) => k);
        if (failedKeys.length > 0) {
          addLog(`Self-correction: retrying ${failedKeys.length} file(s)…`);
          const phase2Outputs = {};
          for (const file of phase2Files) {
            if (gen[file.key]) phase2Outputs[file.key] = gen[file.key];
          }
          for (const fileKey of failedKeys) {
            if (stopped.current) break;
            if (isScaffoldFile(fileKey)) {
              const fixed = buildDeterministicScaffold(fileKey, m, tags, idea, { ...phase2Outputs, ...gen });
              if (fixed) gen[fileKey] = fixed;
              continue;
            }
            const file = activeFiles.find((f) => f.key === fileKey);
            if (!file) continue;
            try {
              const expertPrompt = EXPERT_PROMPTS[file.expertRole] || FORGE_PERSONA;
              const content = await callAI({
                ...cs,
                systemPrompt: expertPrompt + '\n\nFix validation errors. Remove placeholders. Ensure complete, compilable output.',
                userPrompt: buildFilePrompt(file.key, m, idea, tags, null, phase2Outputs),
                maxTokens: file.maxT,
                billingTier,
                signal: controller.signal,
              });
              if (!stopped.current && content) {
                gen[fileKey] = content;
                addLog(`↻ Retried ${file.fn}`);
              }
            } catch (err) {
              addLog(`↻ Retry failed ${fileKey}: ${err.message}`);
            }
          }
          vResults = validatePack(gen, m);
        }
      }

      const bootCheck = checkBootReadiness(gen, m, tags);
      if (!bootCheck.ready && billingTier !== 'free') {
        addLog(`Boot check: missing ${bootCheck.missing.join(', ')}`);
      }
      
      let finalFiles = { main: gen };
      let selectedBranch = branchName || 'main';

      if (existing) {
        const oldPack = await loadPack(existing.id);
        if (oldPack) {
          const oldFiles = oldPack.files.main ? oldPack.files : { main: oldPack.files };
          const branchCount = Object.keys(oldFiles).length;
          selectedBranch = branchName || `generation-${branchCount + 1}`;
          finalFiles = { ...oldFiles, [selectedBranch]: gen };
        }
      } else {
        finalFiles = { [selectedBranch]: gen };
      }

      const finalPack = { 
        id: finalId, 
        meta: { ...m, userIdea: idea, tags }, 
        mode, 
        files: finalFiles, 
        activeBranch: selectedBranch,
        validation: vResults,
        bootCheck,
        createdAt: Date.now() 
      };
      
      await flushPartialSave();
      await savePack(finalPack);
      addLog('Context pack saved.');

      // Surface the result immediately. The server pack-save (active pack +
      // history) runs as a non-blocking background task tracked by `saveStatus`
      // so a slow or failed write never blocks the UI or the generation result.
      if (!stopped.current) {
        setPack(finalPack);
        setIsGenerating(false);
        if (billingTier === 'free' && finalPack.files?.[selectedBranch]?.agent_handoff) {
          addLog('Free preview complete — upgrade to Team for the full commercial-ready pack.');
        }
        if (onDoneCallback.current) onDoneCallback.current(finalPack);
      }

      setSaveStatus('saving');
      addLog('Saving pack to server…');
      syncActivePackToServer(finalPack)
        .then(() => syncPackToHistory(finalPack))
        .then(() => {
          if (stopped.current) return;
          setSaveStatus('saved');
          addLog('Pack synced to server.');
        })
        .catch((e) => {
          console.warn('[Generation] Server sync failed:', e);
          setSaveStatus('failed');
          addLog(`⚠️ Pack saved locally, but server sync failed: ${e?.message || e}`);
        });

      logGeneration({
        idea: idea.trim(),
        mode,
        tags,
        rawResponse: `Successfully generated ${filesToGenerate.length} files under branch '${selectedBranch}' for project '${m.projectName}'`,
        status: 'success',
        latencyMs: Date.now() - startTime
      });
    } catch (e) {
      if (!stopped.current) {
        addLog(`ERROR: ${e.message}`);
        setError(e.message || 'Generation failed');
        setIsGenerating(false);
      }
      
      logGeneration({
        idea: idea.trim(),
        mode,
        tags,
        rawResponse: null,
        status: 'failure',
        errorMessage: e.message || 'Generation failed',
        latencyMs: Date.now() - startTime
      });
    }
  }, [addLog, logGeneration]);

  const value = useMemo(() => ({
    isGenerating,
    progress,
    statusText,
    logs,
    currentPack: pack,
    pack,
    error,
    saveStatus,
    setError,
    startGeneration,
    cancelGeneration
  }), [isGenerating, progress, statusText, logs, pack, error, saveStatus, startGeneration, cancelGeneration]);

  return (
    <GenerationContext.Provider value={value}>
      {children}
    </GenerationContext.Provider>
  );
}

export const useGeneration = () => {
  const ctx = useContext(GenerationContext);
  // Safe fallback: prevent 'Cannot destructure property of null' crashes during HMR or context invalidation
  if (!ctx) return { isGenerating: false, progress: 0, statusText: '', logs: [], currentPack: null, pack: null, error: '', saveStatus: 'idle', setError: () => {}, startGeneration: () => {}, cancelGeneration: () => {} };
  return ctx;
};
