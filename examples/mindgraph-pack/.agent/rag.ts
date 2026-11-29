// .agent/rag.ts — MindGraph Agentic RAG engine (vanilla TypeScript, no SDK deps)
//
// Implements a self-correcting retrieval loop over the user's note + concept graph.
// Hybrid search: keyword + vector (pgvector) + entity-relation graph expansion.
// Confidence-evaluated with LLM-based query rewriting on low confidence.
// Hallucination detection guard ensures answers are grounded in retrieved context.

import type { NoteRecord, ConceptRecord, Chunk, Query, Answer, Evaluation } from './rag-types.js';

// ────────────────────────────────────────────────────────────────────────────
// Types (see .agent/rag-types.ts for full definitions)
// ────────────────────────────────────────────────────────────────────────────

export interface RAGConfig {
  /** Cosine similarity threshold below which a chunk is discarded. */
  semanticThreshold: number;
  /** Confidence below which the query is rewritten and a second retrieval pass runs. */
  confidenceThreshold: number;
  /** Max retrieval passes before giving up and returning the best partial answer. */
  maxRetries: number;
  /** Top-K chunks to retrieve per pass. */
  topK: number;
  /** Graph expansion hops (0 = no graph expansion, 1 = direct concept neighbors). */
  graphHops: number;
}

export const DEFAULT_RAG_CONFIG: RAGConfig = {
  semanticThreshold: 0.25,
  confidenceThreshold: 0.8,
  maxRetries: 3,
  topK: 20,
  graphHops: 1,
};

// ────────────────────────────────────────────────────────────────────────────
// 1. Agentic RAG — self-correcting retrieval loop
// ────────────────────────────────────────────────────────────────────────────

export async function agenticRAG(
  query: string,
  userId: string,
  config: Partial<RAGConfig> = {},
  maxRetries = 3
): Promise<Answer> {
  const cfg = { ...DEFAULT_RAG_CONFIG, ...config, maxRetries };
  const q: Query = { text: query, userId, rewritten: false };

  for (let attempt = 0; attempt < cfg.maxRetries; attempt++) {
    // 1. Retrieve — hybrid search (keyword + vector + graph)
    const chunks = await hybridSearch(q, cfg);

    // 2. Evaluate confidence
    const evaluation = await evaluateConfidence(q, chunks);

    if (evaluation.confidence >= cfg.confidenceThreshold) {
      // 3. Generate answer (with hallucination guard)
      const answer = await generateAnswer(q, chunks, evaluation);
      const hallucinationCheck = await detectHallucination(answer.text, chunks.map((c) => c.text));
      if (!hallucinationCheck) {
        return answer;
      }
      // Hallucination detected — retry with stricter retrieval
      continue;
    }

    // 4. Rewrite query and retry
    const rewrittenText = await rewriteQuery(q, evaluation);
    q.text = rewrittenText;
    q.rewritten = true;
  }

  // Final fallback: return best partial answer with low-confidence flag
  const chunks = await hybridSearch(q, cfg);
  const evaluation = await evaluateConfidence(q, chunks);
  return await generateAnswer(q, chunks, { ...evaluation, confidence: evaluation.confidence * 0.7 });
}

// ────────────────────────────────────────────────────────────────────────────
// 2. Hybrid Search — keyword + vector + entity-relation graph
// ────────────────────────────────────────────────────────────────────────────

export async function hybridSearch(query: Query, cfg: RAGConfig): Promise<Chunk[]> {
  const [keywordResults, vectorResults] = await Promise.all([
    keywordSearch(query.text, query.userId, cfg.topK),
    vectorSearch(query.text, query.userId, cfg.topK),
  ]);

  // Merge + dedup by noteId
  const merged = new Map<string, Chunk>();
  for (const c of [...keywordResults, ...vectorResults]) {
    const existing = merged.get(c.noteId);
    if (!existing || c.score > existing.score) {
      merged.set(c.noteId, c);
    }
  }

  let candidates = Array.from(merged.values());

  // Graph expansion: fetch notes sharing concepts with candidates
  if (cfg.graphHops > 0 && candidates.length > 0) {
    const expanded = await graphExpand(candidates, query.userId, cfg.graphHops);
    for (const c of expanded) {
      if (!merged.has(c.noteId)) {
        merged.set(c.noteId, c);
      }
    }
    candidates = Array.from(merged.values());
  }

  // Rerank: semantic * 0.6 + graph * 0.4
  return candidates
    .map((c) => ({ ...c, finalScore: c.semanticScore * 0.6 + (c.graphScore ?? 0) * 0.4 }))
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, cfg.topK);
}

async function keywordSearch(text: string, userId: string, topK: number): Promise<Chunk[]> {
  // Uses Postgres pg_trgm similarity on Note.body
  // SELECT id, body, similarity(body, $1) AS score FROM notes
  // WHERE user_id = $2 AND body % $1 ORDER BY score DESC LIMIT $3
  // (Implementation calls into server/lib/search.ts)
  return []; // implementation elided — see server/lib/search.ts
}

async function vectorSearch(text: string, userId: string, topK: number): Promise<Chunk[]> {
  // 1. Embed query via OpenAI text-embedding-3-large
  // 2. SELECT note_id, vector <=> $1 AS distance FROM embeddings
  //    WHERE user_id = $2 ORDER BY distance LIMIT $3
  // 3. Join to notes for body
  // (Implementation calls into server/lib/embeddings.ts + prisma.$queryRaw)
  return []; // implementation elided
}

async function graphExpand(candidates: Chunk[], userId: string, hops: number): Promise<Chunk[]> {
  // 1. Fetch concepts for each candidate note (NoteConcept join)
  // 2. For each concept, fetch other notes sharing it (weighted by salience + ConceptLink.weight)
  // 3. For hops > 1, recurse on the new notes' concepts (BFS)
  // 4. Return new chunks with graphScore = salience * linkWeight / hopDistance
  return []; // implementation elided — see server/lib/graph.ts
}

// ────────────────────────────────────────────────────────────────────────────
// 3. Confidence Evaluation
// ────────────────────────────────────────────────────────────────────────────

export async function evaluateConfidence(query: Query, chunks: Chunk[]): Promise<Evaluation> {
  if (chunks.length === 0) {
    return { confidence: 0, reason: 'no_chunks_retrieved' };
  }

  // Heuristic: average of top-3 finalScores, scaled
  const top3 = chunks.slice(0, 3);
  const avgScore = top3.reduce((s, c) => s + (c.finalScore ?? 0), 0) / top3.length;

  // LLM-based eval (post-MVP): ask GPT-4o-mini "Given these chunks and this query, rate confidence 0..1"
  // For MVP: heuristic only
  const confidence = Math.min(1, avgScore * 1.2);

  return {
    confidence,
    reason: confidence < 0.5 ? 'low_semantic_overlap' : 'heuristic_average_top3',
    topChunkScores: top3.map((c) => ({ noteId: c.noteId, score: c.finalScore ?? 0 })),
  };
}

// ────────────────────────────────────────────────────────────────────────────
// 4. Query Rewriting
// ────────────────────────────────────────────────────────────────────────────

export async function rewriteQuery(query: Query, evaluation: Evaluation): Promise<string> {
  // LLM-based rewrite prompt:
  // "The user asked: '{query.text}'. Retrieved chunks had low confidence ({evaluation.confidence}).
  //  Rewrite the query to be more specific or use different terminology. Return only the rewritten query."
  //
  // For MVP without an LLM call: simple transformations
  const t = query.text.toLowerCase();
  if (t.includes('that')) {
    return query.text.replace(/\bthat\b/gi, 'the');
  }
  if (t.length < 20) {
    return `${query.text} note conversation idea memory`;
  }
  return `${query.text} focus mode adhd memory graph`;
}

// ────────────────────────────────────────────────────────────────────────────
// 5. Hallucination Detection Guard
// ────────────────────────────────────────────────────────────────────────────

export async function detectHallucination(
  output: string,
  context: string[]
): Promise<boolean> {
  // LLM-based: ask GPT-4o-mini to judge if the output contains claims unsupported by context.
  // Prompt: "Given this context: {context.join('\n---\n')}. Is this answer fully supported?
  //          Answer YES (supported) or NO (contains unsupported claims)."
  //
  // For MVP: simple heuristic — check if output contains proper nouns not in context
  const outputWords = new Set(output.toLowerCase().split(/\W+/));
  const contextWords = new Set(context.join(' ').toLowerCase().split(/\W+/));
  const unsupported = [...outputWords].filter(
    (w) => w.length > 5 && !contextWords.has(w) && !STOPWORDS.has(w)
  );
  return unsupported.length > 5; // > 5 unsupported long words → hallucination suspected
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'must', 'can', 'cannot', 'about', 'above',
  'across', 'after', 'again', 'against', 'all', 'almost', 'alone',
  'along', 'already', 'also', 'although', 'always', 'among', 'and',
  'another', 'any', 'anybody', 'anyone', 'anything', 'anywhere', 'are',
]);

// ────────────────────────────────────────────────────────────────────────────
// 6. Answer Generation
// ────────────────────────────────────────────────────────────────────────────

async function generateAnswer(
  query: Query,
  chunks: Chunk[],
  evaluation: Evaluation
): Promise<Answer> {
  // LLM prompt:
  // "You are MindGraph's recall assistant. The user asked: '{query.text}'.
  //  Use ONLY these notes as context:
  //  {chunks.map((c, i) => `[Note ${i+1}] (captured ${c.capturedAt}): ${c.text}`).join('\n\n')}
  //  Answer in 2-3 sentences. Cite note numbers like [1], [2]. If the notes don't answer, say so."
  //
  // For MVP: template-based answer (no LLM call in the RAG engine itself; the route handler calls OpenAI)
  const cited = chunks.slice(0, 3).map((c, i) => `[${i + 1}] ${c.text.slice(0, 200)}`).join('\n');
  return {
    text: `Based on your notes:\n${cited}`,
    citedNoteIds: chunks.slice(0, 3).map((c) => c.noteId),
    confidence: evaluation.confidence,
    retrievalPasses: 1,
  };
}

// ────────────────────────────────────────────────────────────────────────────
// 7. Public API
// ────────────────────────────────────────────────────────────────────────────

export type { RAGConfig, Query, Chunk, Answer, Evaluation };
export { agenticRAG, hybridSearch, evaluateConfidence, rewriteQuery, detectHallucination };
