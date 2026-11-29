/**
 * IR consistency checks — Prisma vs blueprint, duplicates, package deps, API slice fields.
 */
import { buildProjectIR, parsePrismaModels, getPrimaryEntityFromIR } from './projectIR.js';

const TAG_DEP_HINTS = {
  zustand: ['zustand'],
  'framer motion': ['framer-motion'],
  shadcn: ['@radix-ui', 'class-variance-authority', 'tailwindcss'],
  tailwind: ['tailwindcss'],
  pgvector: ['pgvector'],
};

function allDepsText(packageJsonContent) {
  if (!packageJsonContent) return '';
  try {
    const cleaned = String(packageJsonContent)
      .replace(/^\s*```json\s*\n?/i, '')
      .replace(/\n?```\s*$/, '')
      .trim();
    const pkg = JSON.parse(cleaned);
    return JSON.stringify({ ...pkg.dependencies, ...pkg.devDependencies }).toLowerCase();
  } catch {
    return '';
  }
}

function checkDuplicatePrismaFields(content) {
  const issues = [];
  const modelRegex = /model\s+(\w+)\s*\{([^}]*)\}/g;
  let match;
  while ((match = modelRegex.exec(content)) !== null) {
    const model = match[1];
    const seen = new Map();
    for (const line of match[2].split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('@@') || trimmed.startsWith('//')) continue;
      const fm = trimmed.match(/^(\w+)\s+/);
      if (!fm) continue;
      const field = fm[1];
      const norm = field.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      if (seen.has(norm) && seen.get(norm) !== field) {
        issues.push(`${model}: duplicate field casing (${seen.get(norm)} / ${field})`);
      }
      seen.set(norm, field);
    }
  }
  return {
    valid: issues.length === 0,
    detail: issues.length === 0 ? 'No duplicate Prisma field names' : issues.join('; '),
    issues,
  };
}

function checkIrPrismaAlignment(ir, prismaContent) {
  const parsed = parsePrismaModels(prismaContent);
  const issues = [];
  for (const entity of ir.entities) {
    const modelFields = parsed[entity.modelName];
    if (!modelFields) {
      issues.push(`Missing model ${entity.modelName}`);
      continue;
    }
    for (const field of entity.fields) {
      if (!modelFields.has(field.name)) {
        issues.push(`${entity.modelName}.${field.name} missing in Prisma`);
      }
    }
  }
  return {
    valid: issues.length === 0,
    detail: issues.length === 0 ? 'Prisma schema matches Project IR' : issues.slice(0, 6).join('; '),
    issues,
  };
}

function checkPackageTagsAlignment(tags, packageJsonContent) {
  const depHay = allDepsText(packageJsonContent);
  if (!depHay) return { valid: true, detail: 'No package.json to check', skipped: true };
  const tagHay = [
    ...(tags?.uiLibrary || []),
    ...(tags?.stateMgmt ? [tags.stateMgmt] : []),
    ...(tags?.database || []),
    ...Object.values(tags || {}).flat(),
  ].join(' ').toLowerCase();

  const missing = [];
  for (const [needle, deps] of Object.entries(TAG_DEP_HINTS)) {
    if (!tagHay.includes(needle)) continue;
    if (!deps.some((d) => depHay.includes(d.toLowerCase()))) {
      missing.push(needle);
    }
  }
  return {
    valid: missing.length === 0,
    detail: missing.length === 0 ? 'package.json aligns with stack tags' : `Tags mention ${missing.join(', ')} but deps missing`,
    missing,
  };
}

function checkVerticalSliceField(ir, routeContent) {
  if (!routeContent) return { valid: true, detail: 'No route file', skipped: true };
  const primary = getPrimaryEntityFromIR(ir);
  const scalar = primary.fields.find(
    (f) => f.prismaType === 'String' && !f.isRelationId && !['userId', 'workspaceId'].includes(f.name),
  );
  if (!scalar) return { valid: true, detail: 'No scalar field to verify', skipped: true };
  const hasField = new RegExp(`\\b${scalar.name}\\b`).test(routeContent);
  return {
    valid: hasField,
    detail: hasField
      ? `Route references primary field "${scalar.name}"`
      : `Route Zod schema should include primary field "${scalar.name}" (not generic "name")`,
  };
}

export function checkIRConsistency(files, meta, tags = {}) {
  const ir = meta?.projectIR || buildProjectIR(meta, tags || meta?.tags || {});
  const prisma = files.prisma_schema || '';
  const checks = {
    duplicateFields: checkDuplicatePrismaFields(prisma),
    irAlignment: checkIrPrismaAlignment(ir, prisma),
    packageTags: checkPackageTagsAlignment(tags || meta?.tags || {}, files.package_json),
    verticalSlice: checkVerticalSliceField(ir, files.server_routes_resource),
  };
  const active = Object.values(checks).filter((c) => !c.skipped);
  const failCount = active.filter((c) => !c.valid).length;
  return {
    ir,
    checks,
    valid: failCount === 0,
    failCount,
    detail: failCount === 0 ? 'IR consistency OK' : active.filter((c) => !c.valid).map((c) => c.detail).join(' | '),
  };
}

export function getIRConsistencyForExport(files, meta, tags) {
  const result = checkIRConsistency(files, meta, tags);
  return {
    valid: result.valid,
    failCount: result.failCount,
    warnings: result.valid ? [] : [result.detail],
    checks: result.checks,
  };
}
