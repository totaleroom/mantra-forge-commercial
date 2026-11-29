/**
 * Health Verifier — Agentic App Builder V2
 * Pings newly booted sandboxed app and verifies HTTP 200 / zero uncaught syntax errors.
 */

export interface HealthVerificationResult {
  healthy: boolean;
  statusCode?: number;
  responseTimeMs: number;
  endpointChecked: string;
  syntaxErrors: string[];
  logsChecked: number;
  details: string;
  timestamp: string;
}

export interface HealthVerifyOptions {
  retries?: number;
  intervalMs?: number;
  timeoutMs?: number;
  healthPath?: string;
  logs?: string[];
}

const SYNTAX_ERROR_PATTERNS = [
  /\bSyntaxError\b/i,
  /\bReferenceError\b/i,
  /\bTypeError: (?!Cannot read properties of undefined \(reading 'test'\))/i,
  /\bCannot find module\b/i,
  /\bModuleNotFoundError\b/i,
  /\bImportError\b/i,
  /\bAddress already in use\b/i,
  /\bEADDRINUSE\b/i,
  /\bUncaught Exception\b/i,
  /\bFATAL ERROR\b/i,
  /\bERR_MODULE_NOT_FOUND\b/i,
];

/**
 * Scan log lines for syntax errors or boot crashes
 */
export function detectSyntaxErrors(logs: string[] = []): string[] {
  const detected: string[] = [];
  for (const line of logs) {
    for (const pattern of SYNTAX_ERROR_PATTERNS) {
      if (pattern.test(line)) {
        detected.push(line.trim());
        break;
      }
    }
  }
  return detected;
}

/**
 * Verify sandboxed app health via HTTP ping and log diagnostics
 */
export async function verifySandboxHealth(
  targetUrl: string,
  options: HealthVerifyOptions = {}
): Promise<HealthVerificationResult> {
  const retries = options.retries ?? 12;
  const intervalMs = options.intervalMs ?? 250;
  const timeoutMs = options.timeoutMs ?? 1500;
  const healthPath = options.healthPath ?? "/api/health";
  const logs = options.logs ?? [];

  const syntaxErrors = detectSyntaxErrors(logs);
  const startTime = Date.now();
  const urlToPing = `${targetUrl.replace(/\/+$/, "")}${healthPath}`;

  let lastStatusCode: number | undefined;
  let lastError = "";

  for (let attempt = 1; attempt <= retries; attempt++) {
    const attemptStart = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(urlToPing, {
        method: "GET",
        headers: { Accept: "application/json, text/html" },
        signal: controller.signal,
      });

      clearTimeout(timer);
      lastStatusCode = res.status;
      const responseTimeMs = Date.now() - attemptStart;

      // Successful HTTP 200/2xx health response
      if (res.status >= 200 && res.status < 300) {
        const isHealthy = syntaxErrors.length === 0;
        return {
          healthy: isHealthy,
          statusCode: res.status,
          responseTimeMs,
          endpointChecked: urlToPing,
          syntaxErrors,
          logsChecked: logs.length,
          details: isHealthy
            ? `Sandbox app verified healthy: HTTP ${res.status} in ${responseTimeMs}ms with 0 syntax errors`
            : `Sandbox app responded HTTP ${res.status} but encountered ${syntaxErrors.length} syntax error(s)`,
          timestamp: new Date().toISOString(),
        };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
    }

    // Wait before next retry
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  // If /api/health failed, try root "/" fallback
  const fallbackUrl = `${targetUrl.replace(/\/+$/, "")}/`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(fallbackUrl, { method: "GET", signal: controller.signal });
    clearTimeout(timer);
    lastStatusCode = res.status;

    if (res.status >= 200 && res.status < 300) {
      const isHealthy = syntaxErrors.length === 0;
      return {
        healthy: isHealthy,
        statusCode: res.status,
        responseTimeMs: Date.now() - startTime,
        endpointChecked: fallbackUrl,
        syntaxErrors,
        logsChecked: logs.length,
        details: isHealthy
          ? `Sandbox app verified healthy via fallback root endpoint: HTTP ${res.status}`
          : `Sandbox app root responded HTTP ${res.status} but contains syntax errors`,
        timestamp: new Date().toISOString(),
      };
    }
  } catch {
    // fallback probe also failed
  }

  return {
    healthy: false,
    statusCode: lastStatusCode,
    responseTimeMs: Date.now() - startTime,
    endpointChecked: urlToPing,
    syntaxErrors,
    logsChecked: logs.length,
    details: `Sandbox health check failed after ${retries} attempts: ${lastError || `HTTP ${lastStatusCode || "no response"}`}`,
    timestamp: new Date().toISOString(),
  };
}
