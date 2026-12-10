import crypto from 'node:crypto';
import { callServerLLM } from '../serverLlm.js';
import { getActivePackForUser } from '../activePackStore.js';
import { validatePack, getValidationSummary } from '../../../src/lib/validator.js';
import { FMAP } from '../../../src/data/configConstants.js';
import type { AcpByokConfig, AcpSessionUpdate, AcpUpdateKind } from './acpProtocol.js';

export interface AcpTurnMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AcpSession {
  id: string;
  userId: string;
  workspaceId: string | null;
  cwd: string;
  status: 'idle' | 'running' | 'cancelled';
  byok?: AcpByokConfig;
  history: AcpTurnMessage[];
  updates: AcpSessionUpdate[];
  seqCounter: number;
  createdAt: number;
  updatedAt: number;
  abortController: AbortController | null;
  listeners: Set<(update: AcpSessionUpdate) => void>;
}

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_UPDATES_PER_SESSION = 200;
const sessions = new Map<string, AcpSession>();

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [id, s] of sessions.entries()) {
    if (now - s.updatedAt > SESSION_TTL_MS && s.listeners.size === 0) {
      sessions.delete(id);
    }
  }
}

export function createAcpSession(opts: {
  userId: string;
  workspaceId?: string | null;
  cwd?: string;
  byok?: AcpByokConfig;
}): AcpSession {
  pruneExpiredSessions();
  const now = Date.now();
  const id = `acp_${crypto.randomUUID()}`;
  const session: AcpSession = {
    id,
    userId: opts.userId,
    workspaceId: opts.workspaceId || null,
    cwd: opts.cwd || '/workspace',
    status: 'idle',
    byok: opts.byok,
    history: [],
    updates: [],
    seqCounter: 0,
    createdAt: now,
    updatedAt: now,
    abortController: null,
    listeners: new Set(),
  };
  sessions.set(id, session);
  return session;
}

export function getAcpSession(sessionId: string): AcpSession | null {
  return sessions.get(sessionId) || null;
}

export function listAcpSessionsForUser(userId: string): Array<{
  sessionId: string;
  cwd: string;
  status: string;
  createdAt: number;
  updatedAt: number;
  turnCount: number;
}> {
  const out: Array<{
    sessionId: string;
    cwd: string;
    status: string;
    createdAt: number;
    updatedAt: number;
    turnCount: number;
  }> = [];
  for (const s of sessions.values()) {
    if (s.userId !== userId) continue;
    out.push({
      sessionId: s.id,
      cwd: s.cwd,
      status: s.status,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
      turnCount: s.history.length,
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function emitAcpUpdate(
  session: AcpSession,
  kind: AcpUpdateKind,
  data: Record<string, unknown>
): AcpSessionUpdate {
  const update: AcpSessionUpdate = {
    seq: ++session.seqCounter,
    sessionId: session.id,
    sessionUpdate: kind,
    timestamp: new Date().toISOString(),
    data,
  };
  session.updates.push(update);
  if (session.updates.length > MAX_UPDATES_PER_SESSION) {
    session.updates.shift();
  }
  session.updatedAt = Date.now();
  for (const listener of session.listeners) {
    try {
      listener(update);
    } catch {
      // Ignore broken SSE listener
    }
  }
  return update;
}

export function subscribeAcpSession(
  session: AcpSession,
  listener: (update: AcpSessionUpdate) => void
): () => void {
  session.listeners.add(listener);
  return () => {
    session.listeners.delete(listener);
  };
}

export function cancelAcpSession(session: AcpSession): boolean {
  if (session.abortController) {
    session.abortController.abort();
    session.abortController = null;
  }
  session.status = 'cancelled';
  emitAcpUpdate(session, 'done', { stopReason: 'cancelled' });
  return true;
}

export function buildHandoffManifestForUser(userId: string) {
  const pack = getActivePackForUser(userId);
  if (!pack || !pack.files) {
    return {
      loaded: false,
      projectName: null,
      fileCount: 0,
      files: [],
      validationSummary: null,
    };
  }
  const files = Object.entries(pack.files).map(([key, content]) => ({
    key,
    path: FMAP[key]?.fn || key,
    bytes: typeof content === 'string' ? content.length : 0,
  }));
  const validation = validatePack(pack.files, pack.meta);
  const validationSummary = getValidationSummary(validation);
  return {
    loaded: true,
    projectName: pack.projectName || pack.meta?.projectName || 'Project',
    branch: pack.activeBranch || 'main',
    tenancy: pack.meta?.projectIR?.tenancy || null,
    entities: pack.meta?.projectIR?.entities?.map((e: any) => e.modelName) || [],
    fileCount: files.length,
    files,
    validationSummary,
  };
}

export function readPackFileForUser(userId: string, keyOrPath: string) {
  const pack = getActivePackForUser(userId);
  if (!pack || !pack.files) return null;
  if (pack.files[keyOrPath] !== undefined) {
    return {
      key: keyOrPath,
      path: FMAP[keyOrPath]?.fn || keyOrPath,
      content: pack.files[keyOrPath],
    };
  }
  for (const [k, v] of Object.entries(pack.files)) {
    const mapped = FMAP[k]?.fn || k;
    if (mapped === keyOrPath) {
      return { key: k, path: mapped, content: v };
    }
  }
  return null;
}

export async function executeAcpPrompt(
  session: AcpSession,
  promptText: string,
  byokOverride?: AcpByokConfig
): Promise<{ stopReason: 'end_turn' | 'cancelled' | 'error'; text: string; updatesCount: number }> {
  const cleanPrompt = String(promptText || '').trim();
  if (!cleanPrompt) {
    throw new Error('prompt is required');
  }

  const startSeq = session.seqCounter;
  const effectiveByok = byokOverride?.apiKey ? byokOverride : session.byok;
  session.history.push({ role: 'user', content: cleanPrompt, timestamp: new Date().toISOString() });
  session.status = 'running';
  session.abortController = new AbortController();

  try {
    emitAcpUpdate(session, 'plan', {
      steps: [
        { id: 'inspect_pack', label: 'Inspect active handoff manifest', status: 'in_progress' },
        { id: 'reason', label: 'Execute ACP harness response', status: 'pending' },
      ],
    });

    const manifest = buildHandoffManifestForUser(session.userId);
    emitAcpUpdate(session, 'tool_call', {
      toolCallId: `tc_${session.seqCounter + 1}`,
      title: 'handoff/manifest',
      status: 'completed',
      summary: manifest.loaded
        ? `${manifest.projectName} (${manifest.fileCount} files)`
        : 'No active pack loaded',
    });

    // Deterministic built-in slash commands inside ACP harness
    if (cleanPrompt === '/manifest') {
      const text = JSON.stringify(manifest, null, 2);
      emitAcpUpdate(session, 'agent_message_chunk', { text });
      session.history.push({
        role: 'assistant',
        content: text,
        timestamp: new Date().toISOString(),
      });
      session.status = 'idle';
      emitAcpUpdate(session, 'done', { stopReason: 'end_turn' });
      return { stopReason: 'end_turn', text, updatesCount: session.seqCounter - startSeq };
    }

    if (cleanPrompt === '/validate') {
      const text = manifest.loaded
        ? JSON.stringify(manifest.validationSummary, null, 2)
        : 'No active pack loaded to validate.';
      emitAcpUpdate(session, 'agent_message_chunk', { text });
      session.history.push({
        role: 'assistant',
        content: text,
        timestamp: new Date().toISOString(),
      });
      session.status = 'idle';
      emitAcpUpdate(session, 'done', { stopReason: 'end_turn' });
      return { stopReason: 'end_turn', text, updatesCount: session.seqCounter - startSeq };
    }

    if (cleanPrompt.startsWith('/read ')) {
      const target = cleanPrompt.slice(6).trim();
      const found = readPackFileForUser(session.userId, target);
      const text = found
        ? `# ${found.path}\n\n${found.content}`
        : `File not found in active pack: ${target}`;
      emitAcpUpdate(session, 'agent_message_chunk', { text });
      session.history.push({
        role: 'assistant',
        content: text,
        timestamp: new Date().toISOString(),
      });
      session.status = 'idle';
      emitAcpUpdate(session, 'done', { stopReason: 'end_turn' });
      return { stopReason: 'end_turn', text, updatesCount: session.seqCounter - startSeq };
    }

    if (!effectiveByok?.apiKey || !effectiveByok?.model) {
      throw new Error(
        'ACP session requires BYOK apiKey and model for LLM prompts (or use /manifest, /validate, /read <key>).'
      );
    }

    const pack = getActivePackForUser(session.userId);
    const contextSnippets = pack?.files
      ? ['agent_index', 'schema_md', 'openapi_yaml', 'agent_handoff']
          .filter((k) => pack.files[k])
          .map((k) => `--- ${FMAP[k]?.fn || k} ---\n${String(pack.files[k]).slice(0, 1800)}`)
          .join('\n\n')
      : 'No active context pack loaded yet.';

    emitAcpUpdate(session, 'plan', {
      steps: [
        { id: 'inspect_pack', label: 'Inspect active handoff manifest', status: 'done' },
        { id: 'reason', label: `Synthesize via ${effectiveByok.model}`, status: 'in_progress' },
      ],
    });

    const reply = await callServerLLM({
      providerId: effectiveByok.providerId || 'openai',
      customBase: effectiveByok.baseUrl,
      apiKey: effectiveByok.apiKey,
      model: effectiveByok.model,
      signal: session.abortController.signal,
      systemPrompt: `You are Mantra Forge ACP Agent executing over Agent Client Protocol v1.
Ground all architectural guidance strictly in the user's active context pack below.
Active Pack Context:\n${contextSnippets}`,
      userPrompt: cleanPrompt,
      maxTokens: 2048,
      temperature: 0.2,
    });

    emitAcpUpdate(session, 'agent_message_chunk', { text: reply });
    session.history.push({
      role: 'assistant',
      content: reply,
      timestamp: new Date().toISOString(),
    });
    session.status = 'idle';
    emitAcpUpdate(session, 'done', { stopReason: 'end_turn' });

    return { stopReason: 'end_turn', text: reply, updatesCount: session.seqCounter - startSeq };
  } catch (err: unknown) {
    const aborted =
      Boolean(session.abortController?.signal.aborted) ||
      (session.status as string) === 'cancelled';
    const msg = err instanceof Error ? err.message : String(err);
    session.status = aborted ? 'cancelled' : 'idle';
    if (!aborted) {
      emitAcpUpdate(session, 'error', { message: msg });
    }
    throw err;
  } finally {
    session.abortController = null;
  }
}
