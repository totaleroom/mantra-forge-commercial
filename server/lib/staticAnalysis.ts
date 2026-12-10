import fs from 'fs';
import path from 'path';

export interface ScanFinding {
  file: string;
  ruleId: string;
  severity: 'info' | 'warning' | 'error';
  line: number;
  message: string;
  snippet?: string;
}

export interface AnalysisReport {
  summary: {
    totalFilesScanned: number;
    errors: number;
    warnings: number;
    infos: number;
  };
  findings: ScanFinding[];
}

// Recursively find all files in a directory excluding common build/dependency folders
async function globFiles(dir: string, baseDir: string = dir): Promise<string[]> {
  let results: string[] = [];
  let list;
  try {
    list = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (_err) {
    return results;
  }

  for (const file of list) {
    const filePath = path.join(dir, file.name);
    const relativePath = path.relative(baseDir, filePath);

    // Skip directories to ignore
    if (file.isDirectory()) {
      if (
        file.name === 'node_modules' ||
        file.name === 'dist' ||
        file.name === '.git' ||
        file.name === '.github' ||
        file.name === 'public'
      ) {
        continue;
      }
      const subResults = await globFiles(filePath, baseDir);
      results = results.concat(subResults);
    } else {
      // Analyze file extensions we care about
      const ext = path.extname(file.name);
      if (['.ts', '.tsx', '.js', '.jsx', '.md', '.json', '.yaml', '.yml', '.mdc'].includes(ext)) {
        results.push(relativePath);
      }
    }
  }
  return results;
}

export async function runStaticAnalysis(projectDir: string): Promise<AnalysisReport> {
  const files = await globFiles(projectDir);
  const findings: ScanFinding[] = [];
  let totalFilesScanned = 0;

  for (const relPath of files) {
    const fullPath = path.join(projectDir, relPath);
    totalFilesScanned++;

    let content = '';
    try {
      content = await fs.promises.readFile(fullPath, 'utf-8');
    } catch {
      continue;
    }

    const lines = content.split('\n');

    // Extensions & paths check
    const ext = path.extname(relPath);
    const isAgentFile = relPath.startsWith('.agent');

    // Loop through lines for line-by-line rules
    lines.forEach((lineText, index) => {
      const lineNum = index + 1;

      // 1. eval() usage check
      if (/\beval\s*\(/.test(lineText) && !lineText.includes('//') && !lineText.includes('/*')) {
        findings.push({
          file: relPath,
          ruleId: 'security/eval-usage',
          severity: 'error',
          line: lineNum,
          message:
            'Avoid using unsafe eval() function which leads to remote code execution vulnerabilities.',
          snippet: lineText.trim(),
        });
      }

      // 2. Hardcoded secret / API key pattern
      if (
        /(?:api[_-]?key|secret|password|auth[_-]?token)\s*[:=]\s*['"`][a-zA-Z0-9_-]{16,}['"`]/i.test(
          lineText
        ) &&
        !lineText.includes('process.env') &&
        !lineText.includes('ENV')
      ) {
        findings.push({
          file: relPath,
          ruleId: 'security/hardcoded-secret',
          severity: 'error',
          line: lineNum,
          message:
            'Potential hardcoded secret or API key. Store keys in environment variables (.env) instead.',
          snippet: lineText.trim().substring(0, 80),
        });
      }

      // 3. Empty catch blocks
      if (/catch\s*\(\s*\w+\s*\)\s*\{\s*\}/.test(lineText)) {
        findings.push({
          file: relPath,
          ruleId: 'style/empty-catch',
          severity: 'warning',
          line: lineNum,
          message: 'Empty catch block suppresses errors. Log or handle the exception properly.',
          snippet: lineText.trim(),
        });
      }
    });

    // File-level static analysis checks
    if (isAgentFile) {
      if (relPath.endsWith('.skill.md')) {
        // 4. Missing required Waza skill sections
        const requiredSections = [
          'OUTCOME CONTRACT',
          'USE WHEN',
          'DONE WHEN',
          'PRE-FLIGHT CHECKS',
          'EXECUTION STEPS',
          'FAILSAFE ROLLBACK PLAN',
          'EXIT CONDITIONS',
        ];

        requiredSections.forEach((section) => {
          if (!content.includes(section)) {
            findings.push({
              file: relPath,
              ruleId: 'agent/missing-skill-section',
              severity: 'warning',
              line: 1,
              message: `Waza Skill file is missing standard section header: "${section}".`,
            });
          }
        });

        // 5. Frontmatter check
        if (!content.startsWith('---')) {
          findings.push({
            file: relPath,
            ruleId: 'agent/missing-frontmatter',
            severity: 'error',
            line: 1,
            message: "Agent context/skill file must begin with '---' YAML Frontmatter block.",
          });
        }
      }
    }

    // 6. Security Check: Insecure input handlers (Express/Hono route handling without validation)
    if (ext === '.ts' || ext === '.js' || ext === '.tsx' || ext === '.jsx') {
      const hasReqJson = content.includes('req.json()') || content.includes('req.body');
      const hasZod = content.includes('zod') || content.includes('z.object');
      if (hasReqJson && !hasZod && (relPath.includes('routes') || relPath.includes('api'))) {
        findings.push({
          file: relPath,
          ruleId: 'security/unvalidated-body',
          severity: 'warning',
          line: 1,
          message:
            'Route handler retrieves request body/JSON without verifying payload schema (e.g. Zod). This can allow parameter injection or schema pollution.',
        });
      }
    }
  }

  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.filter((f) => f.severity === 'warning').length;
  const infos = findings.filter((f) => f.severity === 'info').length;

  return {
    summary: {
      totalFilesScanned,
      errors,
      warnings,
      infos,
    },
    findings,
  };
}
