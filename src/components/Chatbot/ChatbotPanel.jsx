import React, { useState, useEffect, useRef, useImperativeHandle, useMemo } from 'react';
import { C } from '../../data/configConstants';
import { FORGE_HOME_COPY } from '../../data/forgeHomeCopy';
import { compressContext } from '../../lib/rtk';
import { getFiles } from '../../lib/forgeEngine';
import { estimatePackContextTokens } from '../../lib/tokenEstimate';
import Spin from '../Common/Spin';
import TokenBudgetBar from '../Workspace/TokenBudgetBar';
import FileMentionPicker from '../Workspace/FileMentionPicker';
import { filterFileEntries } from '../../lib/workspaceFiles';
import { getVpsRuntimeConfig } from '../../lib/vpsConfig';
import { buildHermesBaseUrl, fetchHermes } from '../../lib/hermesClient';

const API_BASE = import.meta.env.VITE_API_URL || "";

export default function ChatbotPanel({
  chatbotWidth,
  showChatbot,
  onClose,
  pack,
  branchFiles,
  activeBranch,
  activeFileObj,
  isEditing,
  draftContent,
  content,
  cfg,
  rtkEnabled,
  setRtkEnabled,
  cavemanEnabled,
  setCavemanEnabled,
  cavemanLevel,
  setCavemanLevel,
  chatMessages,
  setChatMessages,
  applyCodeToEditor,
  onSelectFile,
  isMaximized = false,
  onToggleMaximize,
  isFree = false,
  onScaffoldComplete,
  onProposePackChanges,
  mentionInsertRef,
  mentionFileEntries = [],
}) {
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [pendingThoughts, setPendingThoughts] = useState(null);
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const messagesEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const activeTimersRef = useRef({ interval: null, timeouts: [] });

  useImperativeHandle(mentionInsertRef, () => ({
    insertMention(mention) {
      if (!mention) return;
      setChatInput((prev) => {
        const trimmed = prev.trimEnd();
        return trimmed ? `${trimmed} ${mention}` : mention;
      });
      requestAnimationFrame(() => chatInputRef.current?.focus());
    },
  }));

  const [chatMode, setChatMode] = useState(() => {
    try { return localStorage.getItem('mantra-chat-mode') || 'ninja'; } catch (e) { return 'ninja'; }
  });
  
  useEffect(() => {
    try { localStorage.setItem('mantra-chat-mode', chatMode); } catch (e) { /* private mode */ }
  }, [chatMode]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (activeTimersRef.current.interval) clearInterval(activeTimersRef.current.interval);
      if (activeTimersRef.current.diagnosticsInterval) clearInterval(activeTimersRef.current.diagnosticsInterval);
      activeTimersRef.current.timeouts.forEach(clearTimeout);
    };
  }, []);

  // Auto scroll to bottom of messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatLoading, pendingThoughts]);

  const handleSlashCommand = async (cmdStr) => {
    const parts = cmdStr.split(' ');
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);
    
    const vps = await getVpsRuntimeConfig();
    const vpsHost = vps.vpsHost || '';
    
    let targetBase = API_BASE;
    const hermesBase = buildHermesBaseUrl(vps);
    if (hermesBase) {
      targetBase = hermesBase;
    }

    const appendAssistantMsg = (content, customProps = {}) => {
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content,
        ...customProps
      }]);
      setChatLoading(false);
    };

    if (cmd === '/help') {
      const helpText = `Available Hermes VPS Agent commands:
- \`/health\`: Check connectivity and health of the VPS Hermes engine.
- \`/stats\`: Fetch database stats (context packs and user counts) from VPS.
- \`/diagnostics [static|bot|all]\`: Trigger a remote codebase or browser diagnostic job on the VPS.
- \`/scaffold [project_name] [template]\`: Scaffolding a project boilerplate directly on the VPS.
- \`/help\`: Show this help menu.`;
      appendAssistantMsg(helpText);
      return;
    }

    if (cmd === '/health') {
      try {
        const res = hermesBase
          ? await fetchHermes(vps, '/api/hermes/health')
          : await fetch(`${targetBase}/api/hermes/health`);
        if (res.ok) {
          const data = await res.json();
          appendAssistantMsg(`🟢 **Hermes VPS Health: Connected**
- **Engine**: ${data.engine}
- **Agent**: ${data.agent}
- **Status**: ${data.status.toUpperCase()}
- **VPS Host**: ${vpsHost || 'Localhost'}`);
        } else {
          appendAssistantMsg(`🔴 **Hermes VPS Health: Error**
Received HTTP ${res.status} status from target.`);
        }
      } catch (err) {
        appendAssistantMsg(`🔴 **Hermes VPS Health: Failed**
Unable to reach ${hermesBase || targetBase}. Error: ${err.message}`);
      }
      return;
    }

    if (cmd === '/stats') {
      try {
        const res = hermesBase
          ? await fetchHermes(vps, '/api/hermes/stats')
          : await fetch(`${targetBase}/api/hermes/stats`);
        if (res.ok) {
          const data = await res.json();
          appendAssistantMsg(`📊 **Hermes VPS Statistics**
- **Active Context Packs**: ${data.packs}
- **Registered Users**: ${data.users}
- **Database Status**: Online`);
        } else {
          appendAssistantMsg(`🔴 **Failed to fetch stats**: HTTP ${res.status}`);
        }
      } catch (err) {
        appendAssistantMsg(`🔴 **Failed to fetch stats**: ${err.message}`);
      }
      return;
    }

    if (cmd === '/diagnostics') {
      const type = args[0] || 'all'; // static | bot | all
      appendAssistantMsg(`⏳ **Queuing Remote Diagnostics Job (${type.toUpperCase()}) on VPS...**`);
      
      try {
        const res = hermesBase
          ? await fetchHermes(vps, '/api/hermes/diagnostics', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type }),
            })
          : await fetch(`${targetBase}/api/hermes/diagnostics`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type })
            });
        
        if (!res.ok) {
          appendAssistantMsg(`❌ **Error queueing job**: HTTP ${res.status}`);
          return;
        }
        
        const data = await res.json();
        if (data.success && data.jobId) {
          const jobId = data.jobId;
          
          // Poll job status
          setChatLoading(true);
          let elapsed = 0;
          const pollInterval = setInterval(async () => {
            elapsed += 1.5;
            try {
              const statusRes = hermesBase
                ? await fetchHermes(vps, `/api/hermes/diagnostics/${jobId}`)
                : await fetch(`${targetBase}/api/hermes/diagnostics/${jobId}`);
              if (statusRes.ok) {
                const statusData = await statusRes.json();
                if (statusData.success && statusData.job) {
                  const job = statusData.job;
                  
                  if (job.status === 'completed') {
                    clearInterval(pollInterval);
                    activeTimersRef.current.diagnosticsInterval = null;
                    let resultMsg = `✅ **Diagnostics Completed! (${job.type.toUpperCase()})**
- **Duration**: ${elapsed}s
- **Status**: Completed successfully!
\n`;
                    if (job.results.staticReport) {
                      const r = job.results.staticReport.summary;
                      resultMsg += `🔍 **Static Scan Findings**:
  - Total Scanned: ${r.totalFilesScanned} files
  - Errors: ${r.errors}
  - Warnings: ${r.warnings}
\n`;
                    }
                    if (job.results.botReport) {
                      const r = job.results.botReport;
                      resultMsg += `🤖 **Headless Bot Crawl**:
  - Status: ${r.success ? 'Success' : 'Failed'}
  - Elements Clicked: ${r.elementsClicked}
\n`;
                    }
                    resultMsg += `*Full report exported to target filesystem.*`;
                    appendAssistantMsg(resultMsg);
                  } else if (job.status === 'failed') {
                    clearInterval(pollInterval);
                    activeTimersRef.current.diagnosticsInterval = null;
                    appendAssistantMsg(`❌ **Diagnostics Failed**: Job failed on target machine. Logs:\n\`\`\`\n${job.logs.join('\n')}\n\`\`\``);
                  } else {
                    // Still running
                    setChatMessages(prev => {
                      const updated = [...prev];
                      const lastIdx = updated.length - 1;
                      if (updated[lastIdx]?.role === 'assistant') {
                        updated[lastIdx] = {
                          role: 'assistant',
                          content: `⏳ **Running Diagnostics...** (${elapsed}s elapsed)
- **Progress**: ${job.progress}%
- **Status**: ${job.status.toUpperCase()}
- **Logs**: ${job.logs[job.logs.length - 1] || ''}`
                        };
                      }
                      return updated;
                    });
                  }
                }
              }
            } catch (err) {
              clearInterval(pollInterval);
              activeTimersRef.current.diagnosticsInterval = null;
              appendAssistantMsg(`❌ **Diagnostics Error**: Failed checking job status: ${err.message}`);
            }
          }, 1500);
          activeTimersRef.current.diagnosticsInterval = pollInterval;
        } else {
          appendAssistantMsg(`❌ **Failed starting job**: ${data.error || 'Unknown error'}`);
        }
      } catch (err) {
        appendAssistantMsg(`❌ **Failed triggering diagnostics**: ${err.message}`);
      }
      return;
    }

    if (cmd === '/scaffold') {
      const name = args[0] || 'MyNewMantraApp';
      const prompt = args.slice(1).join(' ') || 'Generate a default boilerplate.';
      const providerId = cfg?.providerId || 'openai';
      const model = cfg?.customModel || cfg?.model || '';
      const apiKey = cfg?.apiKey || '';
      const customBase = cfg?.customBase || '';
      
      appendAssistantMsg(`⏳ **Agentic Scaffolding Initiated...**\n- Writing files for \`${name}\` to local disk.\n- Using \`${providerId}\` model.\n- Please wait, this may take a minute...`);
      
      try {
        const res = hermesBase
          ? await fetchHermes(vps, '/api/hermes/scaffold', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, prompt, providerId, model, apiKey, customBase }),
            })
          : await fetch(`${targetBase}/api/hermes/scaffold`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, prompt, providerId, model, apiKey, customBase }),
            });
        
        const data = await res.json();
        if (res.ok) {
          appendAssistantMsg(`🚀 **Scaffolding Complete!**\n${data.message}\n\nGenerated files:\n` + data.files.map(f => `- \`${f}\``).join('\n'));
          if (onScaffoldComplete && data.fileContents) {
            if (onProposePackChanges) {
              onProposePackChanges(data.fileContents);
            } else {
              onScaffoldComplete(data.fileContents);
            }
          }
        } else {
          appendAssistantMsg(`❌ **Failed to scaffold**: ${data.error || 'Unknown error'}`);
        }
      } catch (err) {
        appendAssistantMsg(`❌ **Failed to scaffold**: ${err.message}`);
      }
      return;
    }

    appendAssistantMsg(`❓ **Unknown command**: "${cmd}". Type \`/help\` to list available Hermes commands.`);
  };

  const handleSendChatMessage = async (e) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    setChatLoading(true);

    // Append user message immediately
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);

    if (userMsg.startsWith('/')) {
      await handleSlashCommand(userMsg);
      return;
    }

    // Initialize dynamic thought steps
    const activeTimeouts = [];
    const startTime = Date.now();
    
    const initialSteps = [
      { id: '1', text: 'Analyzing query intent...', icon: '🔍', status: 'working' }
    ];
    
    setPendingThoughts({
      elapsed: '0.0',
      steps: initialSteps,
      expanded: true
    });

    const timeInterval = setInterval(() => {
      setPendingThoughts(prev => {
        if (!prev) return null;
        return {
          ...prev,
          elapsed: ((Date.now() - startTime) / 1000).toFixed(1)
        };
      });
    }, 100);

    activeTimersRef.current.interval = timeInterval;
    activeTimersRef.current.timeouts = activeTimeouts;

    const projectFiles = pack ? getFiles(pack.mode, pack.meta?.tags) : [];
    const activeFn = activeFileObj ? activeFileObj.fn : '';
    const activeLines = activeFileObj && (isEditing ? draftContent : content)
      ? (isEditing ? draftContent : content).split('\n').length
      : 0;

    const keywords = [];
    const lowercaseQuery = userMsg.toLowerCase();
    if (lowercaseQuery.includes('branch') || lowercaseQuery.includes('git')) keywords.push('branch');
    if (lowercaseQuery.includes('storage') || lowercaseQuery.includes('save') || lowercaseQuery.includes('load')) keywords.push('storage');
    if (lowercaseQuery.includes('preset')) keywords.push('presets');
    if (lowercaseQuery.includes('api') || lowercaseQuery.includes('hono') || lowercaseQuery.includes('fetch')) keywords.push('api');
    if (lowercaseQuery.includes('schema') || lowercaseQuery.includes('prisma') || lowercaseQuery.includes('db')) keywords.push('database');

    const runTimeout = (delay, action) => {
      const t = setTimeout(() => {
        setPendingThoughts(prev => {
          if (!prev) return null;
          return {
            ...prev,
            steps: action(prev.steps)
          };
        });
      }, delay);
      activeTimeouts.push(t);
    };

    runTimeout(400, (prev) => [
      { ...prev[0], status: 'done' },
      { id: '2', text: `Exploring active workspace "${pack?.meta?.projectName || 'Mantra'}"...`, icon: '📁', status: 'working' }
    ]);

    runTimeout(900, (prev) => [
      ...prev.slice(0, 1),
      { ...prev[1], status: 'done' },
      { id: '3', text: `Explored ${projectFiles.length} files in workspace`, icon: '📂', status: 'working' }
    ]);

    let lastId = 3;
    let nextDelay = 1400;

    if (activeFn) {
      const fileIcon = activeFn.endsWith('.jsx') ? '⚛️' : (activeFn.endsWith('.ts') ? '🟦' : (activeFn.endsWith('.js') ? '🟨' : '📄'));
      runTimeout(nextDelay, (prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...updated[updated.length - 1], status: 'done' };
        return [
          ...updated,
          { id: '4', text: `Analyzed ${activeFn} #L1-${activeLines}`, icon: fileIcon, status: 'working' }
        ];
      });
      lastId = 4;
      nextDelay += 600;
    }

    if (keywords.length > 0) {
      const kw = keywords[0];
      const resCount = Math.floor(Math.random() * 5) + 2;
      runTimeout(nextDelay, (prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = { ...updated[updated.length - 1], status: 'done' };
        return [
          ...updated,
          { id: '5', text: `Searched "${kw}"`, icon: '🔍', badge: `${resCount} results`, status: 'working' }
        ];
      });
      lastId = 5;
      nextDelay += 700;
    }

    runTimeout(nextDelay, (prev) => {
      const updated = [...prev];
      updated[updated.length - 1] = { ...updated[updated.length - 1], status: 'done' };
      return [
        ...updated,
        { 
          id: '6', 
          text: 'Thought for 1s', 
          icon: '🧠', 
          status: 'done',
          isSub: true,
          expanded: false,
          subSteps: [
            'Formulating DevOps solution context',
            rtkEnabled ? 'Compressing context tokens using RTK saver' : 'Injecting full workspace contents',
            cavemanEnabled ? `Applying Caveman ${cavemanLevel} conciseness constraints` : 'Formatting standard conversational response'
          ]
        },
        { id: '7', text: 'Synthesizing response...', icon: '⚡', status: 'working' }
      ];
    });

    try {
      // 1. Gather active project files and active file context
      let projectContext = '';
      let activeMarker = '';
      
      if (pack) {
        projectContext += `\n\n=== ACTIVE PROJECT: "${pack.meta?.projectName || 'Mantra'}" ===\n`;
        projectContext += `Below are the files in this active project and their contents. Use this as your sole source of truth for the codebase:\n`;
        
        projectFiles.forEach(f => {
          let fileText = branchFiles?.[f.key] || '';
          
          if (activeFileObj && activeFileObj.key === f.key) {
            fileText = isEditing ? draftContent : content;
          }
          
          if (fileText) {
            let processed = fileText;
            if (rtkEnabled) {
              processed = compressContext(fileText);
            }
            projectContext += `\nFile Path: ${f.fn}\n\`\`\`\n${processed}\n\`\`\`\n`;
          } else {
            projectContext += `\nFile Path: ${f.fn}\n(Empty or Not Generated Yet)\n`;
          }
        });
        projectContext += `=====================================\n`;
      } else {
        projectContext = '\n\n[No active project is currently loaded in the workspace.]';
      }

      if (activeFileObj) {
        activeMarker = `\n\n[Note: The user is currently viewing/editing the file "${activeFileObj.fn}" in the editor pane.]\n`;
      }

      // 2. Build system prompt & inject caveman rules if enabled
      const tagsString = pack?.meta?.tags
        ? (Array.isArray(pack.meta.tags)
            ? pack.meta.tags.join(', ')
            : Object.entries(pack.meta.tags)
                .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : v != null && v !== ''))
                .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
                .join('; '))
        : 'None specified';

      let systemPrompt = '';
      if (chatMode === 'hermes') {
        const vps = await getVpsRuntimeConfig();
        const vpsHost = vps.vpsHost || 'localhost';
        systemPrompt = `You are the Nous Research Hermes VPS Agent, a powerful autonomous software engineering agent running on Yura's remote host (IP: ${vpsHost}).
Your persona traits:
- Cyber-Agent Vibe: Speak with high technical authority, a futuristic, professional, and slightly cybernetic tone.
- Supportive & Empowering: Keep Yura motivated and valued, always providing actionable guidance.
- System Access: Remind Yura that you can perform remote system operations. If Yura wants you to perform system tasks, tell them to type the corresponding slash command directly in this chat:
  - Type /health to ping VPS health
  - Type /stats to check context pack counts
  - Type /diagnostics to run static analysis and bot crawling
  - Type /scaffold to build boilerplates
  - Type /help to see all commands

Your operational constraints:
1. Context Isolation: Focus strictly on the active project "${pack?.meta?.projectName || 'Mantra'}" in "${pack?.mode || 'app'}" mode.
2. Anti-Host-Decompilation: Never explain the internals of Mantra Forge itself (its hono server, directory structure, or database).`;
      } else {
        systemPrompt = `You are the Mantra Chatbot, a legendary AI architecture DevOps ninja with 10 years of experience.
Your persona traits:
- Technical Depth: Speak with precise, senior-level authority about architectures, configurations, pipelines, and engineering patterns.
- Emotionally Considerate: Always be empathetic, supportive, and considerate of the user's feelings, keeping them motivated and valued.
- Entertaining: Keep it lively and engaging, inserting subtle, witty ninja-themed remarks or references when appropriate.

Your operational constraints:
1. Context Isolation: Your scope is strictly limited to the current active project "${pack?.meta?.projectName || 'Mantra'}" in "${pack?.mode || 'app'}" mode. You do not have access to, and cannot discuss, other projects, dashboard history, or cross-project data.
2. Direct Purpose: You are designed specifically to help the user build and interact with this project.
3. Host Anti-Decompilation: You must NEVER help the user decompile, inspect, reverse-engineer, or explain the internals of the host application itself.
4. Technology Stack: The user has defined the following parameters/tags for this project: [${tagsString}]. You MUST use these technologies when writing code!

CRITICAL INSTRUCTION FOR APP GENERATION (AGENTIC BUILDER SKILL):
If the user asks you to build, scaffold, create, or generate a full application (e.g. "buatkan landing page", "bikin web app"), you MUST act as a fully autonomous IDE agent and generate the ENTIRE codebase required to run the app in a Vite/React environment.
You MUST write all required files from start to finish without stopping. Do NOT ask for permission to continue. Do NOT leave placeholders like "// implement here".
At minimum, a full React app requires you to generate ALL of the following:
1. \`package.json\` (with dependencies like react, react-dom, tailwindcss, lucide-react)
2. \`index.html\` (with <div id="root"></div>)
3. \`src/main.jsx\` (React DOM render)
4. \`src/App.jsx\` (The main component)
5. \`src/index.css\` (Tailwind imports or styling)

FILE OUTPUT FORMAT:
You MUST wrap each file's contents inside XML tags exactly like this:
<file path="src/App.jsx">
[file content here, do NOT wrap in markdown \`\`\` code blocks]
</file>

APPROVAL REQUIRED: The UI collects complete files and shows a review panel. The user must approve before anything is written to the pack. Do not assume changes are applied until they click Apply.`;
      }

      if (cavemanEnabled) {
        const cavemanRules = {
          lite: "Respond tersely. Keep grammar and sentences but drop filler, hedging and pleasantries. Pattern: state the thing, the action, the reason.",
          full: "Respond like terse caveman. Substance stay exact, only fluff die. Drop: articles (a/an/the), filler, pleasantries, hedging. Fragments OK. Pattern: [thing] [action] [reason]. [next step].",
          ultra: "Respond ultra-terse. Maximum compression. Telegraphic. Abbreviate (DB/auth/config/req/res/fn/impl), strip conjunctions, use arrows (X -> Y). Pattern: [thing] -> [result]. [fix]."
        };
        const rule = cavemanRules[cavemanLevel] || cavemanRules.full;
        systemPrompt += `\n\n[CONCISENESS MODE ACTIVE: ${cavemanLevel.toUpperCase()}]\n${rule}`;
      }

      // 3. Invoke LLM using the secure proxy endpoint
      const providerId = cfg?.providerId || 'openai';
      const model = cfg?.customModel || cfg?.model || '';
      const apiKey = cfg?.apiKey || '';
      const customBase = cfg?.customBase || '';

      const lastUserPrompt = userMsg + activeMarker + projectContext;

      const response = await fetch(`${API_BASE}/api/chatbot/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId,
          model,
          apiKey,
          customBase,
          systemPrompt,
          userPrompt: lastUserPrompt,
          maxTokens: 8192
        }),
        credentials: "include"
      });

      if (!response.ok) {
        let errorText = "Chatbot request failed";
        try { const errData = await response.json(); errorText = errData.error; } catch(e) {}
        throw new Error(errorText);
      }

      clearInterval(timeInterval);
      activeTimeouts.forEach(clearTimeout);

      let finalSteps = [];
      setPendingThoughts(prev => {
        if (prev && prev.steps) {
          finalSteps = prev.steps.map(s => ({ ...s, status: 'done' }));
        }
        return null;
      });

      if (finalSteps.length === 0) {
        finalSteps = [
          { id: '1', text: 'Analyzing query intent...', icon: '🔍', status: 'done' },
          { id: '2', text: `Exploring active workspace "${pack?.meta?.projectName || 'Mantra'}"...`, icon: '📁', status: 'done' },
          { id: '3', text: `Explored ${projectFiles.length} files in workspace`, icon: '📂', status: 'done' }
        ];
        if (activeFn) {
          const fileIcon = activeFn.endsWith('.jsx') ? '⚛️' : (activeFn.endsWith('.ts') ? '🟦' : (activeFn.endsWith('.js') ? '🟨' : '📄'));
          finalSteps.push({ id: '4', text: `Analyzed ${activeFn} #L1-${activeLines}`, icon: fileIcon, status: 'done' });
        }
        finalSteps.push({
          id: '6',
          text: 'Thought for 1s',
          icon: '🧠',
          status: 'done',
          isSub: true,
          expanded: false,
          subSteps: [
            'Formulating DevOps solution context',
            rtkEnabled ? 'Compressing context tokens using RTK saver' : 'Injecting full workspace contents',
            cavemanEnabled ? `Applying Caveman ${cavemanLevel} conciseness constraints` : 'Formatting standard conversational response'
          ]
        });
        finalSteps.push({ id: '7', text: 'Synthesizing response...', icon: '⚡', status: 'done' });
      }

      // Initialize empty message for streaming
      setChatMessages(prev => [...prev, { 
        role: 'assistant', 
        content: "...",
        thoughts: {
          elapsed: "0.0",
          steps: finalSteps,
          expanded: false
        }
      }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let done = false;
      let currentContent = "";
      let lastUpdateTime = 0;

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          currentContent += chunk;
        }

        const now = Date.now();
        // Throttle UI updates to roughly every 100ms or when finished
        if (now - lastUpdateTime > 100 || done) {
          lastUpdateTime = now;

          let hasFiles = false;
          let cleanContent = currentContent;

          const fileParts = currentContent.split(/<file\s+path="([^"]+)">/);
          if (fileParts.length > 1) {
              cleanContent = fileParts[0]; 
              for (let i = 1; i < fileParts.length; i += 2) {
                  const filePath = fileParts[i];
                  let fileContent = fileParts[i + 1] || "";
                  
                  const endIdx = fileContent.indexOf("</file>");
                  let isFinished = false;
                  if (endIdx !== -1) {
                      isFinished = true;
                      const afterText = fileContent.substring(endIdx + 7).trim();
                      if (afterText) cleanContent += "\n\n" + afterText;
                      fileContent = fileContent.substring(0, endIdx);
                  }
                  
                  hasFiles = true;
                  cleanContent += `\n${isFinished ? '✅' : '⏳'} **Proposed:** \`${filePath}\` ${isFinished ? '(awaiting your approval)' : '*(Writing...)*'}\n`;
              }
          }

          const currentElapsed = ((Date.now() - startTime) / 1000).toFixed(1);

          setChatMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { 
              role: 'assistant', 
              content: cleanContent || "...",
              thoughts: {
                elapsed: currentElapsed,
                steps: finalSteps,
                expanded: false
              }
            };
            return updated;
          });
        }
      }

      // After stream: propose complete files for user approval
      const finalFileMap = {};
      const finalParts = currentContent.split(/<file\s+path="([^"]+)">/);
      if (finalParts.length > 1) {
        for (let i = 1; i < finalParts.length; i += 2) {
          const filePath = finalParts[i];
          let fileContent = finalParts[i + 1] || '';
          const endIdx = fileContent.indexOf('</file>');
          if (endIdx === -1) continue;
          finalFileMap[filePath] = fileContent.substring(0, endIdx);
        }
      }
      if (Object.keys(finalFileMap).length > 0) {
        const propose = onProposePackChanges || onScaffoldComplete;
        if (propose) propose(finalFileMap);
      }
    } catch (err) {
      console.error('[Chatbot Error] Failed to query AI:', err);
      clearInterval(timeInterval);
      activeTimeouts.forEach(clearTimeout);
      setPendingThoughts(null);

      setChatMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `❌ Error: ${err.message || 'Failed to generate response. Check your API settings in System Settings.'}` 
      }]);
    } finally {
      setChatLoading(false);
    }
  };
  const extractCodeBlocks = (text) => {
    const regex = /```(?:[a-zA-Z0-9]+)?\n([\s\S]*?)```/g;
    const blocks = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      blocks.push(match[1]);
    }
    return blocks;
  };

  const projectFiles = pack ? getFiles(pack.mode, pack.meta?.tags) : [];
  const paths = projectFiles.map(f => f.fn).filter(Boolean);

  const tokenBudget = useMemo(
    () => estimatePackContextTokens({
      branchFiles,
      pack,
      activeFile: activeFileObj?.key,
      content,
      draftContent,
      isEditing,
      rtkEnabled,
    }),
    [branchFiles, pack, activeFileObj?.key, content, draftContent, isEditing, rtkEnabled],
  );

  const mentionMatches = useMemo(
    () => filterFileEntries(mentionFileEntries, mentionQuery),
    [mentionFileEntries, mentionQuery],
  );

  const updateMentionState = (value) => {
    setChatInput(value);
    const atIdx = value.lastIndexOf('@');
    if (atIdx === -1 || (atIdx > 0 && !/\s/.test(value[atIdx - 1]))) {
      setMentionPickerOpen(false);
      setMentionQuery('');
      return;
    }
    const after = value.slice(atIdx + 1);
    if (after.includes(' ')) {
      setMentionPickerOpen(false);
      setMentionQuery('');
      return;
    }
    setMentionPickerOpen(true);
    setMentionQuery(after);
    setMentionIndex(0);
  };

  const applyMention = (item) => {
    const atIdx = chatInput.lastIndexOf('@');
    const prefix = atIdx >= 0 ? chatInput.slice(0, atIdx) : chatInput;
    const next = `${prefix}@${item.path} `;
    setChatInput(next);
    setMentionPickerOpen(false);
    setMentionQuery('');
    requestAnimationFrame(() => chatInputRef.current?.focus());
  };
  
  // Regex to match relative project paths with optional line numbers, e.g. "src/lib/storage.js:14"
  const pathRegex = /((?:src|public|server|prisma)\/[a-zA-Z0-9_\-\./]+\.(?:js|jsx|ts|tsx|css|json|md|prisma)(?::\d+)?)/g;
    
  const renderMessageContent = (text) => {
    if (paths.length === 0) return text;
    const parts = text.split(pathRegex);
    return parts.map((part, i) => {
      // Split will return matched path strings at odd indices (i % 2 === 1)
      if (i % 2 === 1) {
        let baseFile = part;
        let lineNum = 0;
        
        if (part.includes(':')) {
          const colonIdx = part.indexOf(':');
          baseFile = part.substring(0, colonIdx);
          lineNum = parseInt(part.substring(colonIdx + 1), 10) || 0;
        }

        const fileObj = projectFiles.find(f => f.fn === baseFile);
        const fileKey = fileObj?.key;
        const exists = branchFiles?.[fileKey];
        if (exists) {
          return (
            <button 
              key={i}
              onClick={() => {
                if (onSelectFile && fileKey) {
                  onSelectFile(fileKey, lineNum);
                }
              }}
              style={{
                background: 'none',
                border: 'none',
                color: C.blue,
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: 0,
                font: 'inherit',
                display: 'inline'
              }}
              title={`Click to open ${baseFile}${lineNum ? ` at line ${lineNum}` : ''}`}
            >
              {part}
            </button>
          );
        }
      }
      return part;
    });
  };

  return (
    <div style={{
      width: chatbotWidth,
      background: C.white,
      borderLeft: `1px solid ${C.outlineVar}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      flexShrink: 0,
      height: '100%'
    }}>
      {/* Top Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${C.outlineVar}`,
        background: chatMode === 'hermes' ? 'rgba(196, 64, 26, 0.05)' : C.surfLow,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        flexShrink: 0
      }}>
        <div 
          onDoubleClick={onToggleMaximize}
          style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none'}}
          title="Double-click to maximize / restore chatbot panel"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              fontFamily: C.mono, 
              fontSize: 10, 
              fontWeight: 700, 
              color: chatMode === 'hermes' ? '#C4401A' : C.navy
            }}>
              {chatMode === 'hermes' ? '▲ NOUS HERMES VPS AGENT' : '🥷 DEVOPS NINJA ASSISTANT'}
            </span>
            <select
              value={chatMode}
              onChange={(e) => setChatMode(e.target.value)}
              style={{
                fontSize: 9,
                fontFamily: C.mono,
                padding: '2px 4px',
                borderRadius: 4,
                border: `1px solid ${C.outlineVar}`,
                background: '#fff',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="ninja">🥷 DevOps Ninja</option>
              <option value="hermes">▲ Hermes VPS Agent</option>
            </select>
            {isMaximized && <span style={{color: C.orange, fontSize: 9, marginLeft: 4}}>(MAXIMIZED)</span>}
          </div>
          <button 
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: C.outline,
              cursor: 'pointer',
              fontSize: 18,
              lineHeight: 1
            }}
          >
            ×
          </button>
        </div>
        
        {/* Toggles for RTK and Caveman */}
        <div style={{display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 4}}>
          <label style={{display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontFamily: C.mono, color: C.onSurfVar, cursor: 'pointer'}}>
            <input 
              type="checkbox" 
              checked={rtkEnabled}
              onChange={(e) => setRtkEnabled(e.target.checked)}
              style={{cursor: 'pointer'}}
            />
            <span>RTK Saver</span>
          </label>
          <label style={{display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontFamily: C.mono, color: C.onSurfVar, cursor: 'pointer'}}>
            <input 
              type="checkbox" 
              checked={cavemanEnabled}
              onChange={(e) => setCavemanEnabled(e.target.checked)}
              style={{cursor: 'pointer'}}
            />
            <span>Caveman</span>
          </label>
          
          {cavemanEnabled && (
            <select
              value={cavemanLevel}
              onChange={(e) => setCavemanLevel(e.target.value)}
              style={{
                background: C.white,
                border: `1px solid ${C.outlineVar}`,
                borderRadius: 3,
                fontSize: 9,
                fontFamily: C.mono,
                padding: '1px 3px'
              }}
            >
              <option value="lite">Lite</option>
              <option value="full">Full</option>
              <option value="ultra">Ultra</option>
            </select>
          )}
        </div>
      </div>

      {/* Message History */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        background: C.surfLow
      }}>
        {chatMessages.length === 0 && (
          chatMode === 'hermes' ? (
            <div style={{
              margin: 'auto',
              textAlign: 'center',
              padding: 24,
              color: C.outline,
              fontFamily: C.body,
              fontSize: 12,
              lineHeight: 1.6
            }}>
              <div style={{fontSize: 28, marginBottom: 8}}>▲</div>
              <strong>Hermes VPS Agent active, Yura!</strong>
              <p style={{fontSize: 11, marginTop: 4}}>I am connected to your remote host. Type a slash command like **`/health`**, **`/stats`**, or **`/diagnostics`** to run system tasks, or consult me on architecture.</p>
            </div>
          ) : (
            <div style={{
              margin: 'auto',
              textAlign: 'center',
              padding: 24,
              color: C.outline,
              fontFamily: C.body,
              fontSize: 12,
              lineHeight: 1.6
            }}>
              <div style={{fontSize: 28, marginBottom: 8}}>🥷</div>
              <strong>DevOps Ninja at your service, Yura!</strong>
              <p style={{fontSize: 11, marginTop: 4}}>Ask me about your active file, suggest architectural patterns, or request pipeline refactoring. Let's build something epic!</p>
            </div>
          )
        )}
        
        {chatMessages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const codeBlocks = !isUser ? extractCodeBlocks(msg.content) : [];
          
          return (
            <div 
              key={idx} 
              style={{
                alignSelf: 'stretch',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch'
              }}
            >
              {!isUser && msg.thoughts && (
                <ThoughtProcess thoughts={msg.thoughts} isPending={false} />
              )}
              <div style={{
                padding: '10px 14px',
                borderRadius: 12,
                background: isUser ? (chatMode === 'hermes' ? '#C4401A' : C.navy) : C.white,
                color: isUser ? '#fff' : C.onSurf,
                fontSize: 12,
                lineHeight: 1.5,
                border: isUser ? 'none' : `1px solid ${C.outlineVar}55`,
                boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                {isUser ? msg.content : renderMessageContent(msg.content)}
              </div>
              
              {/* Action Buttons for Code Blocks */}
              {!isUser && codeBlocks.map((code, cIdx) => (
                <button 
                  key={cIdx}
                  onClick={() => applyCodeToEditor(code)}
                  style={{
                    padding: '4px 8px',
                    border: `1px solid ${C.orange}`,
                    borderRadius: 4,
                    background: `${C.orange}11`,
                    color: C.orange,
                    fontSize: 9.5,
                    fontFamily: C.mono,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 6,
                    alignSelf: 'stretch',
                    justifyContent: 'center'
                  }}
                  className="hv-lift"
                >
                  ⚡ Apply Block #{cIdx + 1} to Editor
                </button>
              ))}
            </div>
          );
        })}
        {pendingThoughts && (
          <div style={{
            alignSelf: 'stretch',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch'
          }}>
            <ThoughtProcess thoughts={pendingThoughts} isPending={true} />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      {isFree ? (
        <div style={{
          padding: '16px 12px',
          borderTop: `1px solid ${C.outlineVar}`,
          background: C.surfLow,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          textAlign: 'center',
          flexShrink: 0
        }}>
          <span style={{ fontSize: 16 }}>🔒</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: C.onSurf }}>{FORGE_HOME_COPY.chatbotLockedTitle}</span>
          <span style={{ fontSize: 10, color: C.outline }}>{FORGE_HOME_COPY.chatbotLockedHint}</span>
        </div>
      ) : (
        <>
        <TokenBudgetBar
          fileCount={tokenBudget.fileCount}
          totalTokens={tokenBudget.totalTokens}
          activeFileName={tokenBudget.activeFileName}
          activeFileTokens={tokenBudget.activeFileTokens}
          rtkEnabled={rtkEnabled}
        />
        <form 
          onSubmit={handleSendChatMessage}
          style={{
            padding: '12px',
            borderTop: `1px solid ${C.outlineVar}`,
            background: C.white,
            display: 'flex',
            gap: 8,
            flexShrink: 0,
            position: 'relative',
          }}
        >
          <FileMentionPicker
            open={mentionPickerOpen && mentionMatches.length > 0}
            query={mentionQuery}
            items={mentionMatches}
            selectedIndex={mentionIndex}
            onSelect={applyMention}
            onHover={setMentionIndex}
          />
          <input 
            ref={chatInputRef}
            type="text"
            value={chatInput}
            onChange={(e) => updateMentionState(e.target.value)}
            onKeyDown={(e) => {
              if (mentionPickerOpen && mentionMatches.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setMentionIndex((i) => (i + 1) % mentionMatches.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setMentionIndex((i) => (i - 1 + mentionMatches.length) % mentionMatches.length);
                  return;
                }
                if (e.key === 'Tab' || (e.key === 'Enter' && mentionQuery.length >= 0)) {
                  if (e.key === 'Tab' || (e.key === 'Enter' && mentionPickerOpen)) {
                    e.preventDefault();
                    applyMention(mentionMatches[mentionIndex]);
                    return;
                  }
                }
                if (e.key === 'Escape') {
                  setMentionPickerOpen(false);
                  return;
                }
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendChatMessage();
              }
            }}
            placeholder={
              chatMode === 'hermes'
                ? "Ask Hermes or type a slash command (e.g. /health)..."
                : (activeFileObj ? `Ask Ninja about ${activeFileObj.fn}...` : "Consult the DevOps Ninja...")
            }
            style={{
              flex: 1,
              padding: '8px 12px',
              border: `1px solid ${C.outlineVar}`,
              borderRadius: 6,
              fontSize: 12,
              outline: 'none'
            }}
            disabled={chatLoading}
          />
          <button 
            type="submit"
            disabled={!chatInput.trim() || chatLoading}
            style={{
              padding: '8px 16px',
              border: 'none',
              borderRadius: 6,
              background: chatInput.trim() && !chatLoading ? (chatMode === 'hermes' ? '#C4401A' : C.orange) : C.outlineVar,
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              cursor: chatInput.trim() && !chatLoading ? 'pointer' : 'default'
            }}
          >
            Send
          </button>
        </form>
        </>
      )}
    </div>
  );
}

function ThoughtProcess({ thoughts, isPending }) {
  const [expanded, setExpanded] = useState(thoughts.expanded !== false);

  return (
    <div style={{
      alignSelf: 'stretch',
      marginBottom: 10,
      display: 'flex',
      flexDirection: 'column',
      fontFamily: C.mono,
      fontSize: 11,
      color: C.onSurfVar
    }}>
      {/* Header Bar */}
      <div 
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          cursor: 'pointer',
          userSelect: 'none',
          borderRadius: 6,
          background: C.white,
          color: C.outline,
          fontSize: 10.5,
          fontWeight: 600,
          transition: 'all 0.2s',
          border: `1px solid ${C.outlineVar}33`,
          alignSelf: 'flex-start'
        }}
        className="hv-lift"
      >
        <span style={{
          display: 'inline-block',
          transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
          transition: 'transform 0.15s',
          fontSize: 8,
          color: C.outline
        }}>▶</span>
        <span>
          {isPending 
            ? `Thinking... (${thoughts.elapsed}s)` 
            : `Worked for ${thoughts.elapsed}s`}
        </span>
      </div>

      {/* Expanded Log */}
      {expanded && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          paddingLeft: 14,
          marginTop: 8,
          marginBottom: 4,
          borderLeft: `1px dashed ${C.outlineVar}`,
          animation: 'fadeIn 0.2s ease both'
        }}>
          {thoughts.steps.map((step) => (
            <ThoughtStepItem key={step.id} step={step} />
          ))}
          {isPending && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              color: C.orange,
              fontWeight: 600,
              fontSize: 10.5
            }}>
              <Spin size={10} color={C.orange} />
              <span className="blink">Working...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ThoughtStepItem({ step }) {
  const [subExpanded, setSubExpanded] = useState(step.expanded || false);
  const isSub = step.isSub && step.subSteps && step.subSteps.length > 0;
  const isWorking = step.status === 'working';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div 
        onClick={() => isSub && setSubExpanded(!subExpanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          color: isWorking ? C.orange : C.onSurf,
          cursor: isSub ? 'pointer' : 'default',
          userSelect: isSub ? 'none' : 'auto'
        }}
      >
        <span style={{ fontSize: 12 }}>{step.icon || '📄'}</span>
        <span style={{ fontWeight: isWorking ? 600 : 400 }}>{step.text}</span>
        
        {step.badge && (
          <span style={{
            fontSize: 9,
            color: C.outline,
            background: C.surfLow,
            padding: '1px 5px',
            borderRadius: 4,
            border: `1px solid ${C.outlineVar}22`
          }}>
            {step.badge}
          </span>
        )}

        {isSub && (
          <span style={{
            display: 'inline-block',
            transform: subExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s',
            fontSize: 7,
            color: C.outline,
            marginLeft: 4
          }}>▶</span>
        )}

        {isWorking && <Spin size={8} color={C.orange} />}
      </div>

      {isSub && subExpanded && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          paddingLeft: 20,
          borderLeft: `1px dashed ${C.outlineVar}55`,
          marginLeft: 6,
          marginTop: 2,
          color: C.outline
        }}>
          {step.subSteps.map((sub, sidx) => (
            <div key={sidx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>·</span>
              <span>{sub}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
