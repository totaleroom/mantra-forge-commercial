import { FMAP } from '../data/configConstants';
import { DEFAULT_TIER_FEATURES } from '../data/settingsConstants';

/** Free tier: IDE-openable minimum (handoff + manifest + rules + core specs). */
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

const STARTER_SCAFFOLD_KEYS = new Set([
  'api_client',
  'server_routes_resource',
  'src_resource_list',
]);

const TEAM_ONLY_KEYS = new Set([]);

export function isFileAllowedForTier(fileKey, billingTier, features = DEFAULT_TIER_FEATURES) {
  if (billingTier === 'admin') return true;

  const resolvedTier =
    billingTier === 'admin'
      ? 'admin'
      : billingTier === 'team' || billingTier === 'pro'
        ? 'team'
        : 'free';
  const activeFeatures = features?.[resolvedTier] || DEFAULT_TIER_FEATURES[resolvedTier] || DEFAULT_TIER_FEATURES.free;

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

  if (resolvedTier === 'team') return true;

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

export function filterFilesForStack(files, tags = {}) {
  const frontend = tags?.frontend?.[0] || '';
  const isNext = /next/i.test(frontend);

  return files.filter((f) => {
    if (isNext && VITE_ONLY_KEYS.has(f.key)) return false;
    if (!isNext && NEXT_ONLY_KEYS.has(f.key)) return false;
    return true;
  });
}
