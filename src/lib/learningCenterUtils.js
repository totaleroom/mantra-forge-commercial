import { TECH_DATABASE } from '../data/techDatabase';

/** Normalize dash spacing so pill labels match techDatabase entries. */
export function normalizePillLabel(label) {
  if (!label) return '';
  return label.replace(/\s*[–—-]\s*/g, ' – ').trim();
}

/** Map UI pill labels that differ from TECH_DATABASE labels. */
export const PILL_LABEL_ALIASES = {
  '100–1k': '100 – 1k',
  '1k–10k': '1k – 10k',
  'OpenAI (GPT-4o)': 'OpenAI',
  'Anthropic (Claude 3.5)': 'Anthropic / Claude',
  'Google (Gemini 1.5)': 'Google Gemini',
  'Groq (Fast)': 'Groq (Fast Inference)',
  'Coolify / VPS': 'Hetzner + Coolify',
  'Cloudflare Pages/Workers': 'Cloudflare Workers',
  'MongoDB / Redis': 'MongoDB',
  'Redis Cache': 'Redis Cache',
  'BullMQ (Job Queue)': 'BullMQ',
  'Socket.IO (Realtime)': 'Socket.IO',
  'RabbitMQ / Event': 'RabbitMQ / Event',
  'Next.js API Routes': 'Next.js + TS',
  'TypeScript / Node.js': 'TypeScript / Node.js',
  'Gin (Go)': 'Go',
  'Neo4j GraphDB': 'Neo4j GraphDB',
  'LangChain/LangGraph': 'LangChain',
  'Custom Python/TS': 'Python',
};

let techFlatCache = null;

export function getTechDatabaseFlat() {
  if (techFlatCache) return techFlatCache;
  const flat = {};
  Object.keys(TECH_DATABASE).forEach((catKey) => {
    Object.keys(TECH_DATABASE[catKey].options).forEach((optKey) => {
      flat[optKey] = {
        ...TECH_DATABASE[catKey].options[optKey],
        id: optKey,
        catKey,
      };
    });
  });
  techFlatCache = flat;
  return flat;
}

export function findTechIdByLabel(name) {
  if (!name) return null;
  const flat = getTechDatabaseFlat();
  const aliasTarget = PILL_LABEL_ALIASES[name] || name;
  const normalized = normalizePillLabel(aliasTarget);

  for (const key of Object.keys(flat)) {
    const label = flat[key].label;
    if (label === name || label === aliasTarget) return key;
    if (normalizePillLabel(label) === normalized) return key;
  }

  const lower = aliasTarget.toLowerCase();
  for (const key of Object.keys(flat)) {
    const label = flat[key].label?.toLowerCase();
    if (label && (label.includes(lower) || lower.includes(label))) {
      return key;
    }
  }

  return null;
}

export function flattenTagSelections(tags = {}, tagGroups = []) {
  const rows = [];
  for (const group of tagGroups) {
    const values = tags[group.id];
    if (!values?.length) continue;
    for (const value of values) {
      rows.push({
        groupId: group.id,
        groupLabel: group.label,
        value,
        techId: findTechIdByLabel(value),
      });
    }
  }
  if (tags.customTags?.length) {
    for (const value of tags.customTags) {
      rows.push({
        groupId: 'customTags',
        groupLabel: 'CUSTOM',
        value,
        techId: findTechIdByLabel(value),
      });
    }
  }
  return rows;
}
