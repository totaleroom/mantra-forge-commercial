/**
 * Persist pack editor panel layout per pack (Dyad-style autoSaveId pattern).
 */

const LAYOUT_VERSION = 2;
const LAYOUT_PREFIX = 'mantra:workspace-layout:';

const DEFAULT_LAYOUT = {
  v: LAYOUT_VERSION,
  fileTreeWidth: 240,
  previewWidth: 400,
  chatbotWidth: 360,
  rightPanelMode: 'off', // off | preview | validate | export | chat
  expandedDirs: ['.agent', '.github', '.github/workflows'],
  openTabs: [],
  activeFile: '',
  compareBranch: '',
  secondaryFile: '',
  editorSplitRatio: 0.45,
  maximizedPane: null,
};

export function layoutStorageKey(packId) {
  return `${LAYOUT_PREFIX}${packId}`;
}

export function loadWorkspaceLayout(packId) {
  if (!packId) return { ...DEFAULT_LAYOUT };
  try {
    const raw = localStorage.getItem(layoutStorageKey(packId));
    if (!raw) return { ...DEFAULT_LAYOUT };
    const parsed = JSON.parse(raw);
    const version = parsed.v || 1;
    return {
      ...DEFAULT_LAYOUT,
      ...parsed,
      v: LAYOUT_VERSION,
      expandedDirs: Array.isArray(parsed.expandedDirs)
        ? parsed.expandedDirs
        : DEFAULT_LAYOUT.expandedDirs,
      openTabs: Array.isArray(parsed.openTabs) ? parsed.openTabs : DEFAULT_LAYOUT.openTabs,
    };
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

export function saveWorkspaceLayout(packId, partial) {
  if (!packId || !partial) return;
  try {
    const current = loadWorkspaceLayout(packId);
    const next = { ...current, ...partial, v: LAYOUT_VERSION };
    localStorage.setItem(layoutStorageKey(packId), JSON.stringify(next));
  } catch (e) {
    console.warn('[workspaceLayout] save failed:', e);
  }
}

export const RIGHT_PANEL_MODES = ['off', 'preview', 'validate', 'export', 'chat'];
