import { FMAP } from '../data/configConstants.js';
import { DEFAULT_TIER_FEATURES } from '../data/settingsConstants.js';

export const FREE_FILE_KEYS = new Set([
  'agent_handoff',
  'agent_index',
  'agents_md',
  'prd',
  'schema_md',
]);

const VITE_ONLY_KEYS = new Set([
  'vite_config',
  'index_html',
  'src_main',
  'server_index',
  'server_lib_prisma',
]);

const NEXT_ONLY_KEYS = new Set(['app_layout', 'app_page']);

const TEAM_ONLY_KEYS = new Set<string>([]);

export function isFileAllowedForTier(
  fileKey: string,
  billingTier: string,
  features: Record<string, Record<string, boolean>> = DEFAULT_TIER_FEATURES
): boolean {
  if (billingTier === 'admin') return true;

  const resolvedTier = billingTier === 'team' || billingTier === 'pro' ? 'team' : 'free';
  const activeFeatures =
    features?.[resolvedTier] || DEFAULT_TIER_FEATURES[resolvedTier] || DEFAULT_TIER_FEATURES.free;

  if (resolvedTier === 'free') {
    return FREE_FILE_KEYS.has(fileKey);
  }

  const fileDef = FMAP[fileKey];
  if (fileDef?.starterScaffold && !activeFeatures.starterScaffold) {
    return false;
  }

  if (TEAM_ONLY_KEYS.has(fileKey) || fileDef?.teamOnly) {
    return resolvedTier === 'team';
  }

  switch (fileKey) {
    case 'harness_ts':
      return !!activeFeatures.selfLearning;
    case 'infra_cicd':
      return !!activeFeatures.telemetry;
    case 'rag_ts':
      return !!activeFeatures.costOptimizer;
    default:
      return true;
  }
}

export function filterFilesForStack<T extends { key: string }>(
  files: T[],
  tags: Record<string, string[] | undefined> = {}
): T[] {
  const frontend = tags?.frontend?.[0] || '';
  const isNext = /next/i.test(frontend);

  return files.filter((f) => {
    if (isNext && VITE_ONLY_KEYS.has(f.key)) return false;
    if (!isNext && NEXT_ONLY_KEYS.has(f.key)) return false;
    return true;
  });
}
