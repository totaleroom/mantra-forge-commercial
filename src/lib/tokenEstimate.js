import { FILES_CORE } from '../data/configConstants';
import { compressContext } from './rtk';

/** Rough token estimate (~4 chars per token for English/code). */
export function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Estimate chat context size for the active pack branch.
 */
export function estimatePackContextTokens({ branchFiles, pack, activeFile, content, draftContent, isEditing, rtkEnabled }) {
  if (!branchFiles || !pack) {
    return { fileCount: 0, totalTokens: 0, activeFileTokens: 0, activeFileName: null };
  }

  const mode = pack.mode || 'app';
  const tags = pack.meta?.tags || {};
  const projectFiles = FILES_CORE.filter((f) => {
    if (!f.modes?.includes(mode)) return false;
    if (['auth_ts', 'auth_client_ts', 'auth_handler_ts'].includes(f.key)) {
      const authOpts = tags.auth || [];
      if (authOpts.includes('Better Auth') || authOpts.includes('Clerk Auth')) return true;
      if (authOpts.includes('No Auth') || authOpts.includes('API Key Only')) return f.key === 'auth_handler_ts';
      return false;
    }
    return true;
  });

  let totalChars = 0;
  let activeFileTokens = 0;
  let activeFileName = null;
  let fileCount = 0;

  for (const f of projectFiles) {
    let fileText = branchFiles[f.key] || '';
    if (activeFile === f.key) {
      fileText = isEditing ? draftContent : content;
      activeFileName = f.fn;
    }
    if (!fileText) continue;
    fileCount += 1;
    const processed = rtkEnabled ? compressContext(fileText) : fileText;
    totalChars += processed.length;
    if (activeFile === f.key) {
      activeFileTokens = estimateTokens(processed);
    }
  }

  return {
    fileCount,
    totalTokens: Math.ceil(totalChars / 4),
    activeFileTokens,
    activeFileName,
  };
}

export function formatTokenCount(n) {
  if (n >= 1000) return `~${(n / 1000).toFixed(1)}k`;
  return `~${n}`;
}
