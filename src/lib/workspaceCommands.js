import { FILES_CORE } from '../data/configConstants';
import { getWorkspaceFileEntries } from './workspaceFiles';

/**
 * Build workspace-scoped command palette entries for ResultView.
 */
export function buildWorkspaceCommands(ctx) {
  const {
    pack,
    branchFiles,
    activeBranch,
    branches,
    openTabs,
    isEditing,
    isFree,
    setOpenTabs,
    setRightPanelMode,
    setCompareBranch,
    setIsEditing,
    setSecondaryFile,
    handleSelectFile,
    takeSnapshot,
    setShowTimeline,
  } = ctx;

  const fileEntries = getWorkspaceFileEntries({ pack, branchFiles, activeBranch });
  const cmds = [];

  fileEntries.forEach((entry) => {
    cmds.push({
      id: `file-${entry.key}`,
      name: `Open ${entry.path}`,
      description: `Branch ${activeBranch}`,
      icon: '📄',
      group: 'files',
      action: () => handleSelectFile(entry.key),
    });
  });

  branches.forEach((b) => {
    if (b === activeBranch) return;
    cmds.push({
      id: `branch-${b}`,
      name: `Switch to branch ${b}`,
      description: 'Prompt revision',
      icon: '🌿',
      group: 'branch',
      action: () => ctx.handleSelectBranch(b),
    });
    cmds.push({
      id: `compare-${b}`,
      name: `Compare with ${b}`,
      description: 'Line diff view',
      icon: '⇄',
      group: 'branch',
      action: () => setCompareBranch(b),
    });
  });

  const modes = [
    { id: 'preview', label: 'Preview', icon: '👁' },
    { id: 'validate', label: 'Validate', icon: '✓' },
    { id: 'export', label: 'Export', icon: '📦' },
    { id: 'chat', label: 'AI Chat', icon: '🥷' },
    { id: 'off', label: 'Close right panel', icon: '×' },
  ];
  modes.forEach((m) => {
    if (m.id === 'chat' && isFree) return;
    cmds.push({
      id: `mode-${m.id}`,
      name: `Panel: ${m.label}`,
      icon: m.icon,
      group: 'panel',
      action: () => setRightPanelMode(m.id),
    });
  });

  cmds.push(
    {
      id: 'snapshot',
      name: 'Take snapshot',
      icon: '📸',
      group: 'actions',
      action: () => takeSnapshot('Palette snapshot'),
    },
    {
      id: 'timeline',
      name: 'Open snapshot timeline',
      icon: '🕐',
      group: 'actions',
      action: () => setShowTimeline(true),
    },
    {
      id: 'pin-split',
      name: 'Pin secondary file split',
      description: openTabs.find((k) => k !== ctx.activeFile) ? 'Uses other open tab' : 'Pick from open tabs',
      icon: '⊞',
      group: 'editor',
      action: () => {
        const other = openTabs.find((k) => k !== ctx.activeFile);
        if (other) setSecondaryFile(other);
      },
    },
    {
      id: 'clear-compare',
      name: 'Clear branch compare',
      icon: '⊘',
      group: 'branch',
      action: () => setCompareBranch(''),
    },
    {
      id: 'clear-split',
      name: 'Close split editor',
      icon: '⊟',
      group: 'editor',
      action: () => setSecondaryFile(''),
    },
  );

  if (!isFree) {
    cmds.push({
      id: 'toggle-edit',
      name: isEditing ? 'Cancel edit' : 'Edit active file',
      icon: '✎',
      group: 'editor',
      action: () => setIsEditing((v) => !v),
    });
  }

  return cmds;
}

export function filterWorkspaceCommands(commands, search) {
  const q = (search || '').trim().toLowerCase();
  if (!q) return commands;
  return commands.filter(
    (c) => c.name.toLowerCase().includes(q) || (c.description && c.description.toLowerCase().includes(q)),
  );
}

export function resolveValidationNavigation(fileKey, checkName) {
  const file = FILES_CORE.find((f) => f.key === fileKey);
  if (!file) return { fileKey, line: 0 };

  const hints = {
    'YAML frontmatter': 1,
    'JSON blocks': 1,
    'Prisma Parse': 1,
    'package.json JSON': 1,
    'Entity Coverage': 1,
    'Cross-File References': 1,
  };
  return { fileKey, line: hints[checkName] || 1 };
}
