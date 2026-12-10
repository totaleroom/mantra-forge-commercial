/**
 * Project IR — single source of truth for Drizzle, Prisma, OpenAPI, and schema.md.
 */
import {
  toCamel,
  toPascal,
  toSnake,
  type BlueprintEntityInput,
  type BlueprintFieldInput,
  type BlueprintMetaInput,
} from './prismaCodegen.js';

export interface ProjectIRField {
  name: string;
  prismaType: string;
  optional: boolean;
  default?: string;
  prismaAttr?: string;
  isVector?: boolean;
  isRelationId?: boolean;
  relationTarget?: string;
  description?: string;
  zodHint?: string;
}

export interface ProjectIRRelation {
  fieldName: string;
  targetModel: string;
  fkField: string;
  optional: boolean;
  relationName: string;
  inverseField: string;
}

export interface ProjectIRInverseRelation {
  fieldName: string;
  sourceModel: string;
  relationName: string;
}

export interface ProjectIREntity {
  name: string;
  modelName: string;
  tableName: string;
  description: string;
  fields: ProjectIRField[];
  indexes: string[][];
  relations: ProjectIRRelation[];
  inverseRelations: ProjectIRInverseRelation[];
}

export interface ProjectIR {
  version: number;
  projectName: string;
  provider: 'sqlite' | 'postgresql';
  orm: 'drizzle' | 'prisma';
  tenancy: 'workspace' | 'user';
  usePgVector: boolean;
  entities: ProjectIREntity[];
  endpoints: Array<{ entity: string; basePath: string; methods: string[]; tenancyKey: string }>;
  views: Array<{ name: string; route: string; entity: string }>;
}

function canonicalFieldName(name?: string): string {
  const raw = String(name || 'name').trim();
  if (/[a-z][A-Z]/.test(raw) || /^[A-Z][a-z]+[A-Z]/.test(raw)) {
    return raw.charAt(0).toLowerCase() + raw.slice(1);
  }
  return toCamel(raw);
}

const RESERVED_MODEL_FIELDS = new Set(['id']);

function normalizeFieldKey(name?: string): string {
  return String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function pluralizeCamel(name?: string): string {
  const camel = toCamel(name || 'item');
  if (/(?:s|x|z|ch|sh)$/i.test(camel)) return `${camel}es`;
  if (/[^aeiou]y$/i.test(camel)) return `${camel.slice(0, -1)}ies`;
  return `${camel}s`;
}

export function pluralizeKebab(name?: string): string {
  const kebab = toSnake(name || 'item').replace(/_/g, '-');
  if (/(?:s|x|z|ch|sh)$/i.test(kebab)) return `${kebab}es`;
  if (/[^aeiou]y$/i.test(kebab)) return `${kebab.slice(0, -1)}ies`;
  return `${kebab}s`;
}

function inferPrismaType(field: BlueprintFieldInput): {
  prismaType: string;
  optional: boolean;
  default?: string;
  isVector?: boolean;
  isRelationId?: boolean;
} {
  if (!field || typeof field !== 'object') return { prismaType: 'String', optional: true };
  const t = String(field.type || field.kind || 'string').toLowerCase();
  if (t.includes('vector') || t.includes('embedding')) {
    return { prismaType: 'Unsupported("vector")', optional: true, isVector: true };
  }
  if (t.includes('bool')) {
    return {
      prismaType: 'Boolean',
      optional: field.optional !== false && !field.isRequired,
      default: field.isRequired ? undefined : 'false',
    };
  }
  if (t.includes('int') || t.includes('number')) {
    return { prismaType: 'Int', optional: !field.isRequired && field.optional !== false };
  }
  if (t.includes('float') || t.includes('decimal')) {
    return { prismaType: 'Float', optional: !field.isRequired && field.optional !== false };
  }
  if (t.includes('date')) {
    return { prismaType: 'DateTime', optional: !field.isRequired && field.optional !== false };
  }
  if (t.includes('json')) {
    return { prismaType: 'Json', optional: !field.isRequired && field.optional !== false };
  }
  if (field.relation)
    return { prismaType: 'String', optional: !field.isRequired, isRelationId: true };
  return { prismaType: 'String', optional: field.optional !== false && !field.isRequired };
}

function normalizeBlueprintEntities(meta?: BlueprintMetaInput | null): BlueprintEntityInput[] {
  const raw = meta?.entities || [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        name: 'User',
        description: 'Account holder',
        fields: [
          { name: 'email', type: 'string', isRequired: true },
          { name: 'name', type: 'string', isRequired: false },
        ],
      },
    ];
  }
  return raw.map((e) => {
    if (typeof e === 'string') {
      return { name: e, fields: [{ name: 'name', type: 'string' }] };
    }
    return {
      name: e.name || 'Entity',
      description: e.description || '',
      fields:
        Array.isArray(e.fields) && e.fields.length > 0
          ? e.fields
          : [{ name: 'name', type: 'string' }],
    };
  });
}

export function resolveTenancy(
  meta: BlueprintMetaInput | null | undefined,
  entities: BlueprintEntityInput[]
): 'workspace' | 'user' {
  if (meta?.tenancy === 'workspace' || meta?.tenancy === 'user') return meta.tenancy;
  const names = entities.map((e) => String(e.name || '').toLowerCase());
  if (names.some((n) => /workspace|tenant|organization|org/.test(n))) return 'workspace';
  const hasUserIdOnChild = entities.some(
    (e) =>
      !/^user$/i.test(e.name) &&
      (e.fields || []).some((f) => /^userid$/i.test(normalizeFieldKey(f.name)))
  );
  if (hasUserIdOnChild) return 'user';
  if (meta?.isMultiTenant === false) return 'user';
  if (meta?.isMultiTenant && !names.includes('workspace')) return 'user';
  return meta?.isMultiTenant ? 'workspace' : 'user';
}

function detectPgVector(
  meta: BlueprintMetaInput | null | undefined,
  tags: Record<string, string[] | undefined>
): boolean {
  const hay = [
    tags?.database?.join(' '),
    meta?.techStack?.database,
    meta?.oneLiner,
    ...(meta?.coreFeatures || []),
    ...(meta?.externalIntegrations || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return /pgvector|vector\s*search|embedding/.test(hay);
}

function dedupeFields(fields: BlueprintFieldInput[]): BlueprintFieldInput[] {
  const byKey = new Map<string, BlueprintFieldInput>();
  for (const field of fields) {
    const rawName = field.name || 'name';
    if (RESERVED_MODEL_FIELDS.has(rawName) || normalizeFieldKey(rawName) === 'id') continue;
    const key = normalizeFieldKey(rawName);
    const camel = canonicalFieldName(rawName);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...field, name: camel });
      continue;
    }
    if (existing.name === existing.name?.toLowerCase() && camel !== camel.toLowerCase()) {
      byKey.set(key, { ...field, name: camel });
    }
  }
  return [...byKey.values()];
}

export function buildProjectIR(
  meta: BlueprintMetaInput = {},
  tags: Record<string, string[] | undefined> = {}
): ProjectIR {
  const dbText = [...(tags?.database || []), meta?.techStack?.database || '']
    .join(' ')
    .toLowerCase();
  const isSqlite = !dbText ? true : /sqlite|turso|d1/.test(dbText) || !/postgres/.test(dbText);
  const provider: 'sqlite' | 'postgresql' = isSqlite ? 'sqlite' : 'postgresql';
  const orm: 'drizzle' | 'prisma' =
    /prisma/.test(dbText) && !/drizzle/.test(dbText) ? 'prisma' : 'drizzle';
  const usePgVector = provider === 'postgresql' && detectPgVector(meta, tags);
  const rawEntities = normalizeBlueprintEntities(meta);
  const tenancy = resolveTenancy(meta, rawEntities);

  const entities: ProjectIREntity[] = rawEntities.map((entity) => {
    const modelName = toPascal(entity.name);
    const isUser = /^user$/i.test(entity.name);
    const fields: ProjectIRField[] = dedupeFields(entity.fields || []).map((field) => {
      const inferred = inferPrismaType(field);
      return {
        name: canonicalFieldName(field.name),
        prismaType: inferred.prismaType,
        optional: inferred.optional,
        default: inferred.default,
        isVector: !!inferred.isVector,
        isRelationId: !!inferred.isRelationId,
        relationTarget: typeof field.relation === 'string' ? field.relation : '',
        description: field.description || '',
        zodHint: field.validationRules || '',
      };
    });

    const indexes: string[][] = [];
    if (tenancy === 'workspace' && !isUser && !/^workspace$/i.test(entity.name)) {
      if (!fields.some((f) => f.name === 'workspaceId')) {
        fields.push({
          name: 'workspaceId',
          prismaType: 'String',
          optional: false,
          description: 'Multi-tenant boundary',
        });
        indexes.push(['workspaceId']);
      }
    }
    if (tenancy === 'user' && !isUser) {
      if (!fields.some((f) => f.name === 'userId')) {
        fields.push({
          name: 'userId',
          prismaType: 'String',
          optional: false,
          description: 'Owner user FK',
        });
        indexes.push(['userId']);
      }
    }

    if (!fields.some((f) => normalizeFieldKey(f.name) === 'createdat')) {
      fields.push({ name: 'createdAt', prismaType: 'DateTime', optional: false, default: 'now' });
    }
    if (!fields.some((f) => normalizeFieldKey(f.name) === 'updatedat')) {
      fields.push({
        name: 'updatedAt',
        prismaType: 'DateTime',
        optional: false,
        prismaAttr: '@updatedAt',
      });
    }

    return {
      name: entity.name,
      modelName,
      tableName: toSnake(entity.name),
      description: entity.description || '',
      fields,
      indexes,
      relations: [],
      inverseRelations: [],
    };
  });

  const entityByNorm = new Map(entities.map((e) => [normalizeFieldKey(e.modelName), e]));
  const pairCounts = new Map<string, number>();
  const pendingEdges: Array<{
    entity: ProjectIREntity;
    field: ProjectIRField;
    target: ProjectIREntity;
    pairKey: string;
  }> = [];

  for (const entity of entities) {
    for (const field of entity.fields) {
      let targetKey = '';
      if (field.relationTarget) {
        targetKey = normalizeFieldKey(field.relationTarget);
      } else if (field.name.length > 2 && field.name.endsWith('Id')) {
        targetKey = normalizeFieldKey(field.name.slice(0, -2));
      }
      if (!targetKey) continue;
      const target = entityByNorm.get(targetKey);
      if (!target || target.modelName === entity.modelName) continue;
      const pairKey = `${entity.modelName}->${target.modelName}`;
      pairCounts.set(pairKey, (pairCounts.get(pairKey) || 0) + 1);
      pendingEdges.push({ entity, field, target, pairKey });
    }
  }

  for (const { entity, field, target, pairKey } of pendingEdges) {
    const usedOnChild = new Set([
      ...entity.fields.map((f) => f.name),
      ...entity.relations.map((r) => r.fieldName),
    ]);
    let relField = field.name.endsWith('Id') ? field.name.slice(0, -2) : toCamel(target.modelName);
    if (!relField || usedOnChild.has(relField)) {
      relField = `${relField || toCamel(target.modelName)}Ref`;
    }
    if (usedOnChild.has(relField)) continue;

    if (!entity.indexes.some((idx) => idx.length === 1 && idx[0] === field.name)) {
      entity.indexes.push([field.name]);
    }

    const isMultiPair = (pairCounts.get(pairKey) || 0) > 1;
    const baseInverse = pluralizeCamel(entity.modelName);
    const usedOnTarget = new Set([
      ...target.fields.map((f) => f.name),
      ...target.relations.map((r) => r.fieldName),
      ...target.inverseRelations.map((r) => r.fieldName),
    ]);

    let inverseField = baseInverse;
    let relationName = '';
    if (isMultiPair || usedOnTarget.has(inverseField)) {
      relationName = `${entity.modelName}_${field.name}_to_${target.modelName}`;
      inverseField = `${relField}${toPascal(baseInverse)}`;
      if (usedOnTarget.has(inverseField)) {
        inverseField = `${baseInverse}_${field.name}`;
      }
    }

    entity.relations.push({
      fieldName: relField,
      targetModel: target.modelName,
      fkField: field.name,
      optional: !!field.optional,
      relationName,
      inverseField,
    });
    target.inverseRelations.push({
      fieldName: inverseField,
      sourceModel: entity.modelName,
      relationName,
    });
  }

  const endpoints = entities.map((entity) => ({
    entity: entity.modelName,
    basePath: `/api/${pluralizeKebab(entity.modelName)}`,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    tenancyKey: /^user$/i.test(entity.name)
      ? 'id'
      : tenancy === 'workspace'
        ? 'workspaceId'
        : 'userId',
  }));

  const views = entities.map((entity) => ({
    name: `${entity.modelName}List`,
    route: `/${pluralizeKebab(entity.modelName)}`,
    entity: entity.modelName,
  }));

  return {
    version: 2,
    projectName: meta?.projectName || 'Project',
    provider,
    orm,
    tenancy,
    usePgVector,
    entities,
    endpoints,
    views,
  };
}

export function getPrimaryEntityFromIR(ir: ProjectIR): ProjectIREntity {
  const nonUser = ir.entities.find((e) => !/^user$/i.test(e.name));
  return nonUser || ir.entities[0];
}

export function emitPrismaSchema(ir: ProjectIR): string {
  const models = ir.entities.map((entity) => {
    const lines = [`model ${entity.modelName} {`, '  id        String   @id @default(cuid())'];
    for (const field of entity.fields) {
      if (field.isVector && ir.usePgVector) {
        const opt = field.optional ? '?' : '';
        lines.push(`  ${field.name}  Unsupported("vector")${opt}`);
        continue;
      }
      if (field.isVector) {
        lines.push(`  ${field.name}  String?  // vector — enable pgvector extension in production`);
        continue;
      }
      const opt = field.optional ? '?' : '';
      let attr = '';
      if (field.default === 'now') attr = ' @default(now())';
      else if (field.default === 'false') attr = ' @default(false)';
      else if (field.prismaAttr) attr = ` ${field.prismaAttr}`;
      lines.push(`  ${field.name}  ${field.prismaType}${opt}${attr}`);
    }
    for (const rel of entity.relations || []) {
      const opt = rel.optional ? '?' : '';
      const relPrefix = rel.relationName ? `"${rel.relationName}", ` : '';
      lines.push(
        `  ${rel.fieldName}  ${rel.targetModel}${opt}  @relation(${relPrefix}fields: [${rel.fkField}], references: [id], onDelete: Cascade)`
      );
    }
    for (const inv of entity.inverseRelations || []) {
      const relAttr = inv.relationName ? `  @relation("${inv.relationName}")` : '';
      lines.push(`  ${inv.fieldName}  ${inv.sourceModel}[]${relAttr}`);
    }
    const seenIdx = new Set<string>();
    for (const idx of entity.indexes || []) {
      const key = idx.join(',');
      if (seenIdx.has(key)) continue;
      seenIdx.add(key);
      lines.push(`  @@index([${idx.join(', ')}])`);
    }
    lines.push('}');
    return lines.join('\n');
  });

  const extensions = ir.usePgVector
    ? '\n// Requires PostgreSQL extension: CREATE EXTENSION IF NOT EXISTS vector;\n'
    : '';

  return `datasource db {
  provider = "${ir.provider}"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

// Auto-generated from Project IR — extend via migrations; keep .agent/data/schema.md in sync
${extensions}
${models.join('\n\n')}
`;
}

export function emitSchemaMarkdown(ir: ProjectIR): string {
  const sourcePath = ir.orm === 'drizzle' ? 'server/db/schema.ts' : 'prisma/schema.prisma';
  const lines = [
    '---',
    'type: DATABASE_SPEC',
    `project: ${ir.projectName}`,
    `database: ${ir.provider === 'postgresql' ? 'PostgreSQL' : 'SQLite'}${ir.usePgVector ? ' + pgvector' : ''} (${ir.orm === 'drizzle' ? 'Drizzle ORM' : 'Prisma'})`,
    'generated: project-ir',
    '---',
    '',
    `# ${ir.projectName} — Database Schema Specification`,
    '',
    `> **IR-generated spec.** Physical source of truth: \`${sourcePath}\`. Edit blueprint -> regenerate; do not drift manually.`,
    '',
    `**Tenancy:** ${ir.tenancy === 'workspace' ? '`workspaceId` on workspace-owned rows' : '`userId` FK on user-owned rows'}`,
    '',
  ];

  if (ir.usePgVector) {
    lines.push('## Extensions', '', '- `pgvector` — vector columns for embeddings', '');
  }

  for (const entity of ir.entities) {
    lines.push(`## ${entity.modelName}`, '');
    if (entity.description) lines.push(entity.description, '');
    lines.push('| Column | Type | Notes |', '|--------|------|-------|');
    lines.push('| `id` | `String` | Primary key |');
    for (const field of entity.fields) {
      const typeLabel =
        field.isVector && ir.usePgVector ? 'vector' : field.prismaType.replace(/\?$/, '');
      lines.push(`| \`${field.name}\` | \`${typeLabel}\` | ${field.description || '—'} |`);
    }
    if ((entity.relations?.length || 0) > 0 || (entity.inverseRelations?.length || 0) > 0) {
      lines.push('', '### Relations', '');
      for (const rel of entity.relations || []) {
        lines.push(`- \`${rel.fieldName}\` -> \`${rel.targetModel}\` (via \`${rel.fkField}\`)`);
      }
      for (const inv of entity.inverseRelations || []) {
        lines.push(`- \`${inv.fieldName}\` <- \`${inv.sourceModel}[]\``);
      }
    }
    lines.push('');
  }

  lines.push(
    '## Agent rules',
    '',
    '- Filter queries by tenancy key (`workspaceId` or `userId`)',
    ir.orm === 'drizzle'
      ? '- Use synchronous Drizzle transactions wrapped with a SQLite write queue on bun:sqlite / WAL'
      : '- Use `prisma.$transaction` for multi-step writes on SQLite',
    ''
  );
  return lines.join('\n');
}

export function parsePrismaModels(content: string): Record<string, Set<string>> {
  const models: Record<string, Set<string>> = {};
  const modelRegex = /model\s+(\w+)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = modelRegex.exec(content)) !== null) {
    const name = match[1];
    const body = match[2];
    const fields = new Set<string>();
    for (const line of body.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('@@') || trimmed.startsWith('//')) continue;
      const fm = trimmed.match(/^(\w+)\s+/);
      if (fm) fields.add(fm[1]);
    }
    models[name] = fields;
  }
  return models;
}

export function parseDrizzleTables(content: string): Record<string, Set<string>> {
  const tables: Record<string, Set<string>> = {};
  const headerRegex =
    /(?:export\s+const\s+(\w+)\s*=\s*)?(?:sqliteTable|pgTable)\s*\(\s*['"](\w+)['"]\s*,\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = headerRegex.exec(content)) !== null) {
    const tableName = toPascal(match[2] || match[1]);
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let pos = bodyStart;
    while (pos < content.length && depth > 0) {
      const ch = content[pos];
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      pos += 1;
    }
    const body = content.slice(bodyStart, Math.max(bodyStart, pos - 1));
    const fields = new Set<string>();
    let braceLevel = 0;
    let parenLevel = 0;
    for (const line of body.split('\n')) {
      const trimmed = line.trim();
      if (braceLevel === 0 && parenLevel === 0 && trimmed && !trimmed.startsWith('//')) {
        const fm = trimmed.match(/^(\w+)\s*:/);
        if (fm) fields.add(fm[1]);
      }
      for (const ch of line) {
        if (ch === '{') braceLevel += 1;
        else if (ch === '}') braceLevel = Math.max(0, braceLevel - 1);
        else if (ch === '(') parenLevel += 1;
        else if (ch === ')') parenLevel = Math.max(0, parenLevel - 1);
      }
    }
    tables[tableName] = fields;
  }
  return tables;
}
