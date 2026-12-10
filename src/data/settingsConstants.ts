/** Shared settings constants — single source for modal UI and runtime tier gates. */

export const SUPERADMIN_EMAILS = ['admin@mantra.com', 'yuradhyan@gmail.com'];

export interface SettingsUserLike {
  email?: string | null;
  role?: string | null;
  memberType?: string | null;
  subscriptionTier?: string | null;
  accountStatus?: string | null;
}

export interface SettingsAccess {
  superadmin: boolean;
  billingTier: string;
  isMemberTier: boolean;
  isTeamTier: boolean;
  canAccount: boolean;
  canWorkspace: boolean;
  canIntegrations: boolean;
  canMonitoring: boolean;
  canSuperadmin: boolean;
}

export function isSuperAdmin(user?: SettingsUserLike | null): boolean {
  if (!user) return false;
  return user.role === 'admin' || SUPERADMIN_EMAILS.includes((user.email || '').toLowerCase());
}

export function getSettingsAccess({
  user,
  billingTier = 'free',
}: { user?: SettingsUserLike | null; billingTier?: string } = {}): SettingsAccess {
  const superadmin = isSuperAdmin(user);
  const tier = superadmin ? 'admin' : billingTier;
  const isTeamTier = superadmin || tier === 'team' || tier === 'admin' || tier === 'pro';
  const isMemberTier = !superadmin && tier === 'free';

  return {
    superadmin,
    billingTier: tier,
    isMemberTier,
    isTeamTier,
    canAccount: true,
    canWorkspace: true,
    canIntegrations: isTeamTier,
    canMonitoring: superadmin,
    canSuperadmin: superadmin,
  };
}

export interface SettingsTabMeta {
  id: string;
  label: string;
  icon: string;
  description: string;
  navigate?: string;
}

export interface SettingsSection {
  id: string;
  label: string;
  teamOnly?: boolean;
  superadminOnly?: boolean;
  adminOnly?: boolean;
  tabs: SettingsTabMeta[];
}

export const DEF_DEV_FLAGS = {
  global: {
    showDebugLogs: false,
    bypassValidationWarnings: false,
    autoMcpSync: true,
    mantraEngineStatus: 'active',
    routingStrategy: 'quality-optimized',
  },
  free: {
    simulatedDelayMeta: 600,
    simulatedDelayFile: 450,
    maxTokenMultiplier: 1.0,
    aiTemperature: 0.7,
    aiMaxOutputTokens: 2500,
    enableContextCompression: false,
    enableSelfCorrection: false,
    allowedMcps: {
      memori: false,
      chromeDevtools: false,
      agentBrowserMcp: false,
    },
  },
  team: {
    simulatedDelayMeta: 0,
    simulatedDelayFile: 0,
    maxTokenMultiplier: 2.0,
    aiTemperature: 0.4,
    aiMaxOutputTokens: 8000,
    enableContextCompression: true,
    enableSelfCorrection: true,
    allowedMcps: {
      memori: true,
      chromeDevtools: true,
      agentBrowserMcp: true,
    },
  },
};

export const DEFAULT_TIER_FEATURES: Record<string, Record<string, boolean>> = {
  free: {
    prd: true,
    schema: true,
    agents: false,
    starterScaffold: false,
    costOptimizer: false,
    guardrails: false,
    telemetry: false,
    selfLearning: false,
    mcpServer: false,
    knowledgeBase: false,
    collabBranches: false,
    stackCustomize: false,
    ayuArchitect: false,
    goldenPaths: false,
    packHistory: false,
  },
  pro: {
    prd: true,
    schema: true,
    agents: true,
    starterScaffold: true,
    costOptimizer: true,
    guardrails: true,
    telemetry: false,
    selfLearning: false,
    mcpServer: true,
    knowledgeBase: true,
    collabBranches: true,
    stackCustomize: true,
    ayuArchitect: true,
    goldenPaths: true,
    packHistory: true,
  },
  team: {
    prd: true,
    schema: true,
    agents: true,
    starterScaffold: true,
    costOptimizer: true,
    guardrails: true,
    telemetry: true,
    selfLearning: true,
    mcpServer: true,
    knowledgeBase: true,
    collabBranches: true,
    stackCustomize: true,
    ayuArchitect: true,
    goldenPaths: true,
    packHistory: true,
  },
};

export const TIER_FEATURE_LABELS: Record<string, string> = {
  prd: 'PRD generation',
  schema: 'Schema / data model',
  agents: 'Agent context files',
  starterScaffold: 'Starter scaffold',
  costOptimizer: 'Cost optimizer (RAG)',
  guardrails: 'Validation guardrails',
  telemetry: 'Telemetry CI',
  selfLearning: 'Self-learning harness',
  mcpServer: 'MCP server access',
  knowledgeBase: 'Knowledge base files',
  collabBranches: 'Collaboration branches',
  stackCustomize: 'Stack customizer',
  ayuArchitect: 'Ayu Architect',
  goldenPaths: 'Golden path presets',
  packHistory: 'Pack history (3-day)',
};

export const TIER_FEATURE_ORDER = Object.keys(TIER_FEATURE_LABELS);

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'account',
    label: 'Account',
    tabs: [
      {
        id: 'details',
        label: 'Profile & security',
        icon: '👤',
        description: 'Name, email, account status',
      },
      {
        id: 'billing',
        label: 'Billing & plan',
        icon: '💳',
        description: 'Free vs Team subscription',
      },
      { id: 'notifications', label: 'Notifications', icon: '🔔', description: 'Workspace alerts' },
    ],
  },
  {
    id: 'workspace',
    label: 'Plan & BYOK',
    tabs: [
      {
        id: 'workspace-overview',
        label: 'Forge capabilities',
        icon: '🧭',
        description: 'Tier gates and pack output',
      },
      {
        id: 'providers',
        label: 'AI providers (BYOK)',
        icon: '🔑',
        description: 'Keys, models, endpoints',
      },
      {
        id: 'ai-settings',
        label: 'Generation tuning',
        icon: '⚡',
        description: 'RTK compression & conciseness',
      },
    ],
  },
  {
    id: 'integrations',
    label: 'Integrations',
    teamOnly: true,
    tabs: [
      {
        id: 'developer',
        label: 'Backend connection',
        icon: '🌐',
        description: 'oRPC & OpenAPI endpoint',
      },
      { id: 'mcp', label: 'MCP server', icon: '🔌', description: 'Agent runtime bridge (Team)' },
    ],
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    superadminOnly: true,
    tabs: [
      {
        id: 'health',
        label: 'System health',
        icon: '🩺',
        description: 'Backend, engine, provider status',
      },
      {
        id: 'client-logs',
        label: 'Session log',
        icon: '📟',
        description: 'Lightweight local traces & perf',
      },
      {
        id: 'system-events',
        label: 'Event log',
        icon: '🐛',
        description: 'Trapped server & client errors',
      },
      {
        id: 'workspace-audit',
        label: 'Local pack audit',
        icon: '📋',
        description: 'Recent generations on this device',
      },
    ],
  },
  {
    id: 'superadmin',
    label: 'Superadmin',
    adminOnly: true,
    tabs: [
      {
        id: 'admin',
        label: 'Admin console',
        icon: '🛠️',
        description: 'Telemetry, prompts, users',
        navigate: 'admin',
      },
      {
        id: 'documentation',
        label: 'Platform docs',
        icon: '📚',
        description: 'Internal wiki',
        navigate: 'docs',
      },
    ],
  },
];

export function getVisibleSettingsSections(
  access?: Partial<SettingsAccess> | null
): SettingsSection[] {
  const a = access || {};
  return SETTINGS_SECTIONS.filter((section) => {
    if (section.id === 'integrations') return !!a.canIntegrations;
    if (section.id === 'monitoring') return !!a.canMonitoring;
    if (section.id === 'superadmin' || section.adminOnly) return !!a.canSuperadmin;
    return true;
  });
}

export function getAllowedSettingsTabIds(access?: Partial<SettingsAccess> | null): Set<string> {
  return new Set(
    getVisibleSettingsSections(access).flatMap((section) =>
      section.tabs.filter((t) => !t.navigate).map((t) => t.id)
    )
  );
}

export function canAccessSettingsTab(
  tabId: string,
  access?: Partial<SettingsAccess> | null
): boolean {
  return getAllowedSettingsTabIds(access).has(tabId);
}

export const ACCOUNT_TABS = SETTINGS_SECTIONS.find((s) => s.id === 'account')?.tabs || [];
export const DEVELOPER_TABS = [
  ...(SETTINGS_SECTIONS.find((s) => s.id === 'workspace')?.tabs.filter(
    (t) => t.id !== 'workspace-overview'
  ) || []),
  ...(SETTINGS_SECTIONS.find((s) => s.id === 'integrations')?.tabs || []),
];
export const SUPERADMIN_TABS = SETTINGS_SECTIONS.find((s) => s.id === 'superadmin')?.tabs || [];

export const SETTINGS_TAB_META = Object.fromEntries(
  SETTINGS_SECTIONS.flatMap((section) =>
    section.tabs.map((tab) => [
      tab.id,
      { ...tab, section: section.id, sectionLabel: section.label },
    ])
  )
);

export const DEF_PROVIDER_CFG = {
  providerId: 'anthropic',
  model: 'claude-sonnet-4-20250514',
  apiKey: '',
  customBase: '',
  customModel: '',
  providerKeys: {} as Record<string, string>,
  providerModels: {} as Record<string, string>,
  providerCustomModels: {} as Record<string, string>,
  providerBases: {} as Record<string, string>,
  providerFetchedModels: {} as Record<string, string[]>,
};
