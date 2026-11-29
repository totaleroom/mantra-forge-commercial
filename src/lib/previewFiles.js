import { getFiles } from './forgeEngine';
import { DEFAULT_TIER_FEATURES } from '../data/settingsConstants';
import { isScaffoldFile } from './scaffoldEngine';
import { isFileAllowedForTier, filterFilesForStack } from './tierFileGate';

export { isFileAllowedForTier, FREE_FILE_KEYS } from './tierFileGate';

export function getPreviewFiles(mode, tags = {}, billingTier = 'free', features = DEFAULT_TIER_FEATURES) {
  return filterFilesForStack(getFiles(mode, tags), tags).filter((file) =>
    isFileAllowedForTier(file.key, billingTier, features),
  );
}

export function groupPreviewFiles(files) {
  const groups = [
    { id: 'handoff', label: 'Handoff & manifest', match: (f) => ['agent_handoff', 'agent_index', 'agents_md'].includes(f.key) },
    { id: 'scaffold', label: 'Runnable scaffold', match: (f) => isScaffoldFile(f.key) },
    { id: 'architecture', label: 'Architecture & product', match: (f) => f.phase === 2 && !isScaffoldFile(f.key) && f.fileType === 'knowledge' && !f.key.includes('bo_') },
    { id: 'build', label: 'Build order', match: (f) => f.key.startsWith('bo_') },
    { id: 'ide', label: 'IDE rules & agents', match: (f) => f.phase === 3 || ['cursor_mdc', 'cursorrules', 'windsurf_rules', 'clinerules', 'copilot_instructions', 'gemini_md', 'claude_md'].includes(f.key) },
    { id: 'agent', label: 'Agent runtime', match: (f) => ['harness_ts', 'mcp_server', 'rag_ts', 'session_md'].includes(f.key) },
  ];

  const used = new Set();
  const result = [];

  for (const group of groups) {
    const items = files.filter((f) => {
      if (used.has(f.key)) return false;
      if (!group.match(f)) return false;
      used.add(f.key);
      return true;
    });
    if (items.length > 0) {
      result.push({ ...group, files: items });
    }
  }

  const rest = files.filter((f) => !used.has(f.key));
  if (rest.length > 0) {
    result.push({ id: 'other', label: 'Other outputs', files: rest });
  }

  return result;
}

export function fileIconEmoji(icon) {
  const map = {
    brain: '🧠',
    database: '📐',
    arch: '🏛️',
    robot: '🤖',
    bolt: '⚡',
    api: '🔌',
    rocket: '🚀',
    key: '🔑',
    doc: '📋',
    flow: '🌊',
    play: '▶️',
    map: '📍',
    person: '🎭',
    book: '📚',
    terminal: '💬',
    layout: '🎨',
  };
  return map[icon] || '📄';
}
