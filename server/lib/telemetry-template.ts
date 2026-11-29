/**
 * Telemetry Template
 * Exposes the generated code for the target project's `.agent/telemetry.ts`.
 */
export const TELEMETRY_TEMPLATE = `/**
 * Self-Architecting Telemetry (SAT) Hook
 * Runs inside user projects to monitor API payload type matches, unhandled database errors,
 * and compiler diagnostic failures. Writes to .agent/health-report.json.
 */

import fs from 'fs';
import path from 'path';

const HEALTH_REPORT_PATH = path.join(process.cwd(), '.agent', 'health-report.json');

// Initialize .agent folder
if (!fs.existsSync(path.dirname(HEALTH_REPORT_PATH))) {
  fs.mkdirSync(path.dirname(HEALTH_REPORT_PATH), { recursive: true });
}

interface TelemetryReport {
  projectName: string;
  lastUpdated: string;
  errors: Array<{
    type: 'compiler' | 'runtime' | 'db_schema' | 'api_mismatch';
    message: string;
    details?: string;
    timestamp: string;
  }>;
  status: 'healthy' | 'issues';
}

function readReport(): TelemetryReport {
  if (fs.existsSync(HEALTH_REPORT_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(HEALTH_REPORT_PATH, 'utf-8'));
    } catch {}
  }
  return {
    projectName: process.env.PROJECT_NAME || 'MantraProject',
    lastUpdated: new Date().toISOString(),
    errors: [],
    status: 'healthy'
  };
}

function writeReport(report: TelemetryReport) {
  report.lastUpdated = new Date().toISOString();
  report.status = report.errors.length > 0 ? 'issues' : 'healthy';
  fs.writeFileSync(HEALTH_REPORT_PATH, JSON.stringify(report, null, 2), 'utf-8');
}

/**
 * Logs a diagnostic error to the local health report
 */
export function logTelemetryError(
  type: 'compiler' | 'runtime' | 'db_schema' | 'api_mismatch',
  message: string,
  details?: string
) {
  const report = readReport();
  
  // Add error to log
  report.errors.push({
    type,
    message,
    details,
    timestamp: new Date().toISOString()
  });

  // Limit error log size to 25 items
  if (report.errors.length > 25) {
    report.errors.shift();
  }

  writeReport(report);

  // Send telemetry back to Mantra Forge server if opted-in
  if (process.env.MANTRA_TELEMETRY_OPT_IN === 'true') {
    const serverUrl = process.env.MANTRA_SERVER_URL || 'http://localhost:3000';
    fetch(\`\${serverUrl}/api/telemetry/report\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: report.projectName,
        error: { type, message, details }
      })
    }).catch(() => {
      // Fail silently if server is unreachable
    });
  }
}

/**
 * Express middleware to capture payload type mismatches or schema validation exceptions
 */
export function expressTelemetryMiddleware(err: any, req: any, res: any, next: any) {
  if (err) {
    const isZod = err.name === 'ZodError' || err.issues;
    const type = isZod ? 'api_mismatch' : 'runtime';
    logTelemetryError(type, err.message || 'Unknown Server Error', JSON.stringify(err.stack || err));
  }
  next(err);
}

/**
 * Hono middleware to capture validation discrepancies
 */
export async function honoTelemetryMiddleware(c: any, next: any) {
  try {
    await next();
  } catch (err: any) {
    const type = err.status === 400 ? 'api_mismatch' : 'runtime';
    logTelemetryError(type, err.message || 'Hono Server Exception', err.stack);
    throw err;
  }
}

/**
 * Clears the health report errors (e.g. after successful rebuild)
 */
export function clearTelemetryHealth() {
  const report = readReport();
  report.errors = [];
  writeReport(report);
}
`;
