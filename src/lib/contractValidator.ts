/**
 * Cross-file entity contract validation (Schema <-> API <-> UI).
 */
import type { BlueprintMetaInput } from './prismaCodegen.js';

const IGNORED_API_SEGMENTS = new Set([
  'health',
  'auth',
  'v1',
  'v2',
  'session',
  'webhook',
  'webhooks',
  'metrics',
  'status',
  'openapi',
]);

export function singularize(raw = ''): string {
  const word = String(raw || '').toLowerCase();
  if (word.length > 3 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(?:ches|shes|xes|zes|ses)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !/(?:ss|us|is)$/.test(word))
    return word.slice(0, -1);
  return word;
}

export function normalizeEntity(name?: string): string {
  const cleaned = String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return singularize(cleaned);
}

function entitiesFromMeta(meta: BlueprintMetaInput = {}): string[] {
  const raw = meta.entities || [];
  return [
    ...new Set(
      raw
        .map((e) => (typeof e === 'object' ? e.name : e))
        .filter((v): v is string => Boolean(v))
        .map(normalizeEntity)
        .filter((n) => n.length > 2)
    ),
  ];
}

function extractSchemaEntities(content = ''): string[] {
  const found = new Set<string>();
  const text = String(content);

  for (const match of text.matchAll(/\bmodel\s+(\w+)/g)) {
    found.add(normalizeEntity(match[1]));
  }
  for (const match of text.matchAll(/(?:sqliteTable|pgTable)\s*\(\s*['"](\w+)['"]/g)) {
    found.add(normalizeEntity(match[1]));
  }
  for (const match of text.matchAll(/##\s+(\w+)/g)) {
    const name = match[1];
    if (/^(table|entity|model|fields|indexes|relations|extensions|agent)$/i.test(name)) continue;
    found.add(normalizeEntity(name));
  }
  for (const match of text.matchAll(/\|\s*(\w+)\s*\|/g)) {
    const name = match[1];
    if (name.length > 2 && /^[A-Z]/.test(name)) {
      found.add(normalizeEntity(name));
    }
  }

  return [...found].filter((n) => n.length > 2);
}

function extractApiEntities(files: Record<string, string | undefined> = {}): string[] {
  const found = new Set<string>();
  const sources = [
    files.api_conventions || '',
    files.openapi_yaml || '',
    files.server_routes_resource || '',
  ].filter(Boolean);

  for (const src of sources) {
    const text = String(src);
    for (const match of text.matchAll(/\/api\/([a-z][\w-]*)/gi)) {
      const seg = match[1].split('/')[0];
      if (!IGNORED_API_SEGMENTS.has(seg.toLowerCase())) {
        found.add(normalizeEntity(seg));
      }
    }
    for (const match of text.matchAll(/^\s{2}\/([a-z][\w-]*)(?:\/\{[^}]+\})?:/gm)) {
      const seg = match[1];
      if (!IGNORED_API_SEGMENTS.has(seg.toLowerCase())) {
        found.add(normalizeEntity(seg));
      }
    }
    for (const match of text.matchAll(/\bprisma\.([a-z]\w*)\b/g)) {
      found.add(normalizeEntity(match[1]));
    }
    for (const match of text.matchAll(/\b(\w+)(?:Controller|Service|Repository|Router|Table)\b/g)) {
      found.add(normalizeEntity(match[1]));
    }
  }

  return [...found].filter((n) => n.length > 2);
}

function extractDesignEntities(content = ''): string[] {
  const found = new Set<string>();
  const text = String(content);

  for (const match of text.matchAll(/(?:component|screen|page|module)[:\s]+`?(\w+)`?/gi)) {
    found.add(normalizeEntity(match[1]));
  }
  for (const match of text.matchAll(/##\s+(\w+)\s+(?:Screen|Page|Component|View)/gi)) {
    found.add(normalizeEntity(match[1]));
  }

  return [...found].filter((n) => n.length > 2);
}

function extractUiContract(files: Record<string, string | undefined> = {}) {
  const entities = new Set<string>();
  const apiRoutes = new Set<string>();
  const uiSources = [
    files.src_resource_list || '',
    files.src_app || '',
    files.app_page || '',
    files.bo_03 || '',
  ].filter(Boolean);

  for (const src of uiSources) {
    const text = String(src);
    for (const match of text.matchAll(/\/api\/([a-z][\w-]*)/gi)) {
      const seg = match[1].split('/')[0];
      if (!IGNORED_API_SEGMENTS.has(seg.toLowerCase())) {
        const norm = normalizeEntity(seg);
        if (norm.length > 2) apiRoutes.add(norm);
      }
    }
    for (const match of text.matchAll(
      /\b([A-Z][a-zA-Z0-9]+)(?:List|Page|Card|Table|Form|View)\b/g
    )) {
      const norm = normalizeEntity(match[1]);
      if (norm.length > 2) entities.add(norm);
    }
  }

  return {
    uiEntities: [...entities],
    uiApiRoutes: [...apiRoutes],
    designEntities: extractDesignEntities(files.design_tokens || ''),
  };
}

function overlap(a: string[], b: string[]): string[] {
  if (!a.length || !b.length) return [];
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
}

export function validateEntityContract(
  files: Record<string, string | undefined> = {},
  meta: BlueprintMetaInput = {}
): { valid: boolean; detail: string; mismatches: string[]; skipped?: boolean } {
  const blueprintEntities = entitiesFromMeta(meta);
  if (blueprintEntities.length === 0) {
    return {
      valid: true,
      detail: 'No blueprint entities to cross-check',
      skipped: true,
      mismatches: [],
    };
  }

  const schemaContent = files.schema_md || files.drizzle_schema || files.prisma_schema || '';
  const hasApiSource = Boolean(
    files.api_conventions || files.openapi_yaml || files.server_routes_resource
  );

  if (!schemaContent && !hasApiSource) {
    return {
      valid: true,
      detail: 'Insufficient files for contract check',
      skipped: true,
      mismatches: [],
    };
  }

  const schemaEntities = extractSchemaEntities(schemaContent);
  const apiEntities = extractApiEntities(files);
  const { uiEntities, uiApiRoutes, designEntities } = extractUiContract(files);

  const mismatches: string[] = [];

  const schemaVsBlueprint = blueprintEntities.filter((e) => !schemaEntities.includes(e));
  if (schemaVsBlueprint.length && schemaEntities.length) {
    mismatches.push(`Schema missing blueprint entities: ${schemaVsBlueprint.join(', ')}`);
  }

  if (apiEntities.length && schemaEntities.length) {
    const apiVsSchema = overlap(apiEntities, schemaEntities);
    if (apiVsSchema.length === 0) {
      mismatches.push('API routes do not reference any schema entity names');
    } else if (files.openapi_yaml || files.api_conventions) {
      const covered = overlap(blueprintEntities, apiEntities);
      if (blueprintEntities.length >= 2 && covered.length / blueprintEntities.length < 0.5) {
        const missing = blueprintEntities.filter((e) => !apiEntities.includes(e));
        mismatches.push(`API spec omits majority of blueprint entities: ${missing.join(', ')}`);
      }
    }
  }

  if (uiApiRoutes.length) {
    const knownBackend = new Set([...schemaEntities, ...apiEntities, ...blueprintEntities]);
    const orphanUiRoutes = uiApiRoutes.filter((r) => !knownBackend.has(r));
    if (orphanUiRoutes.length) {
      mismatches.push(`UI calls undefined entity route(s): ${orphanUiRoutes.join(', ')}`);
    }
  }

  if (uiEntities.length && schemaEntities.length) {
    const uiVsSchema = overlap(uiEntities, [...schemaEntities, ...blueprintEntities]);
    if (uiVsSchema.length === 0 && uiApiRoutes.length === 0) {
      mismatches.push('UI components do not reference any schema or blueprint entities');
    }
  }

  if (designEntities.length > 0) {
    const designOverlap = overlap(designEntities, blueprintEntities);
    if (designOverlap.length === 0) {
      mismatches.push(
        `Design tokens do not match blueprint entities (${blueprintEntities.join(', ')})`
      );
    }
  }

  if (mismatches.length === 0) {
    return {
      valid: true,
      detail: `Contract aligned across ${blueprintEntities.length} blueprint entities`,
      mismatches: [],
    };
  }

  return {
    valid: false,
    detail: mismatches.join('; '),
    mismatches,
  };
}
