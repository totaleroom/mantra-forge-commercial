/**
 * Post-generation boot readiness — verifies ZIP has minimum files for npm run dev.
 */
import { FMAP } from '../data/configConstants.js';
import { getIRConsistencyForExport } from './irConsistency.js';

const REQUIRED_KEYS_VITE = [
  'package_json',
  'vite_config',
  'index_html',
  'src_main',
  'src_app',
  'server_index',
  'prisma_schema',
];

const REQUIRED_KEYS_NEXT = [
  'package_json',
  'prisma_schema',
];

function validatePackageJson(pkg) {
  const issues = [];
  if (!pkg) return issues;
  try {
    const parsed = typeof pkg === 'string' ? JSON.parse(pkg) : pkg;
    if (!parsed.name) issues.push('package.json missing "name"');
    if (!parsed.scripts?.dev) issues.push('package.json scripts.dev');
    if (!parsed.dependencies && !parsed.devDependencies) {
      issues.push('package.json has no dependencies');
    }
  } catch {
    issues.push('package.json (invalid JSON)');
  }
  return issues;
}

function validatePrismaSchema(content) {
  const issues = [];
  if (!content || String(content).trim().length < 10) return issues;
  const text = String(content);
  if (!/\b(generator|datasource)\b/.test(text)) {
    issues.push('prisma/schema.prisma missing generator or datasource block');
  }
  if (!/\bmodel\s+\w+/.test(text)) {
    issues.push('prisma/schema.prisma has no model definitions');
  }
  return issues;
}

export function checkBootReadiness(gen, meta = {}, tags = {}) {
  const frontend = tags?.frontend?.[0] || meta?.techStack?.framework || '';
  const isNext = /next/i.test(frontend);
  const required = isNext ? REQUIRED_KEYS_NEXT : REQUIRED_KEYS_VITE;

  const missing = [];
  const present = [];

  for (const key of required) {
    const content = gen[key];
    if (content && String(content).trim().length > 10) {
      present.push(FMAP[key]?.fn || key);
    } else {
      missing.push(FMAP[key]?.fn || key);
    }
  }

  missing.push(...validatePackageJson(gen.package_json));
  missing.push(...validatePrismaSchema(gen.prisma_schema));

  return {
    ready: missing.length === 0,
    missing,
    present,
    stack: isNext ? 'next' : 'vite-hono',
  };
}

export function getExportReadiness(gen, validationResults, meta, tags) {
  const boot = checkBootReadiness(gen, meta, tags);
  const ir = getIRConsistencyForExport(gen, meta, tags);
  const entries = validationResults ? Object.values(validationResults) : [];
  const failCount = entries.filter((v) => v.status === 'fail').length;
  const warnCount = entries.filter((v) => v.status === 'warn').length;

  const warnings = [];
  if (failCount > 0) warnings.push('Fix validation failures before export');
  if (!boot.ready && boot.missing.length) warnings.push(`Missing boot files: ${boot.missing.join(', ')}`);
  if (!ir.valid && ir.warnings.length) warnings.push(...ir.warnings);

  return {
    boot,
    ir,
    validation: { failCount, warnCount, ok: failCount === 0 },
    canExport: boot.ready && failCount === 0 && ir.valid,
    warnings,
  };
}
