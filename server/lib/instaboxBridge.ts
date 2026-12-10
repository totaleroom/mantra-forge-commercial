import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';

export const MAX_PREVIEW_GZIP_BYTES = 900 * 1024; // 900 KB hard ceiling per instabox exec --stdin rule
export const DEFAULT_RESERVED_PORTS = [3000, 3001, 8088];
export const PREVIEW_PORT_MIN = 4100;
export const PREVIEW_PORT_MAX = 4999;
export const PREVIEW_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const INSTABOX_API_BASE = 'https://api.instabox.sh';

export type InstaboxTransportMode = 'cli' | 'api' | 'unconfigured';

export interface PreviewBundleFile {
  path: string;
  content: string;
}

export interface InstaboxTransportInfo {
  mode: InstaboxTransportMode;
  cliPath: string | null;
  hasApiKey: boolean;
  instanceName: string;
  reservedPorts: number[];
  maxGzipBytes: number;
}

export interface InstaboxMetalStatus {
  transport: InstaboxTransportMode;
  instanceName: string;
  reachable: boolean;
  state: string; // "running" | "suspended" | "unconfigured" | "error"
  specs?: string;
  publishedPorts?: Array<{ port: number; url?: string }>;
  message: string;
}

export interface InstaboxDeployResult {
  slug: string;
  port: number;
  previewUrl: string;
  transport: 'cli' | 'api';
  sizeBytes: number;
  remoteDir: string;
}

const SAFE_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/;

export function isValidPreviewSlug(slug: string): boolean {
  return SAFE_SLUG_REGEX.test(slug);
}

export function toSafePreviewSlug(input: string, suffix?: string): string {
  const base =
    String(input || 'preview')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'preview';

  const tail = suffix
    ? String(suffix)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 8)
    : '';

  const candidate = tail ? `${base}-${tail}` : base;
  const trimmed = candidate.replace(/^-+|-+$/g, '').slice(0, 48);
  if (trimmed.length < 3) return `${trimmed || 'app'}-prv`;
  return trimmed;
}

export function getReservedPorts(): number[] {
  const fromEnv = String(process.env.INSTABOX_RESERVED_PORTS || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 65535);
  return Array.from(new Set([...DEFAULT_RESERVED_PORTS, ...fromEnv])).sort((a, b) => a - b);
}

export function getInstanceName(): string {
  const raw = String(process.env.INSTABOX_INSTANCE || 'metal')
    .trim()
    .toLowerCase();
  return /^[a-z0-9-]{1,32}$/.test(raw) ? raw : 'metal';
}

export function resolveInstaboxCliPath(): string | null {
  const candidates: string[] = [];
  const envBin = String(process.env.INSTABOX_BIN || '').trim();
  if (envBin) candidates.push(envBin);

  const homeLocal = path.join(os.homedir(), '.local', 'bin', 'instabox');
  candidates.push(homeLocal);
  candidates.push('/usr/local/bin/instabox');

  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // keep searching
    }
  }
  return null;
}

export function detectInstaboxTransport(): InstaboxTransportInfo {
  const cliPath = resolveInstaboxCliPath();
  const hasApiKey = Boolean(String(process.env.INSTABOX_API_KEY || '').trim());
  const mode: InstaboxTransportMode = cliPath ? 'cli' : hasApiKey ? 'api' : 'unconfigured';

  return {
    mode,
    cliPath,
    hasApiKey,
    instanceName: getInstanceName(),
    reservedPorts: getReservedPorts(),
    maxGzipBytes: MAX_PREVIEW_GZIP_BYTES,
  };
}

export function pickAvailablePreviewPort(activePorts: number[] = []): number {
  const blocked = new Set<number>([...getReservedPorts(), ...activePorts]);
  for (let port = PREVIEW_PORT_MIN; port <= PREVIEW_PORT_MAX; port++) {
    if (!blocked.has(port)) return port;
  }
  throw new Error(
    'Tidak ada port preview tersedia di rentang 4100-4999. Hentikan preview lama terlebih dahulu.'
  );
}

/**
 * Validates and normalizes a relative file path inside a tar archive.
 * Rejects path traversal (`..`), absolute paths, backslashes, and NUL bytes.
 */
export function sanitizeTarEntryPath(rawPath: string): string {
  const normalized = String(rawPath || '')
    .replace(/\\/g, '/')
    .trim();
  if (!normalized || normalized.includes('\0')) {
    throw new Error(`Nama file preview tidak valid: "${rawPath}"`);
  }
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Path absolut ditolak di bundle preview: "${rawPath}"`);
  }
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0 || segments.some((seg) => seg === '.' || seg === '..')) {
    throw new Error(`Path traversal ditolak di bundle preview: "${rawPath}"`);
  }
  const joined = segments.join('/');
  if (Buffer.byteLength(joined, 'utf8') > 99) {
    throw new Error(`Nama file preview terlalu panjang (>99 byte): "${joined}"`);
  }
  return joined;
}

/**
 * Pure deterministic USTAR tar + gzip packer (zero external dependencies).
 * Strictly enforces MAX_PREVIEW_GZIP_BYTES (900 KB).
 */
export function createPreviewTarGzBuffer(
  files: PreviewBundleFile[],
  maxBytes: number = MAX_PREVIEW_GZIP_BYTES
): { buffer: Buffer; sizeBytes: number; fileCount: number } {
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('Minimal satu file diperlukan untuk membuat bundle preview.');
  }

  const chunks: Buffer[] = [];

  for (const file of files) {
    const safeName = sanitizeTarEntryPath(file.path);
    const data = Buffer.from(String(file.content ?? ''), 'utf8');
    const header = Buffer.alloc(512, 0);

    // Name (0..99)
    header.write(safeName, 0, Math.min(Buffer.byteLength(safeName, 'utf8'), 100), 'utf8');
    // Mode (100..107): 0000644\0
    header.write('0000644\0', 100, 8, 'ascii');
    // UID / GID (108..123)
    header.write('0000000\0', 108, 8, 'ascii');
    header.write('0000000\0', 116, 8, 'ascii');
    // Size in octal (124..135)
    header.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii');
    // Mtime in octal (136..147)
    const mtime = Math.floor(Date.now() / 1000);
    header.write(`${mtime.toString(8).padStart(11, '0')}\0`, 136, 12, 'ascii');
    // Checksum placeholder: 8 spaces (148..155)
    header.fill(0x20, 148, 156);
    // Typeflag '0' (regular file) (156)
    header.write('0', 156, 1, 'ascii');
    // USTAR magic + version (257..264)
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');

    // Compute unsigned byte checksum
    let sum = 0;
    for (let i = 0; i < 512; i++) {
      sum += header[i];
    }
    header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');

    chunks.push(header);
    chunks.push(data);

    const remainder = data.length % 512;
    if (remainder !== 0) {
      chunks.push(Buffer.alloc(512 - remainder, 0));
    }
  }

  // Two 512-byte zero blocks terminate a tar archive
  chunks.push(Buffer.alloc(1024, 0));

  const tarBuffer = Buffer.concat(chunks);
  const gzBuffer = zlib.gzipSync(tarBuffer, { level: 9 });

  if (gzBuffer.length > maxBytes) {
    throw new Error(
      `Ukuran bundle preview (${Math.ceil(gzBuffer.length / 1024)} KB) melebihi batas maksimum InstaBox (${Math.floor(maxBytes / 1024)} KB).`
    );
  }

  return {
    buffer: gzBuffer,
    sizeBytes: gzBuffer.length,
    fileCount: files.length,
  };
}

export function buildPreviewBundleFiles(params: {
  projectName: string;
  slug: string;
  mockupHtml: string;
  stack?: Record<string, string>;
  fileCount?: number;
}): PreviewBundleFile[] {
  const html = String(params.mockupHtml || '').trim();
  if (!html) {
    throw new Error('HTML preview kosong. Bangun bundle terlebih dahulu sebelum deploy preview.');
  }

  const manifest = {
    projectName: params.projectName,
    slug: params.slug,
    generatedAt: new Date().toISOString(),
    ttlHours: 24,
    stack: params.stack || {},
    handoffFileCount: params.fileCount || 0,
    poweredBy: 'Mantra Forge Preview Bridge',
  };

  const readme = [
    `# ${params.projectName} — Temporary Interactive Preview`,
    `Slug: ${params.slug}`,
    `Generated: ${manifest.generatedAt}`,
    `TTL: 24 hours`,
    ``,
    `Manual InstaBox bridge deployment:`,
    `  mkdir -p ./preview-${params.slug} && tar -xzf preview-${params.slug}.tar.gz -C ./preview-${params.slug}`,
    `  cd ~/projects/preview-bridge && python3 bridge.py new ./preview-${params.slug} --name ${params.slug}`,
  ].join('\n');

  return [
    { path: 'index.html', content: html },
    { path: 'manifest.json', content: JSON.stringify(manifest, null, 2) },
    { path: 'README-PREVIEW.txt', content: readme },
  ];
}

export function buildManualBridgeCommand(slug: string): string {
  const safe = isValidPreviewSlug(slug) ? slug : toSafePreviewSlug(slug);
  return `mkdir -p /tmp/preview-${safe} && tar -xzf ~/Downloads/preview-${safe}.tar.gz -C /tmp/preview-${safe} && cd ~/projects/preview-bridge && python3 bridge.py new /tmp/preview-${safe} --name ${safe}`;
}

interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

function runCliArgs(
  cliPath: string,
  args: string[],
  options?: { stdinBuffer?: Buffer; timeoutMs?: number }
): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(cliPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const timeoutMs = options?.timeoutMs ?? 25000;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(
          new Error(
            `Perintah InstaBox CLI melebihi batas waktu (${Math.round(timeoutMs / 1000)} detik).`
          )
        );
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
    child.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          code: code ?? 1,
          stdout: Buffer.concat(stdoutChunks).toString('utf8'),
          stderr: Buffer.concat(stderrChunks).toString('utf8'),
        });
      }
    });

    if (options?.stdinBuffer) {
      child.stdin.write(options.stdinBuffer);
    }
    child.stdin.end();
  });
}

function extractPublishedUrl(rawOutput: string, port: number): string | null {
  const direct = rawOutput.match(/https:\/\/[a-z0-9.-]+\.instabox\.tech\/?/i);
  if (direct) return direct[0].endsWith('/') ? direct[0] : `${direct[0]}/`;

  try {
    const parsed = JSON.parse(rawOutput);
    const url = parsed?.url || parsed?.https_url || parsed?.publicUrl || parsed?.data?.url;
    if (typeof url === 'string' && url.startsWith('https://')) {
      return url.endsWith('/') ? url : `${url}/`;
    }
    const hostname = parsed?.hostname || parsed?.domain;
    if (typeof hostname === 'string' && hostname.includes('instabox')) {
      return `https://${port}-${hostname.replace(/^https?:\/\//, '')}/`;
    }
  } catch {
    // not JSON
  }
  return null;
}

export async function getInstaboxMetalStatus(): Promise<InstaboxMetalStatus> {
  const info = detectInstaboxTransport();

  if (info.mode === 'unconfigured') {
    return {
      transport: 'unconfigured',
      instanceName: info.instanceName,
      reachable: false,
      state: 'unconfigured',
      specs: '4 vCPU · 8 GB RAM · 20 GB Disk (auto-suspend 30m)',
      message:
        'CLI lokal (~/.local/bin/instabox) dan env INSTABOX_API_KEY belum terdeteksi di host ini. Anda tetap bisa mengunduh tarball preview (<= 900 KB) untuk bridge.py.',
    };
  }

  if (info.mode === 'cli' && info.cliPath) {
    try {
      const res = await runCliArgs(info.cliPath, ['get', info.instanceName, '--json'], {
        timeoutMs: 12000,
      });
      if (res.code !== 0) {
        return {
          transport: 'cli',
          instanceName: info.instanceName,
          reachable: false,
          state: 'error',
          message: res.stderr.trim() || res.stdout.trim() || 'Gagal membaca status instabox metal.',
        };
      }
      let state = 'running';
      let publishedPorts: Array<{ port: number; url?: string }> = [];
      try {
        const parsed = JSON.parse(res.stdout);
        state = String(parsed?.status || parsed?.state || 'running').toLowerCase();
        if (Array.isArray(parsed?.ports)) {
          publishedPorts = parsed.ports
            .map((p: any) => ({
              port: Number(p?.port ?? p),
              url: typeof p?.url === 'string' ? p.url : undefined,
            }))
            .filter((p: any) => Number.isInteger(p.port));
        }
      } catch {
        // non-JSON output
      }
      return {
        transport: 'cli',
        instanceName: info.instanceName,
        reachable: true,
        state,
        specs: '4 vCPU · 8 GB RAM · 20 GB Disk',
        publishedPorts,
        message:
          state === 'suspended'
            ? 'InstaBox metal dalam mode SUSPENDED — akan bangun otomatis saat preview dideploy.'
            : `InstaBox ${info.instanceName} aktif via CLI lokal.`,
      };
    } catch (err) {
      return {
        transport: 'cli',
        instanceName: info.instanceName,
        reachable: false,
        state: 'error',
        message: err instanceof Error ? err.message : 'Gagal menjalankan InstaBox CLI.',
      };
    }
  }

  // API mode
  const apiKey = String(process.env.INSTABOX_API_KEY || '').trim();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(
      `${INSTABOX_API_BASE}/v1/instances/${encodeURIComponent(info.instanceName)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    const text = await res.text();
    if (!res.ok) {
      return {
        transport: 'api',
        instanceName: info.instanceName,
        reachable: false,
        state: 'error',
        message: `InstaBox API mengembalikan HTTP ${res.status}: ${text.slice(0, 160)}`,
      };
    }
    let state = 'running';
    try {
      const parsed = JSON.parse(text);
      state = String(
        parsed?.status || parsed?.state || parsed?.data?.status || 'running'
      ).toLowerCase();
    } catch {
      // ignore
    }
    return {
      transport: 'api',
      instanceName: info.instanceName,
      reachable: true,
      state,
      specs: '4 vCPU · 8 GB RAM · 20 GB Disk',
      message:
        state === 'suspended'
          ? 'InstaBox metal SUSPENDED — akan bangun otomatis saat request exec/deploy dikirim.'
          : `Terhubung ke InstaBox ${info.instanceName} via API HTTPS.`,
    };
  } catch (err) {
    return {
      transport: 'api',
      instanceName: info.instanceName,
      reachable: false,
      state: 'error',
      message: err instanceof Error ? err.message : 'Gagal menghubungi api.instabox.sh.',
    };
  }
}

async function deployViaCli(params: {
  cliPath: string;
  instanceName: string;
  slug: string;
  port: number;
  tarGzBuffer: Buffer;
}): Promise<InstaboxDeployResult> {
  const { cliPath, instanceName, slug, port, tarGzBuffer } = params;
  if (!isValidPreviewSlug(slug)) {
    throw new Error(`Slug preview tidak valid: "${slug}"`);
  }
  const remoteDir = `/data/home/previews/${slug}`;

  // 1. Stream tar+gzip via --stdin (strictly argv array, no shell interpolation of slug)
  const unpackRes = await runCliArgs(
    cliPath,
    [
      'exec',
      instanceName,
      '--stdin',
      '--',
      'sh',
      '-c',
      'mkdir -p "/data/home/previews/$1/site" && tar -xzf - -C "/data/home/previews/$1/site"',
      '_',
      slug,
    ],
    { stdinBuffer: tarGzBuffer, timeoutMs: 30000 }
  );

  if (unpackRes.code !== 0) {
    throw new Error(
      `Gagal mengunggah bundle preview ke InstaBox metal: ${unpackRes.stderr.trim() || unpackRes.stdout.trim() || `exit ${unpackRes.code}`}`
    );
  }

  // 2. Start detached Python HTTP server & record PID
  const startRes = await runCliArgs(
    cliPath,
    [
      'exec',
      instanceName,
      '--',
      'sh',
      '-c',
      'DIR="/data/home/previews/$1"; PORT="$2"; if [ -f "$DIR/server.pid" ]; then kill "$(cat "$DIR/server.pid")" 2>/dev/null || true; fi; nohup python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIR/site" > "$DIR/server.log" 2>&1 & echo $! > "$DIR/server.pid"',
      '_',
      slug,
      String(port),
    ],
    { timeoutMs: 20000 }
  );

  if (startRes.code !== 0) {
    throw new Error(
      `Gagal menyalakan http.server di port ${port}: ${startRes.stderr.trim() || startRes.stdout.trim()}`
    );
  }

  // 3. Publish port via HTTPS
  const pubRes = await runCliArgs(cliPath, ['port', 'publish', instanceName, String(port)], {
    timeoutMs: 20000,
  });

  if (pubRes.code !== 0) {
    throw new Error(
      `Gagal mempublikasikan port ${port}: ${pubRes.stderr.trim() || pubRes.stdout.trim()}`
    );
  }

  const previewUrl =
    extractPublishedUrl(`${pubRes.stdout}\n${pubRes.stderr}`, port) ||
    `https://${port}-${instanceName}.instabox.tech/`;

  return {
    slug,
    port,
    previewUrl,
    transport: 'cli',
    sizeBytes: tarGzBuffer.length,
    remoteDir: `${remoteDir}/site`,
  };
}

async function deployViaApi(params: {
  apiKey: string;
  instanceName: string;
  slug: string;
  port: number;
  tarGzBuffer: Buffer;
}): Promise<InstaboxDeployResult> {
  const { apiKey, instanceName, slug, port, tarGzBuffer } = params;
  if (!isValidPreviewSlug(slug)) {
    throw new Error(`Slug preview tidak valid: "${slug}"`);
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  const b64 = tarGzBuffer.toString('base64');
  const execCmd = [
    'sh',
    '-c',
    'DIR="/data/home/previews/$1"; PORT="$2"; mkdir -p "$DIR/site" && printf "%s" "$3" | base64 -d | tar -xzf - -C "$DIR/site" && if [ -f "$DIR/server.pid" ]; then kill "$(cat "$DIR/server.pid")" 2>/dev/null || true; fi && nohup python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIR/site" > "$DIR/server.log" 2>&1 & echo $! > "$DIR/server.pid"',
    '_',
    slug,
    String(port),
    b64,
  ];

  const execRes = await fetch(
    `${INSTABOX_API_BASE}/v1/instances/${encodeURIComponent(instanceName)}/exec`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ command: execCmd }),
    }
  );

  if (!execRes.ok) {
    const errText = await execRes.text().catch(() => '');
    throw new Error(`InstaBox API exec gagal (HTTP ${execRes.status}): ${errText.slice(0, 200)}`);
  }

  const pubRes = await fetch(
    `${INSTABOX_API_BASE}/v1/instances/${encodeURIComponent(instanceName)}/ports`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ port }),
    }
  );

  const pubText = await pubRes.text().catch(() => '');
  if (!pubRes.ok) {
    throw new Error(
      `InstaBox API publish port ${port} gagal (HTTP ${pubRes.status}): ${pubText.slice(0, 200)}`
    );
  }

  const previewUrl =
    extractPublishedUrl(pubText, port) || `https://${port}-${instanceName}.instabox.tech/`;

  return {
    slug,
    port,
    previewUrl,
    transport: 'api',
    sizeBytes: tarGzBuffer.length,
    remoteDir: `/data/home/previews/${slug}/site`,
  };
}

export async function deployPreviewToInstabox(params: {
  slug: string;
  port: number;
  tarGzBuffer: Buffer;
}): Promise<InstaboxDeployResult> {
  if (params.tarGzBuffer.length > MAX_PREVIEW_GZIP_BYTES) {
    throw new Error(
      `Bundle preview (${Math.ceil(params.tarGzBuffer.length / 1024)} KB) melebihi batas 900 KB InstaBox.`
    );
  }
  const reserved = new Set(getReservedPorts());
  if (reserved.has(params.port)) {
    throw new Error(
      `Port ${params.port} termasuk port reserved (${Array.from(reserved).join(', ')}).`
    );
  }

  const info = detectInstaboxTransport();
  if (info.mode === 'cli' && info.cliPath) {
    return deployViaCli({
      cliPath: info.cliPath,
      instanceName: info.instanceName,
      slug: params.slug,
      port: params.port,
      tarGzBuffer: params.tarGzBuffer,
    });
  }

  if (info.mode === 'api') {
    const apiKey = String(process.env.INSTABOX_API_KEY || '').trim();
    return deployViaApi({
      apiKey,
      instanceName: info.instanceName,
      slug: params.slug,
      port: params.port,
      tarGzBuffer: params.tarGzBuffer,
    });
  }

  throw new Error(
    'INSTABOX_UNCONFIGURED: CLI lokal (~/.local/bin/instabox) atau env INSTABOX_API_KEY belum tersedia. Unduh tarball preview (.tar.gz) untuk deploy manual via bridge.py.'
  );
}

export async function stopInstaboxPreview(params: {
  slug: string;
  port: number;
}): Promise<{ ok: boolean; message: string }> {
  if (!isValidPreviewSlug(params.slug)) {
    throw new Error(`Slug preview tidak valid: "${params.slug}"`);
  }
  const reserved = new Set(getReservedPorts());
  if (reserved.has(params.port)) {
    throw new Error(`Menolak unpublish port reserved ${params.port}.`);
  }

  const info = detectInstaboxTransport();
  if (info.mode === 'cli' && info.cliPath) {
    await runCliArgs(
      info.cliPath,
      [
        'exec',
        info.instanceName,
        '--',
        'sh',
        '-c',
        'DIR="/data/home/previews/$1"; if [ -f "$DIR/server.pid" ]; then kill "$(cat "$DIR/server.pid")" 2>/dev/null || true; fi; rm -rf "$DIR"',
        '_',
        params.slug,
      ],
      { timeoutMs: 15000 }
    );
    await runCliArgs(info.cliPath, ['port', 'unpublish', info.instanceName, String(params.port)], {
      timeoutMs: 15000,
    });
    return {
      ok: true,
      message: `Preview ${params.slug} (port ${params.port}) dihentikan via CLI.`,
    };
  }

  if (info.mode === 'api') {
    const apiKey = String(process.env.INSTABOX_API_KEY || '').trim();
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    await fetch(`${INSTABOX_API_BASE}/v1/instances/${encodeURIComponent(info.instanceName)}/exec`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        command: [
          'sh',
          '-c',
          'DIR="/data/home/previews/$1"; if [ -f "$DIR/server.pid" ]; then kill "$(cat "$DIR/server.pid")" 2>/dev/null || true; fi; rm -rf "$DIR"',
          '_',
          params.slug,
        ],
      }),
    }).catch(() => null);

    await fetch(
      `${INSTABOX_API_BASE}/v1/instances/${encodeURIComponent(info.instanceName)}/ports/${encodeURIComponent(String(params.port))}`,
      {
        method: 'DELETE',
        headers,
      }
    ).catch(() => null);

    return {
      ok: true,
      message: `Preview ${params.slug} (port ${params.port}) dihentikan via API.`,
    };
  }

  return {
    ok: true,
    message: 'Preview ditandai berhenti pada catatan lokal (transport tidak aktif).',
  };
}
