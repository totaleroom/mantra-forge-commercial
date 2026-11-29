import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import MergePreviewDialog from '../components/MergePreviewDialog';
import PackChangeReviewPanel from '../components/PackChangeReviewPanel';
import FeedbackCard from '../components/FeedbackCard';
import SnapshotTimelineModal from '../components/SnapshotTimelineModal';
import CommandPalette from '../components/Common/CommandPalette';
import { C, FILES_CORE, FMAP } from '../data/configConstants';
import { Store, savePack, syncActivePackToServer, savePackDraft, loadPackDraft, clearPackDraft } from '../lib/storage';
import { loadWorkspaceLayout, saveWorkspaceLayout } from '../lib/workspaceLayout';
import { buildWorkspaceCommands } from '../lib/workspaceCommands';
import { getValidationSummary } from '../lib/validator';
import { getExportReadiness } from '../lib/bootCheck';
import { buildExportReadme, buildExportManifest } from '../lib/exportBundle';
import { getScaffoldFilePath } from '../lib/scaffoldEngine';
import { getApiBase } from '../lib/settingsApi';
import FileTree, { parseFileTree } from '../components/Workspace/FileTree';
import TimelineTree from '../components/Workspace/TimelineTree';
import ResultViewToolbar from '../components/Workspace/ResultViewToolbar';
import ChatbotPanel from '../components/Chatbot/ChatbotPanel';
import ValidatePanel from '../components/Workspace/ValidatePanel';
import ExportPanel from '../components/Workspace/ExportPanel';
import BranchDiffView from '../components/Workspace/BranchDiffView';
import EditorSplitPane from '../components/Workspace/EditorSplitPane';
import { getWorkspaceFileEntries } from '../lib/workspaceFiles';
import { getFlatDevFlagsForUi } from '../lib/devFlags';
import { useTierCapabilities } from '../context/AppSettingsContext';

const SandboxPreview = lazy(() => import('../components/Preview/SandboxPreview'));

// Global CSS styles for transitions — see src/styles/motion.css

const API_BASE = import.meta.env.VITE_API_URL || "";
export default function ResultView({
  pack: initPack,
  cfg,
  onNew,
  onHistory,
  rtkEnabled,
  setRtkEnabled,
  cavemanEnabled,
  setCavemanEnabled,
  cavemanLevel,
  setCavemanLevel,
  session
}) {
  const [pack, setLocalPack] = useState(initPack);
  useEffect(() => setLocalPack(initPack), [initPack]);

  if (!pack) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontFamily: C.body, color: C.onSurfVar }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📦</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: C.navy, marginBottom: 4 }}>No pack loaded</div>
          <div style={{ fontSize: 12, color: C.outline }}>Select a pack from History or generate a new one.</div>
          {onNew && <button onClick={onNew} style={{ marginTop: 16, padding: '8px 20px', background: C.orange, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 12 }}>← Back to Home</button>}
        </div>
      </div>
    );
  }

  return (
    <ResultViewInner
      pack={pack}
      setLocalPack={setLocalPack}
      cfg={cfg}
      onNew={onNew}
      onHistory={onHistory}
      rtkEnabled={rtkEnabled}
      setRtkEnabled={setRtkEnabled}
      cavemanEnabled={cavemanEnabled}
      setCavemanEnabled={setCavemanEnabled}
      cavemanLevel={cavemanLevel}
      setCavemanLevel={setCavemanLevel}
      session={session}
    />
  );
}

function ResultViewInner({
  pack,
  setLocalPack,
  cfg,
  onNew,
  onHistory,
  rtkEnabled,
  setRtkEnabled,
  cavemanEnabled,
  setCavemanEnabled,
  cavemanLevel,
  setCavemanLevel,
  session
}) {
  const { isFreeTier, can, tier } = useTierCapabilities();
  const isFree = isFreeTier;

   // Support branching: Pastikan pack?.files memiliki cabang. Jika flat (lama), migrasi ke branch "main"
  const filesData = pack?.files?.main ? pack.files : { main: pack?.files || {} };
   const branches = Object.keys(filesData);
   
   const [activeBranch, setActiveBranch] = useState(pack?.activeBranch || (branches.includes('main') ? 'main' : branches[0] || 'main'));
   const branchFiles = filesData[activeBranch] || {};
 
   const [activeFile, setActiveFile] = useState(Object.keys(branchFiles)[0] || '');
   const [openTabs, setOpenTabs] = useState(Object.keys(branchFiles)[0] ? [Object.keys(branchFiles)[0]] : []);
   const [copied, setCopied] = useState(false);
   const [isEditing, setIsEditing] = useState(false);
   const [draftContent, setDraftContent] = useState('');
   const [expandedDirs, setExpandedDirs] = useState(new Set(['.agent', '.github', '.github/workflows']));
   const [renderTrigger, setRenderTrigger] = useState(0);

   // Snapshot Time-Travel State
   const [snapshots, setSnapshots] = useState([]);
   const [showTimeline, setShowTimeline] = useState(false);
const [pendingMerge, setPendingMerge] = useState(null);
  const [pendingPackChanges, setPendingPackChanges] = useState(null);

   const exportReadiness = useMemo(
     () => getExportReadiness(branchFiles, pack.validation, pack.meta, pack.meta?.tags || {}),
     [branchFiles, pack.validation, pack.meta],
   );

   const qualityGrade = useMemo(
     () => getValidationSummary(pack.validation || {}),
     [pack.validation],
   );

   useEffect(() => {
     if (!pack?.id) return;
     try {
       const saved = localStorage.getItem(`mantra_snapshots_${pack.id}`);
       if (saved) setSnapshots(JSON.parse(saved));
     } catch (e) {
       console.warn('[Snapshots] Failed to load:', e);
     }
   }, [pack?.id]);

   useEffect(() => {
     if (!pack?.id || snapshots.length === 0) return;
     try {
       localStorage.setItem(`mantra_snapshots_${pack.id}`, JSON.stringify(snapshots));
     } catch (e) {
       console.warn('[Snapshots] Failed to persist:', e);
     }
   }, [snapshots, pack?.id]);

   const takeSnapshot = (label = 'Manual Snapshot') => {
     const newSnap = {
       id: Date.now(),
       timestamp: new Date().toLocaleString(),
       label,
       filesData: JSON.parse(JSON.stringify(filesData))
     };
     setSnapshots(prev => [newSnap, ...prev]);
     // alert('📸 Snapshot taken successfully!');
   };

   const restoreSnapshot = async (snap) => {
     const updatedPack = {
       ...pack,
       files: snap.filesData
     };
     setLocalPack(updatedPack);
     await savePack(updatedPack);
     await syncActivePackToServer(updatedPack);
     setShowTimeline(false);
   };

   // Sync activeBranch when pack changes (e.g. after new generation or history load)
   useEffect(() => {
     if (pack) {
      const fd = pack?.files?.main ? pack.files : { main: pack?.files || {} };
       const b = Object.keys(fd);
       setActiveBranch(pack?.activeBranch || (b.includes('main') ? 'main' : b[0] || 'main'));
     }
   }, [pack]);

    // Register active pack on local MCP server when loaded/changed or branch changes
    useEffect(() => {
      if (pack) {
        syncActivePackToServer(pack);
      }
    }, [pack, activeBranch]);

    // Ensure activeFile is valid for the current activeBranch
    useEffect(() => {
      if (activeBranch && branchFiles && !branchFiles[activeFile]) {
        setActiveFile(Object.keys(branchFiles)[0] || '');
      }
    }, [activeBranch, branchFiles, activeFile]);

    // Auto-expand directory tree when activeFile changes to keep it highlighted and visible
    useEffect(() => {
      if (activeFile) {
        const fileObj = FILES_CORE.find(f => f.key === activeFile);
        if (fileObj && fileObj.fn) {
          const parts = fileObj.fn.split('/');
          if (parts.length > 1) {
            setExpandedDirs(prev => {
              const next = new Set(prev);
              // Add all parent folder paths
              for (let i = 1; i < parts.length; i++) {
                const dirPath = parts.slice(0, i).join('/');
                next.add(dirPath);
              }
              return next;
            });
          }
        }
      }
    }, [activeFile]);
   const [isRenaming, setIsRenaming] = useState(false);
   const [tempProjectName, setTempProjectName] = useState(pack?.meta?.projectName || 'Project');

   // Developer Flags & Console states
   const [consoleCollapsed, setConsoleCollapsed] = useState(false);
   const [devFlags, setDevFlags] = useState(() => getFlatDevFlagsForUi());

   useEffect(() => {
     const handleFlagsChanged = () => setDevFlags(getFlatDevFlagsForUi());
     window.addEventListener('mantra-dev-flags-changed', handleFlagsChanged);
     return () => window.removeEventListener('mantra-dev-flags-changed', handleFlagsChanged);
   }, []);

  useEffect(() => {
    if (pack?.meta?.projectName || pack?.project) {
      setTempProjectName(pack?.meta?.projectName || pack?.project || 'Project');
    }
  }, [pack]);

   const handleRenameProject = async (newName) => {
     const trimmed = newName.trim();
     if (!trimmed || trimmed === pack?.meta?.projectName || trimmed === pack?.project) {
      setTempProjectName(pack?.meta?.projectName || pack?.project || 'Project');
       return;
     }
     const updatedPack = {
       ...pack,
       meta: {
         ...pack.meta,
         projectName: trimmed
       }
     };
     setLocalPack(updatedPack);
     await savePack(updatedPack);
     await syncActivePackToServer(updatedPack);
   };

  // Resizable Panels States — loaded per pack from workspaceLayout
  const [fileTreeWidth, setFileTreeWidth] = useState(240);
  const [previewWidth, setPreviewWidth] = useState(400);
  const [chatbotWidth, setChatbotWidth] = useState(360);
  const [rightPanelMode, setRightPanelMode] = useState('off');
  const [isResizing, setIsResizing] = useState(false);
  const [maximizedPane, setMaximizedPane] = useState(null); // 'editor' | 'chat' | 'preview' | null
  const [targetLine, setTargetLine] = useState(0);
  const [secondaryFile, setSecondaryFile] = useState('');
  const [editorSplitRatio] = useState(0.45);
  const [workspacePaletteOpen, setWorkspacePaletteOpen] = useState(false);
  const [compareBranch, setCompareBranch] = useState('');
  const layoutLoadedForPack = useRef(null);
  const draftSaveTimer = useRef(null);
  const chatMentionRef = useRef(null);

  const showRightPanel = rightPanelMode !== 'off';
  const showPreview = rightPanelMode === 'preview';
  const showChatbot = rightPanelMode === 'chat';

  // Load persisted layout when pack changes
  useEffect(() => {
    if (!pack?.id || layoutLoadedForPack.current === pack.id) return;
    const layout = loadWorkspaceLayout(pack.id);
    setFileTreeWidth(layout.fileTreeWidth);
    setPreviewWidth(layout.previewWidth);
    setChatbotWidth(layout.chatbotWidth);
    const mode = layout.rightPanelMode === 'chat' && isFree ? 'off' : layout.rightPanelMode;
    setRightPanelMode(mode || (isFree ? 'off' : 'chat'));
    setExpandedDirs(new Set(layout.expandedDirs || []));
    if (layout.compareBranch && branches.includes(layout.compareBranch)) {
      setCompareBranch(layout.compareBranch);
    }
    if (layout.secondaryFile) setSecondaryFile(layout.secondaryFile);
    if (layout.maximizedPane) setMaximizedPane(layout.maximizedPane);
    const validTabs = (layout.openTabs || []).filter((k) => branchFiles[k] !== undefined);
    if (validTabs.length > 0) {
      setOpenTabs(validTabs);
      if (layout.activeFile && branchFiles[layout.activeFile] !== undefined) {
        setActiveFile(layout.activeFile);
      } else {
        setActiveFile(validTabs[validTabs.length - 1]);
      }
    }
    layoutLoadedForPack.current = pack.id;
  }, [pack?.id, isFree, branches, branchFiles]);

  // Workspace command palette (scoped Ctrl+K)
  useEffect(() => {
    document.body.dataset.mantraWorkspaceEditor = '1';
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setWorkspacePaletteOpen((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      delete document.body.dataset.mantraWorkspaceEditor;
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  // Persist layout (debounced)
  useEffect(() => {
    if (!pack?.id || layoutLoadedForPack.current !== pack.id) return undefined;
    const t = setTimeout(() => {
      saveWorkspaceLayout(pack.id, {
        fileTreeWidth,
        previewWidth,
        chatbotWidth,
        rightPanelMode,
        expandedDirs: [...expandedDirs],
        openTabs,
        activeFile,
        compareBranch,
        secondaryFile,
        editorSplitRatio,
        maximizedPane,
      });
    }, 400);
    return () => clearTimeout(t);
  }, [pack?.id, fileTreeWidth, previewWidth, chatbotWidth, rightPanelMode, expandedDirs, openTabs, activeFile, compareBranch, secondaryFile, editorSplitRatio, maximizedPane]);

  // Reset targetLine when activeFile changes from outside
  useEffect(() => {
    setTargetLine(0);
  }, [activeFile]);

  // Chatbot Messages State
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hi! I am your Mantra assistant. How can I help you with this project?' }
  ]);

  const compareBranchFiles = filesData[compareBranch] || {};
  const compareContent = compareBranchFiles[activeFile] || '(file not present in this branch)';

  // Feature 4: ZIP and GitHub states
  const [zipping, setZipping] = useState(false);
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectTab, setConnectTab] = useState('cursor');
  const [connectCopied, setConnectCopied] = useState(false);
  const [githubPat, setGithubPat] = useState(() => Store.get('github-pat') || '');
  const [githubRepo, setGithubRepo] = useState(() => Store.get('github-repo') || '');
  const [githubBranch, setGithubBranch] = useState(activeBranch);
  const [githubCommitMsg, setGithubCommitMsg] = useState('feat: update Mantra context files');
  const [pushing, setPushing] = useState(false);
  const [pushLogs, setPushLogs] = useState([]);

  // Sync github branch when active branch changes
  useEffect(() => {
    setGithubBranch(activeBranch);
  }, [activeBranch]);

  const handleSelectFile = (fileKey, lineNumber = 0) => {
    setActiveFile(fileKey);
    setOpenTabs(prev => prev.includes(fileKey) ? prev : [...prev, fileKey]);
    setIsEditing(false);
    setTargetLine(lineNumber);
    
    // Automatically open preview panel if selected file is HTML or Markdown
    const fileObj = FILES_CORE.find(f => f.key === fileKey);
    if (fileObj && (fileObj.fn.endsWith('.html') || fileObj.fn.endsWith('.md') || fileObj.fn.endsWith('.skill.md'))) {
      setRightPanelMode('preview');
    }
  };

  const handleMentionFile = (fileKey, fileName) => {
    if (isFree) {
      setRightPanelMode('chat');
      return;
    }
    setRightPanelMode('chat');
    setMaximizedPane(null);
    const mention = `@${fileName || fileKey} `;
    chatMentionRef.current?.insertMention(mention);
    handleSelectFile(fileKey);
  };

  const handleSelectBranch = useCallback(async (branch) => {
    if (!branch || branch === activeBranch) return;
    const bf = filesData[branch] || {};
    const keys = Object.keys(bf);
    const nextFile = keys[0] || '';
    setActiveBranch(branch);
    setActiveFile(nextFile);
    setOpenTabs(nextFile ? [nextFile] : []);
    setCompareBranch('');
    setSecondaryFile('');
    setIsEditing(false);
    const updatedPack = { ...pack, activeBranch: branch };
    setLocalPack(updatedPack);
    await savePack(updatedPack);
    await syncActivePackToServer(updatedPack);
  }, [activeBranch, filesData, pack, setLocalPack]);

  const handleNavigateToIssue = (fileKey, line = 1) => {
    setRightPanelMode('off');
    setMaximizedPane(null);
    handleSelectFile(fileKey, line);
  };

  const isTabDirty = useCallback((tabKey) => {
    if (!pack?.id) return false;
    const draft = loadPackDraft(pack.id, tabKey);
    return draft != null && draft !== (branchFiles[tabKey] || '');
  }, [pack?.id, branchFiles]);

  const workspaceCommands = useMemo(
    () => buildWorkspaceCommands({
      pack,
      branchFiles,
      activeBranch,
      branches,
      openTabs,
      activeFile,
      isEditing,
      isFree,
      setOpenTabs,
      setRightPanelMode,
      setCompareBranch,
      setIsEditing,
      setSecondaryFile,
      handleSelectFile,
      handleSelectBranch,
      takeSnapshot,
      setShowTimeline,
    }),
    [pack, branchFiles, activeBranch, branches, openTabs, activeFile, isEditing, isFree, handleSelectBranch, takeSnapshot],
  );

  const mentionFileEntries = useMemo(
    () => getWorkspaceFileEntries({ pack, branchFiles, activeBranch }),
    [pack, branchFiles, activeBranch],
  );

  const handleCloseTab = (e, fileKey) => {
    e.stopPropagation();
    setOpenTabs(prev => {
      const next = prev.filter(k => k !== fileKey);
      if (activeFile === fileKey) {
        setActiveFile(next.length > 0 ? next[next.length - 1] : '');
      }
      return next;
    });
  };

  const dlFile = (content, fn) => {
    try {
      const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' })),
        download: fn
      });
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
      }, 200);
    } catch {
      const w = window.open('', '_blank');
      if (w) {
        w.document.write('<pre style="font:12px monospace;padding:20px;white-space:pre-wrap">' + content.replace(/</g, '&lt;') + '</pre>');
        w.document.close();
      }
    }
  };

  const handleDownloadZip = async () => {
    const isTeam = tier === 'team' || tier === 'admin';
    const readiness = getExportReadiness(branchFiles, pack.validation, pack.meta, pack.meta?.tags || {});
    if (!readiness.canExport) {
      const message = `Export readiness check failed:\n${readiness.warnings.join('\n')}`;
      if (isTeam) {
        alert(`${message}\n\nTeam export requires boot + validation + IR consistency. Fix issues in the pack before downloading.`);
        return;
      }
      if (!isFree) {
        const proceed = window.confirm(`${message}\n\nDownload anyway?`);
        if (!proceed) return;
      }
    }
    setZipping(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      
      Object.entries(branchFiles).forEach(([key, content]) => {
        const zipPath = getScaffoldFilePath(key, pack.meta || {}, pack.meta?.tags || {}) || FILES_CORE.find(f => f.key === key)?.fn;
        if (zipPath) {
          zip.file(zipPath, content);
        }
      });

      const mcpBase = getApiBase() || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001');
      zip.file('README.md', buildExportReadme(pack, activeBranch, mcpBase));
      zip.file('EXPORT_MANIFEST.json', buildExportManifest(pack, branchFiles, readiness));

      zip.file(".cursor/mcp.json", JSON.stringify({
        mcpServers: {
          "mantra-forge": {
            url: `${mcpBase.replace(/\/$/, '')}/mcp`,
            headers: {
              Authorization: "Bearer <YOUR_MCP_TOKEN>"
            }
          }
        }
      }, null, 2));
      
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(pack?.meta?.projectName || pack?.project || 'project').toLowerCase().replace(/\s+/g, '-')}-${activeBranch}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('[ZIP Export] Failed:', e);
      alert('Failed to generate ZIP: ' + e.message);
    } finally {
      setZipping(false);
    }
  };

  const handleGithubPush = async () => {
    if (!githubPat.trim() || !githubRepo.trim() || !githubBranch.trim()) {
      alert('Please fill in PAT, Repository, and Branch name.');
      return;
    }
    setPushing(true);
    setPushLogs(['Initiating export to GitHub...']);
    try {
      const token = githubPat.trim();
      const repo = githubRepo.trim();
      const branch = githubBranch.trim();
      
      Store.set('github-pat', token);
      Store.set('github-repo', repo);

      const headers = {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json'
      };

      setPushLogs(p => [...p, `Checking branch refs/heads/${branch}...`]);
      let refRes = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${branch}`, { headers });
      
      let baseCommitSha = '';
      let baseTreeSha = '';
      let isNewBranch = false;

      if (refRes.status === 404) {
        setPushLogs(p => [...p, `Branch '${branch}' not found. Checking default branch...`]);
        const repoInfoRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
        if (!repoInfoRes.ok) throw new Error(`Repo details failed: ${repoInfoRes.statusText}`);
        const repoInfo = await repoInfoRes.json();
        const defaultBranch = repoInfo.default_branch || 'main';

        const defaultRefRes = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${defaultBranch}`, { headers });
        if (!defaultRefRes.ok) {
          throw new Error(`Default branch refs/heads/${defaultBranch} not found. Ensure repository is initialized with at least one file.`);
        }
        const defaultRef = await defaultRefRes.json();
        baseCommitSha = defaultRef.object.sha;
        isNewBranch = true;
        setPushLogs(p => [...p, `Branching off default branch '${defaultBranch}' (${baseCommitSha.substring(0, 7)})...`]);
      } else if (!refRes.ok) {
        throw new Error(`Failed to check branch ref: ${refRes.statusText}`);
      } else {
        const refData = await refRes.json();
        baseCommitSha = refData.object.sha;
        setPushLogs(p => [...p, `Found branch head commit: ${baseCommitSha.substring(0, 7)}`]);
      }

      if (baseCommitSha) {
        const commitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits/${baseCommitSha}`, { headers });
        if (!commitRes.ok) throw new Error(`Failed to retrieve commit: ${commitRes.statusText}`);
        const commitData = await commitRes.json();
        baseTreeSha = commitData.tree.sha;
      }

      setPushLogs(p => [...p, `Preparing file payloads...`]);
      const treeItems = [];
      Object.entries(branchFiles).forEach(([key, content]) => {
        const fileDef = FILES_CORE.find(f => f.key === key);
        if (fileDef) {
          treeItems.push({
            path: fileDef.fn,
            mode: '100644',
            type: 'blob',
            content: content
          });
        }
      });

      setPushLogs(p => [...p, `Creating Git Tree on GitHub...`]);
      const treeBody = {
        tree: treeItems
      };
      if (baseTreeSha) {
        treeBody.base_tree = baseTreeSha;
      }
      
      const treeRes = await fetch(`https://api.github.com/repos/${repo}/git/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify(treeBody)
      });
      if (!treeRes.ok) {
        const errData = await treeRes.json();
        throw new Error(`Create Tree failed: ${errData.message || treeRes.statusText}`);
      }
      const treeData = await treeRes.json();
      const newTreeSha = treeData.sha;
      setPushLogs(p => [...p, `Git Tree created: ${newTreeSha.substring(0, 7)}`]);

      setPushLogs(p => [...p, `Creating commit...`]);
      const commitBody = {
        message: githubCommitMsg,
        tree: newTreeSha
      };
      if (baseCommitSha) {
        commitBody.parents = [baseCommitSha];
      }
      const newCommitRes = await fetch(`https://api.github.com/repos/${repo}/git/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify(commitBody)
      });
      if (!newCommitRes.ok) throw new Error(`Create Commit failed: ${newCommitRes.statusText}`);
      const newCommitData = await newCommitRes.json();
      const newCommitSha = newCommitData.sha;
      setPushLogs(p => [...p, `Commit created: ${newCommitSha.substring(0, 7)}`]);

      if (isNewBranch) {
        setPushLogs(p => [...p, `Creating new branch ref...`]);
        const createRefRes = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ref: `refs/heads/${branch}`,
            sha: newCommitSha
          })
        });
        if (!createRefRes.ok) throw new Error(`Create Branch Ref failed: ${createRefRes.statusText}`);
      } else {
        setPushLogs(p => [...p, `Updating branch ref...`]);
        const updateRefRes = await fetch(`https://api.github.com/repos/${repo}/git/refs/heads/${branch}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            sha: newCommitSha,
            force: true
          })
        });
        if (!updateRefRes.ok) throw new Error(`Update Branch Ref failed: ${updateRefRes.statusText}`);
      }

      setPushLogs(p => [...p, `🎉 SUCCESS! Project files exported successfully to ${repo} (${branch} branch).`]);
      setTimeout(() => setShowGithubModal(false), 2000);
    } catch (e) {
      console.error('[GitHub Export] Failed:', e);
      setPushLogs(p => [...p, `❌ ERROR: ${e.message}`]);
    } finally {
      setPushing(false);
    }
  };

  const f = FMAP[activeFile];
  const content = branchFiles[activeFile] || '(not generated)';

  // Validation data from pack
  const validation = pack.validation || {};
  const activeValidation = validation[activeFile] || null;
  const activeStatus = activeValidation?.status || null;
  const activeChecks = activeValidation?.checks?.filter(c => !c.skipped && !c.valid) || [];

  useEffect(() => {
    setDraftContent(content);
    setIsEditing(false);
  }, [activeFile, activeBranch, content]);

  // Dynamic load marked and mermaid for client-side Live Context Viewer
  useEffect(() => {
    if (showPreview && f?.fn?.endsWith('.md')) {
      if (!window.marked) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/marked/marked.min.js';
        script.onload = () => setRenderTrigger(prev => prev + 1);
        document.head.appendChild(script);
      }
      if (!window.mermaid) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';
        script.onload = () => {
          window.mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'loose' });
          setRenderTrigger(prev => prev + 1);
        };
        document.head.appendChild(script);
      }
    }
  }, [showPreview, activeFile, f]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(isEditing ? draftContent : content);
    } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleDir = (path) => {
    setExpandedDirs(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleSave = async () => {
    const updatedBranchFiles = {
      ...branchFiles,
      [activeFile]: draftContent
    };
    const updatedPack = {
      ...pack,
      files: {
        ...filesData,
        [activeBranch]: updatedBranchFiles
      }
    };
    setLocalPack(updatedPack);
    await savePack(updatedPack);
    await syncActivePackToServer(updatedPack);
    clearPackDraft(pack.id, activeFile);
    setIsEditing(false);
  };

  // Restore dirty draft when opening a file
  useEffect(() => {
    if (!pack?.id || !activeFile || isEditing) return;
    const draft = loadPackDraft(pack.id, activeFile);
    if (draft != null && draft !== (branchFiles[activeFile] || '')) {
      setDraftContent(draft);
      setIsEditing(true);
    }
  }, [pack?.id, activeFile]);

  // Auto-save draft while editing
  useEffect(() => {
    if (!pack?.id || !activeFile || !isEditing) return undefined;
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = setTimeout(() => {
      if (draftContent !== (branchFiles[activeFile] || '')) {
        savePackDraft(pack.id, activeFile, draftContent);
      }
    }, 500);
    return () => {
      if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    };
  }, [pack?.id, activeFile, isEditing, draftContent, branchFiles]);

  const handleScaffoldComplete = async (newFiles) => {
    const updatedBranchFiles = {
      ...branchFiles,
      ...newFiles
    };
    const updatedPack = {
      ...pack,
      files: {
        ...filesData,
        [activeBranch]: updatedBranchFiles
      }
    };
    setLocalPack(updatedPack);
    await savePack(updatedPack);
    await syncActivePackToServer(updatedPack);
    // Auto switch active file to the first newly generated file (e.g. index.html or App.jsx)
    const firstNewFile = Object.keys(newFiles)[0];
    if (firstNewFile) {
      handleSelectFile(firstNewFile);
    }
  };

  const handleProposePackChanges = (newFiles) => {
    if (!newFiles || Object.keys(newFiles).length === 0) return;
    setPendingPackChanges(newFiles);
  };

  const handleApplyPackChanges = async (selectedFiles) => {
    await handleScaffoldComplete(selectedFiles);
    setPendingPackChanges(null);
  };

  // Resizing columns — pointer events (touch + mouse)
  const activeDragRef = useRef(null);
  useEffect(() => {
    return () => {
      const drag = activeDragRef.current;
      if (!drag) return;
      window.removeEventListener('pointermove', drag.onMove);
      window.removeEventListener('pointerup', drag.onUp);
      window.removeEventListener('pointercancel', drag.onUp);
    };
  }, []);

  const bindColumnResize = (e, { getStart, applyDelta }) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const pointerId = e.pointerId;
    const startValue = getStart();
    const handleEl = e.currentTarget;
    handleEl.classList.add('is-resizing');
    handleEl.setPointerCapture?.(pointerId);

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      applyDelta(startValue, moveEvent.clientX - startX);
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      setIsResizing(false);
      handleEl.classList.remove('is-resizing');
      handleEl.releasePointerCapture?.(pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      activeDragRef.current = null;
    };

    activeDragRef.current = { onMove, onUp };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleFileTreeResize = (e) => bindColumnResize(e, {
    getStart: () => fileTreeWidth,
    applyDelta: (start, delta) => setFileTreeWidth(Math.max(150, Math.min(450, start + delta))),
  });

  const handlePreviewResize = (e) => bindColumnResize(e, {
    getStart: () => previewWidth,
    applyDelta: (start, delta) => setPreviewWidth(Math.max(250, Math.min(700, start - delta))),
  });

  const handleChatbotResize = (e) => bindColumnResize(e, {
    getStart: () => chatbotWidth,
    applyDelta: (start, delta) => setChatbotWidth(Math.max(250, Math.min(600, start - delta))),
  });

  const applyCodeToEditor = (code) => {
    // Instead of applying immediately, open merge preview
    const currentContent = isEditing ? draftContent : content;
    const activeFileObj = FMAP[activeFile] || { key: activeFile };
    setPendingMerge({ oldContent: currentContent, newContent: code, fileKey: activeFileObj?.key });
  };

  const virtualTree = parseFileTree(branchFiles, pack.mode, pack.meta?.tags);

  return (
    <div className="result-view-root" data-product-ui style={{fontFamily: C.body, background: C.bg, height: '100%', display: 'flex', flexDirection: 'column'}}>
      {/* Snapshot Timeline Modal */}
      <SnapshotTimelineModal
        snapshots={snapshots}
        isOpen={showTimeline}
        onClose={() => setShowTimeline(false)}
        onRestore={restoreSnapshot}
      />
      {/* Merge Preview Dialog */}
      {pendingMerge && (
        <MergePreviewDialog
          isOpen={!!pendingMerge}
          onClose={() => setPendingMerge(null)}
          oldContent={pendingMerge.oldContent}
          newContent={pendingMerge.newContent}
          onAccept={() => {
            setDraftContent(pendingMerge.newContent);
            setIsEditing(true);
            setPendingMerge(null);
          }}
          onReject={() => setPendingMerge(null)}
        />
      )}

      <PackChangeReviewPanel
        isOpen={!!pendingPackChanges}
        proposedFiles={pendingPackChanges || {}}
        existingFiles={branchFiles}
        onClose={() => setPendingPackChanges(null)}
        onApply={handleApplyPackChanges}
        onReject={() => setPendingPackChanges(null)}
      />


      <ResultViewToolbar
        pack={pack}
        activeBranch={activeBranch}
        isRenaming={isRenaming}
        setIsRenaming={setIsRenaming}
        tempProjectName={tempProjectName}
        setTempProjectName={setTempProjectName}
        handleRenameProject={handleRenameProject}
        snapshots={snapshots}
        setShowTimeline={setShowTimeline}
        takeSnapshot={takeSnapshot}
        copied={copied}
        copy={copy}
        f={f}
        dlFile={dlFile}
        isEditing={isEditing}
        draftContent={draftContent}
        content={content}
        exportReadiness={exportReadiness}
        qualityGrade={qualityGrade}
        zipping={zipping}
        handleDownloadZip={handleDownloadZip}
        setShowGithubModal={setShowGithubModal}
        setShowConnectModal={setShowConnectModal}
        rightPanelMode={rightPanelMode}
        setRightPanelMode={setRightPanelMode}
        onHistory={onHistory}
        onNew={onNew}
      />

      <div className="result-view-columns">
        {/* Sidebar (File Tree + Branch Selector) */}
        <div
          className="result-view-sidebar"
          style={{
            width: fileTreeWidth,
            background: C.white,
            borderRight: `1px solid ${C.outlineVar}`,
            display: maximizedPane ? 'none' : 'flex',
            flexDirection: 'column',
            flexShrink: 0,
          }}
        >
          
          <div className="result-file-tree-label product-label" style={{padding: '10px 12px 5px', marginBottom: 0}}>IDE File Tree</div>

          {branches.length > 1 && (
            <TimelineTree
              branches={branches}
              activeBranch={activeBranch}
              filesData={filesData}
              onSelectBranch={handleSelectBranch}
            />
          )}
          
          {/* Render Virtual File Tree Explorer */}
          <div style={{flex: 1, overflowY: 'auto', padding: '4px 10px'}}>
            <FileTree
              virtualTree={virtualTree}
              activeFile={activeFile}
              expandedDirs={expandedDirs}
              onToggleDir={handleToggleDir}
              onSelectFile={handleSelectFile}
              onMentionFile={isFree ? undefined : handleMentionFile}
              validation={validation}
            />
          </div>

          <div style={{padding: '10px 12px', borderTop: `1px solid ${C.outlineVar}`}}>
            <div style={{fontFamily: C.mono, fontSize: 8, color: C.outline, marginBottom: 4}}>{Object.keys(branchFiles).length} files in branch</div>
          </div>
        </div>

        {/* Resizer Bar 1: Between File Tree and Editor */}
        {!maximizedPane && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize file tree"
            onPointerDown={handleFileTreeResize}
            className={`result-resize-handle ui-resize-handle--col${isResizing ? ' is-resizing' : ''}`}
            style={{
              background: isResizing ? `${C.orange}22` : 'transparent',
              borderLeft: `1px solid ${C.outlineVar}`,
              zIndex: 10,
            }}
          />
        )}

        {/* Code Editor Panel */}
        <div
          className="result-view-editor-panel"
          style={{
            display: (maximizedPane && maximizedPane !== 'editor') ? 'none' : 'flex',
            background: C.white,
          }}
        >
          {openTabs.length > 0 && (
            <div style={{ display: 'flex', background: C.surfLow, borderBottom: `1px solid ${C.outlineVar}`, overflowX: 'auto', flexShrink: 0 }}>
              {openTabs.map(tabKey => {
                const isActive = activeFile === tabKey;
                const tFile = FILES_CORE.find(fx => fx.key === tabKey);
                const dirty = isTabDirty(tabKey);
                return (
                  <div 
                    key={tabKey}
                    onClick={() => handleSelectFile(tabKey)}
                    style={{
                      padding: '8px 16px',
                      background: isActive ? C.white : 'transparent',
                      borderRight: `1px solid ${C.outlineVar}33`,
                      borderTop: `2px solid ${isActive ? C.navy : 'transparent'}`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 120,
                      maxWidth: 200
                    }}
                  >
                    {dirty && (
                      <span title="Unsaved draft" style={{ width: 6, height: 6, borderRadius: '50%', background: C.orange, flexShrink: 0 }} />
                    )}
                    <span style={{ fontFamily: C.mono, fontSize: 11, color: isActive ? C.navy : C.outline, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                      {tFile ? tFile.fn : tabKey}
                    </span>
                    <button
                      type="button"
                      className="result-tab-close tap-target"
                      aria-label={`Close ${tFile ? tFile.fn : tabKey}`}
                      onClick={(e) => handleCloseTab(e, tabKey)}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {openTabs.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: C.surf }}>
              <div className="motion-pulse" style={{ fontSize: 72, opacity: 0.3, marginBottom: 16 }}>✨</div>
              <h3 style={{ fontFamily: C.head, color: C.outline, fontSize: 24, margin: 0 }}>Pack Editor</h3>
              <p style={{ color: C.outlineVar, fontSize: 14, marginTop: 8 }}>Select a file from the tree to open it in a tab.</p>
            </div>
          ) : (
            <>
              <div 
                onDoubleClick={() => setMaximizedPane(maximizedPane === 'editor' ? null : 'editor')}
            style={{padding: '7px 16px', borderBottom: `1px solid ${C.outlineVar}`, background: C.white, display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, cursor: 'pointer', userSelect: 'none'}}
            title="Double-click to maximize / restore editor"
          >
            <span style={{fontFamily: C.mono, fontSize: 10, fontWeight: 700, color: f?.color || C.onSurfVar}}>{f?.type}</span>
            {/* Validation Status Dot */}
            {activeStatus && (
              <span title={
                activeStatus === 'pass' ? 'All checks passed' :
                activeStatus === 'warn' ? 'Minor warnings detected' :
                'Validation issues found'
              } style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: activeStatus === 'pass' ? '#34A853' : activeStatus === 'warn' ? '#FBBC05' : '#EA4335',
                display: 'inline-block',
                boxShadow: activeStatus !== 'pass' ? `0 0 4px ${activeStatus === 'warn' ? '#FBBC05' : '#EA4335'}88` : 'none',
                flexShrink: 0
              }} />
            )}
            <span style={{color: C.outlineVar, fontSize: 12}}>›</span>
            <span style={{fontFamily: C.mono, fontSize: 11, fontWeight: 700, color: C.navy}}>{f?.fn}</span>
            {maximizedPane === 'editor' && (
              <span style={{color: C.orange, fontSize: 9, fontWeight: 700, marginLeft: 8}}>(MAXIMIZED)</span>
            )}

            {/* Compare Branch Selector */}
            {branches.length > 1 && (
              <div style={{display: 'flex', alignItems: 'center', gap: 6, marginLeft: 16}}>
                <span style={{fontFamily: C.mono, fontSize: 8, color: C.outline, fontWeight: 700}}>COMPARE WITH:</span>
                <select
                  value={compareBranch}
                  onChange={(e) => setCompareBranch(e.target.value)}
                  style={{
                    background: C.surf,
                    border: `1px solid ${C.outlineVar}`,
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontSize: 10,
                    fontFamily: C.body,
                    color: C.onSurf,
                    outline: 'none'
                  }}
                >
                  <option value="">(None)</option>
                  {branches.filter(b => b !== activeBranch).map(b => (
                    <option key={b} value={b}>🌿 {b}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="result-editor-actions">
              {!isEditing ? (
                isFree ? (
                  <button type="button" className="product-btn" disabled>🔒 Edit (Team)</button>
                ) : (
                  <button type="button" className="product-btn" onClick={() => setIsEditing(true)}>✎ Edit</button>
                )
              ) : (
                <>
                  <button type="button" className="product-btn" onClick={() => {setIsEditing(false); setDraftContent(content);}}>Cancel</button>
                  <button type="button" className="product-btn product-btn--primary" onClick={handleSave}>✓ Save</button>
                </>
              )}
              <div style={{display: 'flex', gap: 12, fontFamily: C.mono, fontSize: 9, color: C.outline}}>
                <span>{(isEditing ? draftContent : content).length.toLocaleString()} chars</span>
                <span>{(isEditing ? draftContent : content).split('\n').length} lines</span>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div style={{flex: 1, overflow: 'auto', background: isEditing ? '#1e1e1e' : C.surfLow, position: 'relative'}}>
            {/* Validation Warning Banner */}
            {activeChecks.length > 0 && !isEditing && !(devFlags.bypassValidationWarnings && activeStatus === 'warn') && (
              <div style={{
                background: activeStatus === 'fail' ? '#FEF2F2' : '#FFFBEB',
                borderBottom: `1px solid ${activeStatus === 'fail' ? '#EA433533' : '#FBBC0533'}`,
                padding: '8px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4
              }}>
                <div style={{fontFamily: C.head, fontSize: 11, fontWeight: 700, color: activeStatus === 'fail' ? '#DC2626' : '#D97706'}}>
                  {activeStatus === 'fail' ? '⚠ Validation Issues' : '⚡ Validation Warnings'}
                </div>
                {activeChecks.map((check) => (
                  <div key={check.name} style={{fontFamily: C.mono, fontSize: 9, color: '#6B7280', display: 'flex', gap: 6, alignItems: 'baseline'}}>
                    <span style={{color: '#EF4444', flexShrink: 0}}>✗</span>
                    <span><strong>{check.name}:</strong> {check.detail}</span>
                  </div>
                ))}
              </div>
            )}
            {compareBranch ? (
              <BranchDiffView
                leftLabel={compareBranch}
                rightLabel={activeBranch}
                leftText={compareContent}
                rightText={isEditing ? draftContent : content}
              />
            ) : (
              <EditorSplitPane
                primaryKey={activeFile}
                secondaryKey={secondaryFile && secondaryFile !== activeFile ? secondaryFile : ''}
                primaryContent={content}
                secondaryContent={secondaryFile ? (branchFiles[secondaryFile] || '') : ''}
                isEditing={isEditing}
                draftContent={draftContent}
                onDraftChange={setDraftContent}
                targetLine={targetLine}
                splitRatio={editorSplitRatio}
                onCloseSecondary={() => setSecondaryFile('')}
              />
            )}
          </div>
            </>
          )}

          {/* Developer Diagnostics Console Drawer */}
          {devFlags.showDebugLogs && (
            <div style={{
              borderTop: `1px solid ${C.outlineVar}`,
              background: '#121212',
              color: '#d4d4d4',
              fontFamily: C.mono,
              fontSize: 11,
              display: 'flex',
              flexDirection: 'column',
              maxHeight: consoleCollapsed ? 32 : 180,
              height: consoleCollapsed ? 32 : 180,
              transition: 'all 0.2s ease-in-out',
              flexShrink: 0
            }}>
              {/* Header Bar */}
              <div 
                onClick={() => setConsoleCollapsed(!consoleCollapsed)}
                style={{
                  background: '#1e1e1e',
                  padding: '6px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  userSelect: 'none',
                  borderBottom: consoleCollapsed ? 'none' : `1px solid ${C.outlineVar}33`
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: C.orange}}>
                  <span>🚩 Diagnostics & Debug Logs Console</span>
                  <span style={{
                    fontSize: 8.5,
                    background: C.green,
                    color: '#fff',
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontWeight: 700,
                    fontFamily: C.mono
                  }}>
                    LIVE DEBUGLOGS
                  </span>
                </div>
                <div style={{fontSize: 10, color: C.outline}}>
                  {consoleCollapsed ? '[+] Expand Logs' : '[-] Collapse Logs'}
                </div>
              </div>

              {/* Logs Content Area */}
              {!consoleCollapsed && (
                <div style={{display: 'flex', flex: 1, minHeight: 0}}>
                  {/* Left Column: Metrics Grid */}
                  <div style={{
                    width: 280,
                    borderRight: `1px solid ${C.outlineVar}33`,
                    padding: 12,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 8,
                    background: '#151515',
                    flexShrink: 0
                  }}>
                    <div style={{background: '#1e1e1e', padding: '6px 10px', borderRadius: 6, border: '1px solid #2d2d2d', minWidth: 0}}>
                      <div style={{fontSize: 8, color: C.outline}}>GIT BRANCH</div>
                      <div style={{fontSize: 10, fontWeight: 700, color: '#4285F4', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}} title={activeBranch}>
                        ⎇ {activeBranch}
                      </div>
                    </div>
                    <div style={{background: '#1e1e1e', padding: '6px 10px', borderRadius: 6, border: '1px solid #2d2d2d', minWidth: 0}}>
                      <div style={{fontSize: 8, color: C.outline}}>FILE DETAILS</div>
                      <div style={{fontSize: 10, fontWeight: 700, color: '#34A853', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                        {(isEditing ? draftContent : content).length.toLocaleString()} chars
                      </div>
                    </div>
                    <div style={{background: '#1e1e1e', padding: '6px 10px', borderRadius: 6, border: '1px solid #2d2d2d', minWidth: 0}}>
                      <div style={{fontSize: 8, color: C.outline}}>MCP CONTEXT</div>
                      <div style={{fontSize: 10, fontWeight: 700, color: '#FBBC05', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                        Active (Port 3000)
                      </div>
                    </div>
                    <div style={{background: '#1e1e1e', padding: '6px 10px', borderRadius: 6, border: '1px solid #2d2d2d', minWidth: 0}}>
                      <div style={{fontSize: 8, color: C.outline}}>PROMPT RULES</div>
                      <div style={{fontSize: 10, fontWeight: 700, color: '#E254FF', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                        +{devFlags.additionalPersonaRules?.length || 0} custom chars
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Console Screen */}
                  <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '8px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    background: '#0F0F0F',
                    textAlign: 'left'
                  }}>
                    {(() => {
                      const logs = [];
                      logs.push(`[info] [${new Date().toLocaleTimeString()}] Diagnostics session active.`);
                      logs.push(`[info] Subscription tier: ${String(tier || 'free').toUpperCase()}`);
                      logs.push(`[branch] Active Git Branch: refs/heads/${activeBranch}`);
                      if (f) {
                        logs.push(`[file] Active File: ${f.fn} (${(isEditing ? draftContent : content).length} chars, ${(isEditing ? draftContent : content).split('\n').length} lines)`);
                      }
                      logs.push(`[sync] MCP Server Status: Active at ${API_BASE || window.location.origin}/api/mcp`);
                      logs.push(`[sync] Auto-sync: ${devFlags.autoMcpSync !== false ? 'ENABLED' : 'DISABLED'}`);
                      logs.push(`[prompt] Base rules payload: 4,058 chars`);
                      logs.push(`[prompt] Custom persona rules: ${devFlags.additionalPersonaRules?.length || 0} chars injected`);
                      logs.push(`[compress] RTK compression status: ${rtkEnabled ? 'ACTIVE' : 'INACTIVE'}`);
                      logs.push(`[caveman] Caveman terseness mode: ${cavemanEnabled ? `ACTIVE (${cavemanLevel})` : 'INACTIVE'}`);
                      if (pack.validation) {
                        const summary = getValidationSummary(pack.validation);
                        logs.push(`[validation] Results: ${summary.passed} passed, ${summary.warned} warnings, ${summary.failed} failures`);
                        if (devFlags.bypassValidationWarnings) {
                          logs.push(`[validation] Warning banners status: BYPASSED by Admin Override`);
                        }
                      }
                      return logs;
                    })().map((logMsg, i) => {
                      let color = '#d4d4d4';
                      if (logMsg.includes('[error]')) color = '#EA4335';
                      else if (logMsg.includes('[sync]')) color = '#FBBC05';
                      else if (logMsg.includes('[branch]')) color = '#4285F4';
                      else if (logMsg.includes('[file]')) color = '#34A853';
                      else if (logMsg.includes('[prompt]')) color = '#E254FF';
                      else if (logMsg.includes('[validation]')) color = '#7B61FF';
                      
                      return (
                        <div key={i} style={{color, fontFamily: C.mono, fontSize: 10, lineHeight: 1.4, whiteSpace: 'pre-wrap'}}>
                          {logMsg}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Resizer: editor ↔ right auxiliary panel */}
        {showRightPanel && !maximizedPane && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize side panel"
            onPointerDown={rightPanelMode === 'preview' ? handlePreviewResize : handleChatbotResize}
            className={`result-resize-handle ui-resize-handle--col${isResizing ? ' is-resizing' : ''}`}
            style={{
              background: isResizing ? `${C.orange}22` : 'transparent',
              borderLeft: `1px solid ${C.outlineVar}`,
              zIndex: 10,
            }}
          />
        )}

        {/* Live Preview Panel */}
        {showPreview && (maximizedPane ? maximizedPane === 'preview' : true) && (
          <Suspense fallback={<div style={{ width: previewWidth, padding: 16, fontSize: 11, color: '#888' }}>Loading preview…</div>}>
            <SandboxPreview
              activeFileObj={f}
              content={isEditing ? draftContent : content}
              branchFiles={branchFiles}
              packMeta={pack.meta || {}}
              previewWidth={maximizedPane === 'preview' ? '100%' : previewWidth}
              isResizing={isResizing}
              onClose={() => { setRightPanelMode('off'); if (maximizedPane === 'preview') setMaximizedPane(null); }}
              isMaximized={maximizedPane === 'preview'}
              onToggleMaximize={() => setMaximizedPane(maximizedPane === 'preview' ? null : 'preview')}
            />
          </Suspense>
        )}

        {rightPanelMode === 'validate' && (maximizedPane ? maximizedPane === 'validate' : true) && (
          <div style={{ width: maximizedPane === 'validate' ? '100%' : chatbotWidth, flexShrink: 0, display: 'flex', minWidth: 0 }}>
            <ValidatePanel
              validation={validation}
              exportReadiness={exportReadiness}
              qualityGrade={qualityGrade}
              onNavigateToIssue={handleNavigateToIssue}
              onClose={() => { setRightPanelMode('off'); if (maximizedPane === 'validate') setMaximizedPane(null); }}
              isMaximized={maximizedPane === 'validate'}
              onToggleMaximize={() => setMaximizedPane(maximizedPane === 'validate' ? null : 'validate')}
            />
            {session?.user && (
              <div style={{ padding: 12, borderTop: `1px solid ${C.outlineVar}`, background: C.white }}>
                <FeedbackCard
                  projectName={pack?.meta?.projectName || 'Pack'}
                  fileKey={activeFile || 'pack'}
                  defaultSource="post_edit"
                  compact
                />
              </div>
            )}
          </div>
        )}

        {rightPanelMode === 'export' && (maximizedPane ? maximizedPane === 'export' : true) && (
          <div style={{ width: maximizedPane === 'export' ? '100%' : chatbotWidth, flexShrink: 0, display: 'flex', minWidth: 0 }}>
            <ExportPanel
              exportReadiness={exportReadiness}
              qualityGrade={qualityGrade}
              zipping={zipping}
              onDownloadZip={handleDownloadZip}
              onOpenGithub={() => setShowGithubModal(true)}
              onOpenConnect={() => setShowConnectModal(true)}
              onClose={() => { setRightPanelMode('off'); if (maximizedPane === 'export') setMaximizedPane(null); }}
              isMaximized={maximizedPane === 'export'}
              onToggleMaximize={() => setMaximizedPane(maximizedPane === 'export' ? null : 'export')}
            />
          </div>
        )}

        {showChatbot && (maximizedPane ? maximizedPane === 'chat' : true) && (
          <ChatbotPanel
            chatbotWidth={maximizedPane === 'chat' ? '100%' : chatbotWidth}
            showChatbot={showChatbot}
            onClose={() => { setRightPanelMode('off'); if (maximizedPane === 'chat') setMaximizedPane(null); }}
            pack={pack}
            branchFiles={branchFiles}
            activeBranch={activeBranch}
            activeFileObj={f}
            isEditing={isEditing}
            draftContent={draftContent}
            content={content}
            cfg={cfg}
            rtkEnabled={rtkEnabled}
            setRtkEnabled={setRtkEnabled}
            cavemanEnabled={cavemanEnabled}
            setCavemanEnabled={setCavemanEnabled}
            cavemanLevel={cavemanLevel}
            setCavemanLevel={setCavemanLevel}
            chatMessages={chatMessages}
            setChatMessages={setChatMessages}
            applyCodeToEditor={applyCodeToEditor}
            onSelectFile={handleSelectFile}
            isMaximized={maximizedPane === 'chat'}
            onToggleMaximize={() => setMaximizedPane(maximizedPane === 'chat' ? null : 'chat')}
            isFree={isFree}
            onProposePackChanges={handleProposePackChanges}
            mentionInsertRef={chatMentionRef}
            mentionFileEntries={mentionFileEntries}
          />
        )}
      </div>

      {/* GitHub Export Modal */}
      {showGithubModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          fontFamily: C.body
        }}>
          <div style={{
            background: C.white,
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 12,
            width: '90%',
            maxWidth: 500,
            boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }} className="fu">
            <div style={{background: C.navy, padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h3 style={{color: '#fff', fontSize: 16, fontWeight: 600}}>🚀 Export to GitHub</h3>
              <button onClick={() => !pushing && setShowGithubModal(false)} style={{background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer'}}>×</button>
            </div>
            <div style={{padding: 20, display: 'flex', flexDirection: 'column', gap: 14}}>
              <div>
                <label style={{display: 'block', fontSize: 11, fontWeight: 700, color: C.onSurfVar, marginBottom: 4, fontFamily: C.mono}}>GITHUB PERSONAL ACCESS TOKEN (PAT)</label>
                <input 
                  type="password" 
                  value={githubPat} 
                  onChange={e => setGithubPat(e.target.value)} 
                  placeholder="ghp_..." 
                  style={{width: '100%', padding: '8px 10px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, fontSize: 12, outline: 'none'}}
                />
                <span style={{fontSize: 9, color: C.outline, marginTop: 2, display: 'block'}}>Required scopes: `repo` (or fine-grained write contents).</span>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12}}>
                <div>
                  <label style={{display: 'block', fontSize: 11, fontWeight: 700, color: C.onSurfVar, marginBottom: 4, fontFamily: C.mono}}>REPOSITORY</label>
                  <input 
                    type="text" 
                    value={githubRepo} 
                    onChange={e => setGithubRepo(e.target.value)} 
                    placeholder="username/repository" 
                    style={{width: '100%', padding: '8px 10px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, fontSize: 12, outline: 'none'}}
                  />
                </div>
                <div>
                  <label style={{display: 'block', fontSize: 11, fontWeight: 700, color: C.onSurfVar, marginBottom: 4, fontFamily: C.mono}}>BRANCH NAME</label>
                  <input 
                    type="text" 
                    value={githubBranch} 
                    onChange={e => setGithubBranch(e.target.value)} 
                    placeholder="main" 
                    style={{width: '100%', padding: '8px 10px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, fontSize: 12, outline: 'none'}}
                  />
                </div>
              </div>
              <div>
                <label style={{display: 'block', fontSize: 11, fontWeight: 700, color: C.onSurfVar, marginBottom: 4, fontFamily: C.mono}}>COMMIT MESSAGE</label>
                <input 
                  type="text" 
                  value={githubCommitMsg} 
                  onChange={e => setGithubCommitMsg(e.target.value)} 
                  style={{width: '100%', padding: '8px 10px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, fontSize: 12, outline: 'none'}}
                />
              </div>
              {pushLogs.length > 0 && (
                <div style={{
                  background: C.surfLow, 
                  border: `1px solid ${C.outlineVar}33`, 
                  borderRadius: 6, 
                  padding: '10px 12px', 
                  maxHeight: 120, 
                  overflowY: 'auto',
                  fontFamily: C.mono,
                  fontSize: 10,
                  color: C.onSurfVar
                }}>
                  {pushLogs.map((log, idx) => (
                    <div key={idx} style={{marginBottom: 4}}>{log}</div>
                  ))}
                </div>
              )}
              <div style={{display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10}}>
                <button onClick={() => setShowGithubModal(false)} disabled={pushing} style={{padding: '8px 18px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, background: C.white, cursor: 'pointer', fontSize: 12, fontFamily: C.body}}>Cancel</button>
                <button onClick={handleGithubPush} disabled={pushing} style={{padding: '8px 18px', border: 'none', borderRadius: 6, background: C.orange, color: '#fff', cursor: 'pointer', fontSize: 12, fontFamily: C.body, fontWeight: 600}}>
                  {pushing ? 'Pushing...' : 'Push Files'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect to IDE Modal */}
      {showConnectModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(0,0,0,0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          fontFamily: C.body
        }}>
          <div style={{
            background: C.white,
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 12,
            width: '90%',
            maxWidth: 550,
            boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }} className="fu">
            <div style={{background: C.navy, padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h3 style={{color: '#fff', fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8}}>
                <span>🔌 Connect to Agentic IDEs (MCP Server)</span>
              </h3>
              <button onClick={() => setShowConnectModal(false)} style={{background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer'}}>×</button>
            </div>
            
            <div style={{padding: 20, display: 'flex', flexDirection: 'column', gap: 16}}>
              {/* Server Status Status Bar */}
              <div style={{
                background: 'rgba(52, 168, 83, 0.08)',
                border: `1px solid rgba(52, 168, 83, 0.25)`,
                borderRadius: 8,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 12,
                color: C.green,
                fontWeight: 500
              }}>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%', background: '#34A853',
                  boxShadow: '0 0 8px #34A853', display: 'inline-block'
                }}></span>
                <span>Local MCP Server is Active at <code>{API_BASE || window.location.origin}/api/mcp</code></span>
              </div>
              
              <div style={{fontSize: 12, color: C.onSurfVar, lineHeight: 1.5}}>
                Mantra Forge acts as a persistent local context server. You can feed your active context files directly to your IDE agents in real-time.
              </div>

              {/* IDE Selector Tabs */}
              <div style={{
                display: 'flex',
                borderBottom: `1px solid ${C.outlineVar}`,
                gap: 4
              }}>
                {['cursor', 'windsurf', 'claude'].map((tab) => {
                  const label = tab === 'cursor' ? 'Cursor' : tab === 'windsurf' ? 'Windsurf' : 'Claude Code';
                  const active = connectTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setConnectTab(tab)}
                      style={{
                        padding: '8px 16px',
                        border: 'none',
                        borderBottom: active ? `2px solid ${C.navy}` : '2px solid transparent',
                        background: 'none',
                        cursor: 'pointer',
                        fontWeight: active ? 600 : 500,
                        color: active ? C.navy : C.onSurfVar,
                        fontSize: 12,
                        fontFamily: C.body,
                        transition: 'all 0.15s'
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Contents */}
              <div style={{minHeight: 180, display: 'flex', flexDirection: 'column', gap: 12}}>
                {connectTab === 'cursor' && (
                  <div style={{fontSize: 12, display: 'flex', flexDirection: 'column', gap: 10}}>
                    <p style={{lineHeight: 1.5}}>
                      Cursor connects to Mantra Forge via Streamable HTTP (/mcp) with your personal MCP token:
                    </p>
                    <div style={{background: C.surfLow, padding: 12, borderRadius: 6, border: `1px solid ${C.outlineVar}22`}}>
                      <strong style={{color: C.navy, display: 'block', marginBottom: 4}}>Option A: Streamable HTTP Endpoint</strong>
                      Add to <code>.cursor/mcp.json</code>:
                      <ul style={{paddingLeft: 20, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2}}>
                        <li><strong>Name:</strong> <code>mantra-forge</code></li>
                        <li><strong>URL:</strong> <code>{(API_BASE || window.location.origin).replace(/\/$/, '')}/mcp</code></li>
                        <li><strong>Header:</strong> <code>Authorization: Bearer &lt;YOUR_MCP_TOKEN&gt;</code></li>
                      </ul>
                    </div>
                    <div style={{background: C.surfLow, padding: 12, borderRadius: 6, border: `1px solid ${C.outlineVar}22`, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                      <div>
                        <strong style={{color: C.navy, display: 'block', marginBottom: 4}}>Option B: One-Click Config File</strong>
                        Save <code>.cursor/mcp.json</code> directly to your project root.
                      </div>
                      <button 
                        onClick={() => {
                          const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
                            mcpServers: {
                              "mantra-forge": {
                                url: `${(API_BASE || window.location.origin).replace(/\/$/, '')}/mcp`,
                                headers: {
                                  Authorization: "Bearer <YOUR_MCP_TOKEN>"
                                }
                              }
                            }
                          }, null, 2));
                          const dlAnchorElem = document.createElement('a');
                          dlAnchorElem.setAttribute("href", dataStr);
                          dlAnchorElem.setAttribute("download", "mcp.json");
                          dlAnchorElem.click();
                        }}
                        style={{
                          padding: '6px 12px', border: 'none', borderRadius: 6,
                          background: C.navy, color: '#fff', fontSize: 11, cursor: 'pointer', fontWeight: 600
                        }}
                      >
                        Download
                      </button>
                    </div>
                  </div>
                )}

                {connectTab === 'windsurf' && (
                  <div style={{fontSize: 12, display: 'flex', flexDirection: 'column', gap: 10}}>
                    <p style={{lineHeight: 1.5}}>
                      Windsurf supports Streamable HTTP (/mcp). Add to <code>~/.codeium/windsurf/mcp_config.json</code>:
                    </p>
                    <div style={{background: C.surfLow, padding: 12, borderRadius: 6, border: `1px solid ${C.outlineVar}22`}}>
                      <strong style={{color: C.navy, display: 'block', marginBottom: 4}}>Configure in Windsurf IDE</strong>
                      <ul style={{paddingLeft: 20, marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2}}>
                        <li><strong>Name:</strong> <code>mantra-forge</code></li>
                        <li><strong>serverUrl:</strong> <code>{(API_BASE || window.location.origin).replace(/\/$/, '')}/mcp</code></li>
                        <li><strong>Header:</strong> <code>Authorization: Bearer &lt;YOUR_MCP_TOKEN&gt;</code></li>
                      </ul>
                    </div>
                  </div>
                )}

                {connectTab === 'claude' && (
                  <div style={{fontSize: 12, display: 'flex', flexDirection: 'column', gap: 10}}>
                    <p style={{lineHeight: 1.5}}>
                      Claude Code runs in your terminal. Register Mantra Forge via Streamable HTTP:
                    </p>
                    <div style={{background: C.surfLow, padding: 12, borderRadius: 6, border: `1px solid ${C.outlineVar}22`}}>
                      <strong style={{color: C.navy, display: 'block', marginBottom: 4}}>Run in your terminal</strong>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 8, marginTop: 6,
                        background: C.white, border: `1px solid ${C.outlineVar}`, borderRadius: 6, padding: '6px 10px'
                      }}>
                        <code style={{flex: 1, color: C.orange, fontSize: 11}}>
                          claude mcp add --transport http mantra-forge {(API_BASE || window.location.origin).replace(/\/$/, '')}/mcp --header &quot;Authorization: Bearer &lt;YOUR_MCP_TOKEN&gt;&quot;
                        </code>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(`claude mcp add --transport http mantra-forge ${(API_BASE || window.location.origin).replace(/\/$/, '')}/mcp --header "Authorization: Bearer <YOUR_MCP_TOKEN>"`);
                            setConnectCopied(true);
                            setTimeout(() => setConnectCopied(false), 2000);
                          }}
                          style={{
                            padding: '4px 8px', border: `1px solid ${C.outlineVar}`, borderRadius: 4,
                            background: C.white, cursor: 'pointer', fontSize: 10, color: C.onSurfVar
                          }}
                        >
                          {connectCopied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div style={{display: 'flex', gap: 10, justifyContent: 'flex-end', borderTop: `1px solid ${C.outlineVar}44`, paddingTop: 14, marginTop: 10}}>
                <button 
                  onClick={() => setShowConnectModal(false)} 
                  style={{
                    padding: '8px 18px', border: `1px solid ${C.outlineVar}`, borderRadius: 6,
                    background: C.white, cursor: 'pointer', fontSize: 12, fontFamily: C.body, fontWeight: 500
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        isOpen={workspacePaletteOpen}
        onClose={() => setWorkspacePaletteOpen(false)}
        commands={workspaceCommands}
      />
    </div>
  );
}
