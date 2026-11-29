/**
 * Project IR — single source of truth for schema, Prisma, and schema.md.
 * Built from Phase 1 blueprint JSON + stack tags; emitters derive artifacts from IR.
 */

import { toPascal, toCamel, toSnake } from './prismaCodegen.js';

/** Preserve existing camelCase (createdAt); only normalize snake/space names. */
function canonicalFieldName(name) {
  const raw = String(name || 'name').trim();
  if (/[a-z][A-Z]/.test(raw)) {
    return raw.charAt(0).toLowerCase() + raw.slice(1);
  }
  if (/^[A-Z][a-z]+[A-Z]/.test(raw)) {
    return raw.charAt(0).toLowerCase() + raw.slice(1);
  }
  return toCamel(raw);
}

const RESERVED_MODEL_FIELDS = new Set(['id']);

function normalizeFieldKey(name) {
  return String(name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function pluralizeCamel(name) {
  const camel = toCamel(name || 'item');
  if (/(?:s|x|z|ch|sh)$/i.test(camel)) return `${camel}es`;
  if (/[^aeiou]y$/i.test(camel)) return `${camel.slice(0, -1)}ies`;
  return `${camel}s`;
}

export function pluralizeKebab(name) {
  const kebab = toSnake(name || 'item').replace(/_/g, '-');
  if (/(?:s|x|z|ch|sh)$/i.test(kebab)) return `${kebab}es`;
  if (/[^aeiou]y$/i.test(kebab)) return `${kebab.slice(0, -1)}ies`;
  return `${kebab}s`;
}

function inferPrismaType(field) {
  if (!field || typeof field !== 'object') return { prismaType: 'String', optional: true };
  const t = String(field.type || field.kind || 'string').toLowerCase();
  if (t.includes('vector') || t.includes('embedding')) {
    return { prismaType: 'Unsupported("vector")', optional: true, isVector: true };
  }
  if (t.includes('bool')) return { prismaType: 'Boolean', optional: field.optional !== false && !field.isRequired, default: field.isRequired ? undefined : 'false' };
  if (t.includes('int') || t.includes('number')) return { prismaType: 'Int', optional: !field.isRequired && field.optional !== false };
  if (t.includes('float') || t.includes('decimal')) return { prismaType: 'Float', optional: !field.isRequired && field.optional !== false };
  if (t.includes('date')) return { prismaType: 'DateTime', optional: !field.isRequired && field.optional !== false };
  if (t.includes('json')) return { prismaType: 'Json', optional: !field.isRequired && field.optional !== false };
  if (field.relation) return { prismaType: 'String', optional: !field.isRequired, isRelationId: true };
  return { prismaType: 'String', optional: field.optional !== false && !field.isRequired };
}

function normalizeBlueprintEntities(meta) {
  const raw = meta?.entities || [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{
      name: 'User',
      description: 'Account holder',
      fields: [
        { name: 'email', type: 'string', isRequired: true },
        { name: 'name', type: 'string', isRequired: false },
      ],
    }];
  }
  return raw.map((e) => {
    if (typeof e === 'string') {
      return { name: e, fields: [{ name: 'name', type: 'string' }] };
    }
    return {
      name: e.name || 'Entity',
      description: e.description || '',
      fields: Array.isArray(e.fields) && e.fields.length > 0
        ? e.fields
        : [{ name: 'name', type: 'string' }],
    };
  });
}

/** workspace = workspaceId isolation; user = userId FK on owned records */
export function resolveTenancy(meta, entities) {
  if (meta?.tenancy === 'workspace' || meta?.tenancy === 'user') return meta.tenancy;
  const names = entities.map((e) => String(e.name || '').toLowerCase());
  if (names.some((n) => /workspace|tenant|organization|org/.test(n))) return 'workspace';
  const hasUserIdOnChild = entities.some((e) =>
    !/^user$/i.test(e.name) &&
    (e.fields || []).some((f) => /^userid$/i.test(normalizeFieldKey(f.name))),
  );
  if (hasUserIdOnChild) return 'user';
  if (meta?.isMultiTenant === false) return 'user';
  // B2C SaaS with per-user data graphs — prefer userId over workspaceId on every row
  if (meta?.isMultiTenant && !names.includes('workspace')) return 'user';
  return meta?.isMultiTenant ? 'workspace' : 'user';
}

function detectPgVector(meta, tags) {
  const hay = [
    tags?.database?.join(' '),
    meta?.techStack?.database,
    meta?.oneLiner,
    ...(meta?.coreFeatures || []),
    ...(meta?.externalIntegrations || []),
  ].filter(Boolean).join(' ').toLowerCase();
  return /pgvector|vector\s*search|embedding/.test(hay);
}

function dedupeFields(fields) {
  const byKey = new Map();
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
    // Prefer camelCase over lowercase duplicates (createdAt vs createdat)
    if (existing.name === existing.name.toLowerCase() && camel !== camel.toLowerCase()) {
      byKey.set(key, { ...field, name: camel });
    }
  }
  return [...byKey.values()];
}

/**
 * @param {object} meta Phase 1 blueprint
 * @param {object} tags Stack tags
 */
export function buildProjectIR(meta, tags = {}) {
  const isSqlite = /sqlite/i.test(tags?.database?.[0] || meta?.techStack?.database || 'SQLite');
  const provider = isSqlite ? 'sqlite' : 'postgresql';
  const usePgVector = provider === 'postgresql' && detectPgVector(meta, tags);
  const rawEntities = normalizeBlueprintEntities(meta);
  const tenancy = resolveTenancy(meta, rawEntities);

  const entities = rawEntities.map((entity) => {
    const modelName = toPascal(entity.name);
    const isUser = /^user$/i.test(entity.name);
    const fields = dedupeFields(entity.fields || []).map((field) => {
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

    const indexes = [];
    if (tenancy === 'workspace' && !isUser) {
      if (!fields.some((f) => f.name === 'workspaceId')) {
        fields.push({ name: 'workspaceId', prismaType: 'String', optional: false, description: 'Multi-tenant boundary' });
        indexes.push(['workspaceId']);
      }
    }
    if (tenancy === 'user' && !isUser) {
      if (!fields.some((f) => f.name === 'userId')) {
        fields.push({ name: 'userId', prismaType: 'String', optional: false, description: 'Owner user FK' });
        indexes.push(['userId']);
      }
    }

    const hasCreated = fields.some((f) => normalizeFieldKey(f.name) === 'createdat');
    const hasUpdated = fields.some((f) => normalizeFieldKey(f.name) === 'updatedat');
    if (!hasCreated) fields.push({ name: 'createdAt', prismaType: 'DateTime', optional: false, default: 'now' });
    if (!hasUpdated) fields.push({ name: 'updatedAt', prismaType: 'DateTime', optional: false, prismaAttr: '@updatedAt' });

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

  // Resolve Prisma @relation edges across models in IR
  const entityByNorm = new Map(entities.map((e) => [normalizeFieldKey(e.modelName), e]));
  const pairCounts = new Map();
  const pendingEdges = [];

  for (const entity of entities) {
    for (const field of entity.fields) {
      let targetKey = '';
      if (field.relationTarget) {
        targetKey = normalizeFieldKey(field.relationTarget);
      } else if (field.name.length > 2 && /Id$/.test(field.name)) {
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
    tenancyKey: /^user$/i.test(entity.name) ? 'id' : tenancy === 'workspace' ? 'workspaceId' : 'userId',
  }));

  const views = entities.map((entity) => ({
    name: `${entity.modelName}List`,
    route: `/${pluralizeKebab(entity.modelName)}`,
    entity: entity.modelName,
  }));

  return {
    version: 1,
    projectName: meta?.projectName || 'Project',
    provider,
    tenancy,
    usePgVector,
    entities,
    endpoints,
    views,
  };
}

export function getPrimaryEntityFromIR(ir) {
  const nonUser = ir.entities.find((e) => !/^user$/i.test(e.name));
  return nonUser || ir.entities[0];
}

export function emitPrismaSchema(ir) {
  const models = ir.entities.map((entity) => {
    const lines = [
      `model ${entity.modelName} {`,
      '  id        String   @id @default(cuid())',
    ];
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
      lines.push(`  ${rel.fieldName}  ${rel.targetModel}${opt}  @relation(${relPrefix}fields: [${rel.fkField}], references: [id], onDelete: Cascade)`);
    }
    for (const inv of entity.inverseRelations || []) {
      const relAttr = inv.relationName ? `  @relation("${inv.relationName}")` : '';
      lines.push(`  ${inv.fieldName}  ${inv.sourceModel}[]${relAttr}`);
    }
    const seenIdx = new Set();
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

export function emitSchemaMarkdown(ir) {
  const lines = [
    '---',
    'type: DATABASE_SPEC',
    `project: ${ir.projectName}`,
    `database: ${ir.provider === 'postgresql' ? 'PostgreSQL' : 'SQLite'}${ir.usePgVector ? ' + pgvector' : ''}`,
    'generated: project-ir',
    '---',
    '',
    `# ${ir.projectName} — Database Schema Specification`,
    '',
    '> **IR-generated spec.** Physical source of truth: `prisma/schema.prisma`. Edit blueprint → regenerate; do not drift manually.',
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
    lines.push('| Column | Prisma type | Notes |', '|--------|-------------|-------|');
    lines.push('| `id` | `String` | `@id @default(cuid())` |');
    for (const field of entity.fields) {
      const typeLabel = field.isVector && ir.usePgVector ? 'vector' : field.prismaType.replace(/\?$/, '');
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

  lines.push('## Agent rules', '', '- Filter queries by tenancy key (`workspaceId` or `userId`)', '- Use `prisma.$transaction` for writes on SQLite', '');
  return lines.join('\n');
}

/** Parse `model` blocks from Prisma schema text */
export function parsePrismaModels(content) {
  const models = {};
  const modelRegex = /model\s+(\w+)\s*\{([^}]*)\}/g;
  let match;
  while ((match = modelRegex.exec(content)) !== null) {
    const name = match[1];
    const body = match[2];
    const fields = new Set();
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
