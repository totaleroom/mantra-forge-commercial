/**
 * Post-Generation Validation Pipeline
 * 
 * Runs client-side quality checks on generated files BEFORE presenting results.
 * No external dependencies — pure JavaScript validation.
 */

// ═══════════════════════════════════════════════════
// INDIVIDUAL VALIDATORS
// ═══════════════════════════════════════════════════

/**
 * Check if file starts with valid YAML frontmatter (--- ... ---)
 * Returns { valid: boolean, detail: string }
 */
function checkYamlFrontmatter(content) {
  if (!content || typeof content !== 'string') {
    return { valid: false, detail: 'Empty content' };
  }

  const trimmed = content.trimStart();
  
  // Not all files require frontmatter — only .md and .skill.md files
  if (!trimmed.startsWith('---')) {
    return { valid: true, detail: 'No frontmatter expected', skipped: true };
  }

  // Find closing ---
  const secondDash = trimmed.indexOf('---', 3);
  if (secondDash === -1) {
    return { valid: false, detail: 'Unclosed YAML frontmatter — missing closing "---"' };
  }

  const yamlBlock = trimmed.substring(3, secondDash).trim();
  if (yamlBlock.length < 10) {
    return { valid: false, detail: 'YAML frontmatter block is suspiciously short' };
  }

  // Check for basic YAML structure (key: value pairs)
  const hasKeyValue = /^\s*\w[\w-]*\s*:/m.test(yamlBlock);
  if (!hasKeyValue) {
    return { valid: false, detail: 'YAML frontmatter contains no valid key-value pairs' };
  }

  return { valid: true, detail: 'Valid YAML frontmatter' };
}

/**
 * Find ```json fenced blocks and try JSON.parse on each
 * Returns { valid: boolean, detail: string, errors: string[] }
 */
function checkJsonBlocks(content) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };

  const jsonBlockRegex = /```json\s*\n([\s\S]*?)```/gi;
  const errors = [];
  let match;
  let blockCount = 0;

  while ((match = jsonBlockRegex.exec(content)) !== null) {
    blockCount++;
    const jsonStr = match[1].trim();
    try {
      JSON.parse(jsonStr);
    } catch (e) {
      const preview = jsonStr.substring(0, 60).replace(/\n/g, ' ');
      errors.push(`Block ${blockCount}: ${e.message} — "${preview}..."`);
    }
  }

  if (blockCount === 0) {
    return { valid: true, detail: 'No JSON blocks found', skipped: true };
  }

  return {
    valid: errors.length === 0,
    detail: errors.length === 0
      ? `${blockCount} JSON block(s) valid`
      : `${errors.length}/${blockCount} JSON block(s) have syntax errors`,
    errors
  };
}

/**
 * Detect common placeholder patterns that indicate incomplete generation
 * Returns { valid: boolean, detail: string, found: string[] }
 */
function checkNoPlaceholders(content, key) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };

  // session orchestration skill may use [FILL] markers intentionally
  if (key === 'session_md') {
    return { valid: true, detail: '[FILL] allowed in session skill', skipped: true };
  }

  const patterns = [
    { regex: /\[FILL\]/gi, label: '[FILL]' },
    { regex: /\[TODO\]/gi, label: '[TODO]' },
    { regex: /\[INSERT[\s_].*?\]/gi, label: '[INSERT...]' },
    { regex: /YOUR[-_]?API[-_]?KEY[-_]?HERE/gi, label: 'YOUR_API_KEY_HERE' },
    { regex: /PLACEHOLDER/gi, label: 'PLACEHOLDER' },
    { regex: /CHANGE[-_]?ME/gi, label: 'CHANGE_ME' },
    { regex: /xxx+/gi, label: 'xxx' },
    { regex: /your[-_]?secret[-_]?here/gi, label: 'your-secret-here' },
    { regex: /REPLACE[-_]?THIS/gi, label: 'REPLACE_THIS' },
  ];

  const found = [];
  for (const p of patterns) {
    const matches = content.match(p.regex);
    if (matches && matches.length > 0) {
      // Skip CHANGE_ME if it appears in .env.example context (it's expected there)
      if (p.label === 'CHANGE_ME' && content.includes('.env')) continue;
      found.push(`${p.label} (×${matches.length})`);
    }
  }

  return {
    valid: found.length === 0,
    detail: found.length === 0
      ? 'No placeholders detected'
      : `${found.length} placeholder pattern(s) found`,
    found
  };
}

/**
 * Check minimum content length — very short files likely indicate truncation
 * Returns { valid: boolean, detail: string }
 */
function checkMinLength(content, key) {
  if (!content) return { valid: false, detail: 'Empty file' };

  const len = content.trim().length;

  // Config files can be short
  const shortAllowed = ['env_example', 'auth_client_ts', 'cursor_mdc', 'windsurf_rules', 'clinerules', 'git_ignore', 'tailwind_config', 'tsconfig_json', 'package_json', 'index_html', 'vitest_smoke'];
  const threshold = shortAllowed.includes(key) ? 100 : 200;

  if (len < threshold) {
    return { valid: false, detail: `Content is only ${len} chars — likely truncated (min: ${threshold})` };
  }

  return { valid: true, detail: `${len.toLocaleString()} chars` };
}

/**
 * Check for obvious code syntax issues (unmatched braces, unclosed strings)
 * Lightweight — not a real parser, just catches egregious issues
 * Returns { valid: boolean, detail: string }
 */
function checkBasicSyntax(content, key) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };

  // Only check TypeScript/JavaScript files
  const codeFiles = [
    'harness_ts', 'mcp_server', 'rag_ts', 'auth_ts', 'auth_client_ts', 'auth_handler_ts',
    'app_layout', 'app_page', 'prisma_schema', 'vite_config', 'src_main', 'src_app',
    'server_index', 'server_lib_prisma', 'api_client', 'server_routes_resource', 'src_resource_list',
  ];
  if (!codeFiles.includes(key)) {
    return { valid: true, detail: 'Non-code file', skipped: true };
  }

  const issues = [];

  // Count braces
  const openBraces = (content.match(/\{/g) || []).length;
  const closeBraces = (content.match(/\}/g) || []).length;
  if (Math.abs(openBraces - closeBraces) > 2) {
    issues.push(`Brace mismatch: ${openBraces} open vs ${closeBraces} close`);
  }

  // Count parens
  const openParens = (content.match(/\(/g) || []).length;
  const closeParens = (content.match(/\)/g) || []).length;
  if (Math.abs(openParens - closeParens) > 2) {
    issues.push(`Paren mismatch: ${openParens} open vs ${closeParens} close`);
  }

  // Check for "import" without "from" (truncated imports)
  const truncatedImport = /^import\s+\{[^}]*$/m.test(content);
  if (truncatedImport) {
    issues.push('Truncated import statement detected');
  }

  return {
    valid: issues.length === 0,
    detail: issues.length === 0 ? 'Basic syntax OK' : issues.join('; '),
    issues
  };
}


/**
 * Verify that schema_ts (database schema) contains the name of all entities defined in the blueprint meta.entities.
 */
function checkEntityCoverage(files, meta) {
  if (!meta || !meta.entities || meta.entities.length === 0) return { valid: true, detail: 'No entities defined in blueprint', skipped: true };
  const schemaContent = files['schema_md'] || files['prisma_schema'];
  if (!schemaContent) return { valid: true, detail: 'No schema file to check', skipped: true };
  
  const missing = [];
  for (const entity of meta.entities) {
    const entityName = typeof entity === 'object' ? entity.name : entity;
    const regex = new RegExp(`\\b${entityName}\\b`, 'i');
    if (!regex.test(schemaContent)) {
      missing.push(entityName);
    }
  }
  
  if (missing.length > 0) {
    return { valid: false, detail: `Schema is missing entities: ${missing.join(', ')}` };
  }
  return { valid: true, detail: `All ${meta.entities.length} blueprint entities are covered in schema` };
}

/**
 * Verify that agents_md (AGENTS.md) references the primary framework and database selected.
 */
function checkTechStackConsistency(files, meta) {
  if (!meta || !meta.techStack) return { valid: true, detail: 'No tech stack defined in blueprint', skipped: true };
  const agentsContent = files['agents_md'];
  if (!agentsContent) return { valid: true, detail: 'No AGENTS.md file to check', skipped: true };
  
  const missing = [];
  const framework = meta.techStack.framework;
  const database = meta.techStack.database;
  
  if (framework && framework !== 'Let AI Decide') {
    const cleanFw = framework.split('+')[0].trim();
    const regex = new RegExp(cleanFw, 'i');
    if (!regex.test(agentsContent)) {
      missing.push(framework);
    }
  }
  
  if (database && database !== 'Let AI Decide') {
    const regex = new RegExp(database, 'i');
    if (!regex.test(agentsContent)) {
      missing.push(database);
    }
  }
  
  if (missing.length > 0) {
    return { valid: false, detail: `AGENTS.md does not reference expected tech stack: ${missing.join(', ')}` };
  }
  return { valid: true, detail: 'Tech stack matches AGENTS.md specifications' };
}

/**
 * Check that api_ts references schemas or DB entities.
 */
function checkCrossFileReferences(files) {
  const apiContent = files['api_conventions'];
  if (!apiContent) return { valid: true, detail: 'No api conventions file to check', skipped: true };
  
  const mentionsSchema = /schema|model|entity|database|type/i.test(apiContent);
  if (!mentionsSchema) {
    return { valid: false, detail: 'API conventions file does not refer to data schemas or entities' };
  }
  return { valid: true, detail: 'Cross-file references verified' };
}

import { validateEntityContract } from './contractValidator.js';
import { checkIRConsistency } from './irConsistency.js';
import { parseSchema } from './schema-reflector.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build-order consistency — verifies the phased build files reference the
 * ACTUAL project entities / key flows / framework rather than staying generic.
 * Returns per-file results keyed by bo_01 / bo_02 / bo_03.
 */
function checkBuildOrderConsistency(files, meta) {
  const entityList = (meta.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  const flows = meta.keyFlows || [];
  const framework = meta.techStack?.framework;
  const result = {};

  const bo01 = files['bo_01'] || '';
  if (bo01) {
    if (entityList.length === 0) {
      result.bo_01 = { valid: true, detail: 'No blueprint entities to verify', skipped: true };
    } else {
      const mentioned = entityList.filter((e) => new RegExp(`\\b${escapeRegex(e)}\\b`, 'i').test(bo01));
      result.bo_01 = mentioned.length > 0
        ? { valid: true, detail: `01-database names ${mentioned.length}/${entityList.length} blueprint entities` }
        : { valid: false, detail: `01-database does not name any blueprint entity (e.g. ${entityList.slice(0, 2).join(', ')})` };
    }
  }

  const bo02 = files['bo_02'] || '';
  if (bo02) {
    if (flows.length === 0) {
      result.bo_02 = { valid: true, detail: 'No key flows to verify', skipped: true };
    } else {
      const mentioned = flows.filter((f) => new RegExp(`\\b${escapeRegex(f)}\\b`, 'i').test(bo02));
      result.bo_02 = mentioned.length > 0
        ? { valid: true, detail: `02-backend references ${mentioned.length}/${flows.length} key flows` }
        : { valid: false, detail: `02-backend does not reference any key flow (e.g. ${flows.slice(0, 2).join(', ')})` };
    }
  }

  const bo03 = files['bo_03'] || '';
  if (bo03) {
    if (!framework || framework === 'Let AI Decide') {
      result.bo_03 = { valid: true, detail: 'No specific framework to verify', skipped: true };
    } else {
      const cleanFw = framework.split('+')[0].trim();
      result.bo_03 = (cleanFw && new RegExp(escapeRegex(cleanFw), 'i').test(bo03))
        ? { valid: true, detail: `03-frontend references selected framework (${cleanFw})` }
        : { valid: false, detail: `03-frontend does not reference the selected framework (${cleanFw})` };
    }
  }

  return result;
}

/**
 * Parse the generated prisma schema and confirm models cover blueprint entities.
 * Reuses the pure-JS parseSchema so this runs client-side with no toolchain.
 */
function checkPrismaParses(content, meta) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };
  let parsed;
  try {
    parsed = parseSchema(content);
  } catch (e) {
    return { valid: false, detail: `Prisma schema parse threw: ${e.message}` };
  }
  if (!parsed || parsed.entities.length === 0) {
    return { valid: false, detail: 'Prisma schema parsed but no models detected — possible syntax issue' };
  }
  const modelNames = new Set(parsed.entities.map((n) => String(n).replace(/[^a-zA-Z0-9]/g, '').toLowerCase()));
  const blueprint = (meta.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  const missing = blueprint.filter((e) => {
    const norm = String(e).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    return norm && !modelNames.has(norm);
  });
  if (missing.length > 0) {
    return { valid: false, detail: `Prisma schema missing models for: ${missing.slice(0, 5).join(', ')}` };
  }
  return { valid: true, detail: `Prisma schema parses — ${parsed.entities.length} model(s) detected` };
}

/**
 * Verify generated package.json is valid JSON with name + dependencies.
 */
function checkPackageJsonParses(content) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };
  const cleaned = String(content)
    .replace(/^\s*```json\s*\n?/i, '')
    .replace(/\n?```\s*$/, '')
    .trim();
  try {
    const pkg = JSON.parse(cleaned);
    if (!pkg.name) return { valid: false, detail: 'package.json missing "name" field' };
    if (!pkg.dependencies && !pkg.devDependencies) return { valid: false, detail: 'package.json missing dependencies' };
    const depCount = Object.keys(pkg.dependencies || {}).length + Object.keys(pkg.devDependencies || {}).length;
    return { valid: true, detail: `package.json valid — ${depCount} deps` };
  } catch (e) {
    return { valid: false, detail: `package.json JSON parse error: ${e.message}` };
  }
}

/**
 * Verify OpenAPI 3.1 YAML stub contains required top-level sections.
 */
function checkOpenApiSpec(content) {
  if (!content) return { valid: true, detail: 'No content', skipped: true };
  const text = String(content);
  const missing = [];
  if (!/openapi:\s*["']?3\.1/m.test(text)) missing.push('openapi 3.1');
  if (!/^info:/m.test(text)) missing.push('info');
  if (!/^paths:/m.test(text)) missing.push('paths');
  if (!/^components:/m.test(text)) missing.push('components');
  return {
    valid: missing.length === 0,
    detail: missing.length === 0 ? 'OpenAPI 3.1 structure valid' : `Missing OpenAPI section(s): ${missing.join(', ')}`,
  };
}

const CRITICAL_CHECK_NAMES = new Set([
  'Entity Contract (P2.1)',
  'Prisma Parse',
  'IR Duplicate Fields',
  'IR ↔ Prisma Alignment',
  'IR Vertical Slice',
  'package.json JSON',
  'JSON Blocks',
  'Basic Syntax',
  'OpenAPI 3.1 Spec',
]);

/**
 * Validate an entire generated context pack.
 * 
 * @param {Object} files - Map of { fileKey: content }
 * @param {Object} [meta] - Project blueprint metadata
 * @returns {Object} validationResults - Map of { fileKey: { status, checks } }
 *   status: 'pass' | 'warn' | 'fail'
 *   checks: Array of { name, valid, detail, ... }
 */
export function validatePack(files, meta) {
  const results = {};
  const tags = meta?.tags || {};
  const irCheck = checkIRConsistency(files, meta, tags);

  const coverageCheck = checkEntityCoverage(files, meta);
  const techStackCheck = checkTechStackConsistency(files, meta);
  const crossRefCheck = checkCrossFileReferences(files);
  const contractCheck = validateEntityContract(files, meta);
  const buildOrderChecks = checkBuildOrderConsistency(files, meta);

  for (const [key, content] of Object.entries(files)) {
    const checks = [
      { name: 'YAML Frontmatter', ...checkYamlFrontmatter(content) },
      { name: 'JSON Blocks', ...checkJsonBlocks(content) },
      { name: 'Placeholders', ...checkNoPlaceholders(content, key) },
      { name: 'Min Length', ...checkMinLength(content, key) },
      { name: 'Basic Syntax', ...checkBasicSyntax(content, key) },
    ];

    // Add semantic checks to specific files
    if (key === 'schema_md' || key === 'prisma_schema') {
      checks.push({ name: 'Entity Coverage', ...coverageCheck });
    }
    if (key === 'agents_md') {
      checks.push({ name: 'Tech Stack Consistency', ...techStackCheck });
    }
    if (key === 'api_conventions') {
      checks.push({ name: 'Cross-File References', ...crossRefCheck });
      checks.push({ name: 'Entity Contract (P2.1)', ...contractCheck });
    }
    if (key === 'openapi_yaml') {
      checks.push({ name: 'OpenAPI 3.1 Spec', ...checkOpenApiSpec(content) });
      checks.push({ name: 'Entity Contract (P2.1)', ...contractCheck });
    }
    if (key === 'schema_md' && !files.api_conventions && !files.openapi_yaml) {
      checks.push({ name: 'Entity Contract (P2.1)', ...contractCheck });
    }
    if (key === 'bo_01' || key === 'bo_02' || key === 'bo_03') {
      if (buildOrderChecks[key]) checks.push({ name: 'Build-Order Consistency', ...buildOrderChecks[key] });
    }
    if (key === 'prisma_schema') {
      checks.push({ name: 'Prisma Parse', ...checkPrismaParses(content, meta) });
      checks.push({ name: 'IR Duplicate Fields', ...irCheck.checks.duplicateFields });
      checks.push({ name: 'IR ↔ Prisma Alignment', ...irCheck.checks.irAlignment });
    }
    if (key === 'schema_md') {
      checks.push({ name: 'IR Schema Spec', ...irCheck.checks.irAlignment });
    }
    if (key === 'package_json') {
      checks.push({ name: 'package.json JSON', ...checkPackageJsonParses(content) });
      checks.push({ name: 'IR Package Tags', ...irCheck.checks.packageTags });
    }
    if (key === 'server_routes_resource') {
      checks.push({ name: 'IR Vertical Slice', ...irCheck.checks.verticalSlice });
    }
    if (key === 'src_resource_list') {
      checks.push({ name: 'Entity Contract (P2.1)', ...contractCheck });
    }

    // Filter out skipped checks for status calculation
    const activeChecks = checks.filter(c => !c.skipped);
    const failedChecks = activeChecks.filter(c => !c.valid);
    const failCount = failedChecks.length;
    const hasCriticalFailure = failedChecks.some(c => CRITICAL_CHECK_NAMES.has(c.name));

    let status = 'pass';
    if (failCount === 1 && !hasCriticalFailure) status = 'warn';
    if (failCount > 1 || hasCriticalFailure) status = 'fail';

    results[key] = { status, checks };
  }

  return results;
}

/**
 * Get a summary of validation results for display.
 * 
 * @param {Object} validationResults - Output of validatePack()
 * @returns {{ total, passed, warned, failed, passRate }}
 */
export function getValidationSummary(validationResults) {
  const entries = Object.values(validationResults);
  const total = entries.length;
  const passed = entries.filter(e => e.status === 'pass').length;
  const warned = entries.filter(e => e.status === 'warn').length;
  const failed = entries.filter(e => e.status === 'fail').length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  // Weighted quality score: pass=1, warn=0.5, fail=0 — a fairer "pack quality" grade than raw passRate.
  const score = total > 0 ? Math.round(((passed + warned * 0.5) / total) * 100) : 0;
  const gradeLabel = score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 60 ? 'Fair' : 'Needs work';

  return { total, passed, warned, failed, passRate, score, gradeLabel };
}
