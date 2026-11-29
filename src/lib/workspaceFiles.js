import { FILES_CORE } from '../data/configConstants';

/** Flat file entries for workspace command palette / mention picker. */
export function getWorkspaceFileEntries({ pack, branchFiles, activeBranch }) {
  if (!pack || !branchFiles) return [];

  const mode = pack.mode || 'app';
  const tags = pack.meta?.tags || {};

  return FILES_CORE.filter((f) => {
    if (!f.modes?.includes(mode)) return false;
    if (['auth_ts', 'auth_client_ts', 'auth_handler_ts'].includes(f.key)) {
      const authOpts = tags.auth || [];
      if (authOpts.includes('Better Auth') || authOpts.includes('Clerk Auth')) return true;
      if (authOpts.includes('No Auth') || authOpts.includes('API Key Only')) return f.key === 'auth_handler_ts';
      return false;
    }
    return true;
  }).map((f) => ({
    key: f.key,
    path: f.fn,
    label: f.fn.split('/').pop(),
    branch: activeBranch,
  }));
}

export function filterFileEntries(entries, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return entries;
  return entries.filter(
    (e) => e.path.toLowerCase().includes(q) || e.key.toLowerCase().includes(q),
  );
}
