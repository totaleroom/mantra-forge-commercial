import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, learningFeedback } from '../db/index.js';

type FeedbackRecord = {
  validationErrors: string | null;
  userEdits: string | null;
};

/** Builds the dynamic self-correction prompt block from historical records. */
function buildPromptBlock(records: FeedbackRecord[]): string {
  const errors: string[] = [];
  const edits: string[] = [];

  for (const record of records) {
    if (record.validationErrors) {
      try {
        const parsed = JSON.parse(record.validationErrors) as {
          message?: string;
          error?: string;
        };
        const msg = parsed.message || parsed.error || JSON.stringify(parsed);
        errors.push(msg);
      } catch {
        errors.push(record.validationErrors);
      }
    }
    if (record.userEdits) {
      edits.push(record.userEdits);
    }
  }

  if (errors.length === 0 && edits.length === 0) {
    return '';
  }

  let promptBlock = '\n\n### PAST DEVELOPMENT LEARNINGS & CORRECTIONS (Self-Tuned):\n';
  promptBlock +=
    'Ground the generated content to avoid the following recurring issues observed in previous runs:\n';

  if (errors.length > 0) {
    promptBlock += '\nCRITICAL ISSUES TO PREVENT:\n';
    for (const err of Array.from(new Set(errors))) {
      promptBlock += `- Fix/Prevent: "${err}"\n`;
    }
  }

  if (edits.length > 0) {
    promptBlock += '\nCOMMON USER ADJUSTMENTS TO INCORPORATE:\n';
    for (const edit of Array.from(new Set(edits))) {
      promptBlock += `- Standard Edit: "${edit}"\n`;
    }
  }

  promptBlock +=
    '\nEnsure the generated output is fully corrected against these past telemetry signals.';
  return promptBlock;
}

/**
 * Queries LearningFeedback scoped to a workspace (multi-tenant isolation).
 * When workspaceId is omitted, returns empty — never bleed cross-tenant.
 */
export async function getLearningRulesForFile(
  fileKey: string,
  workspaceId?: string | null
): Promise<string> {
  if (!workspaceId) return '';
  try {
    const records = db
      .select({
        validationErrors: learningFeedback.validationErrors,
        userEdits: learningFeedback.userEdits,
      })
      .from(learningFeedback)
      .where(
        and(eq(learningFeedback.fileKey, fileKey), eq(learningFeedback.workspaceId, workspaceId))
      )
      .orderBy(desc(learningFeedback.createdAt))
      .limit(10)
      .all();

    if (records.length === 0) return '';
    return buildPromptBlock(records);
  } catch (err) {
    console.error('[Learning Loop] Error fetching feedback history:', err);
    return '';
  }
}

/**
 * Batched fetch scoped to workspaceId. Cross-tenant bleed is blocked.
 */
export async function getLearningRulesForFiles(
  fileKeys: string[],
  workspaceId?: string | null
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const uniqueKeys = Array.from(new Set(fileKeys.filter(Boolean)));
  if (uniqueKeys.length === 0 || !workspaceId) return result;

  try {
    const records = db
      .select({
        fileKey: learningFeedback.fileKey,
        validationErrors: learningFeedback.validationErrors,
        userEdits: learningFeedback.userEdits,
      })
      .from(learningFeedback)
      .where(
        and(
          inArray(learningFeedback.fileKey, uniqueKeys),
          eq(learningFeedback.workspaceId, workspaceId)
        )
      )
      .orderBy(desc(learningFeedback.createdAt))
      .all();

    const byKey = new Map<string, FeedbackRecord[]>();
    for (const r of records) {
      const arr = byKey.get(r.fileKey) || [];
      if (arr.length < 10) arr.push(r);
      byKey.set(r.fileKey, arr);
    }

    for (const key of uniqueKeys) {
      const block = buildPromptBlock(byKey.get(key) || []);
      if (block) result[key] = block;
    }
  } catch (err) {
    console.error('[Learning Loop] Batch fetch failed:', err);
  }

  return result;
}
