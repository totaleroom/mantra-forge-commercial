import { createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { embedText } from '@/lib/pgvector';

export type KbHit = {
  id: string;
  kbId: string;
  title: string;
  content: string;
  similarity: number;
};

const CACHE_TTL_MS = 60 * 60 * 1000;

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function hashQuery(q: string): string {
  return createHash('sha256').update(q.trim().toLowerCase()).digest('hex');
}

export async function cachedEmbed(query: string): Promise<number[]> {
  const queryHash = hashQuery(query);
  const now = new Date();
  const cached = await prisma.embeddingCache.findUnique({ where: { queryHash } });
  if (cached && cached.expiresAt > now) {
    return JSON.parse(cached.embedding) as number[];
  }
  const embedding = await embedText(query);
  await prisma.embeddingCache.upsert({
    where: { queryHash },
    create: {
      queryHash,
      embedding: JSON.stringify(embedding),
      expiresAt: new Date(now.getTime() + CACHE_TTL_MS),
    },
    update: {
      embedding: JSON.stringify(embedding),
      expiresAt: new Date(now.getTime() + CACHE_TTL_MS),
    },
  });
  return embedding;
}

let pgvectorReady: boolean | null = null;

export async function ensurePgvector(): Promise<boolean> {
  if (pgvectorReady !== null) return pgvectorReady;
  try {
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS vector`);
    await prisma.$executeRawUnsafe(`
      ALTER TABLE knowledge_base_chunks
      ADD COLUMN IF NOT EXISTS embedding_vec vector(1536)
    `);
    pgvectorReady = true;
  } catch {
    pgvectorReady = false;
  }
  return pgvectorReady;
}

async function searchPgvector(
  queryEmbedding: number[],
  threshold: number,
  topK: number
): Promise<KbHit[]> {
  const vec = `[${queryEmbedding.join(',')}]`;
  type Row = { id: string; kbId: string; title: string; content: string; similarity: number };
  const rows = await prisma.$queryRawUnsafe<Row[]>(
    `SELECT c.id, c."kbId", kb.title, c.content,
      (1 - (c.embedding_vec <=> $1::vector))::float AS similarity
     FROM knowledge_base_chunks c
     JOIN knowledge_base kb ON kb.id = c."kbId"
     WHERE c.embedding_vec IS NOT NULL
     ORDER BY c.embedding_vec <=> $1::vector
     LIMIT $2`,
    vec,
    topK * 3
  );
  return rows.filter((r) => r.similarity >= threshold).slice(0, topK);
}

async function searchJsonFallback(
  queryEmbedding: number[],
  threshold: number,
  topK: number
): Promise<KbHit[]> {
  const chunks = await prisma.knowledgeBaseChunk.findMany({
    include: { kb: true },
    take: 300,
  });
  const scored: KbHit[] = [];
  for (const chunk of chunks) {
    if (!chunk.embedding) continue;
    let embedding: number[];
    try {
      embedding = JSON.parse(chunk.embedding) as number[];
    } catch {
      continue;
    }
    const similarity = cosineSimilarity(queryEmbedding, embedding);
    if (similarity >= threshold) {
      scored.push({
        id: chunk.id,
        kbId: chunk.kbId,
        title: chunk.kb.title,
        content: chunk.content,
        similarity,
      });
    }
  }
  return scored.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
}

export async function searchKnowledgeBase(
  query: string,
  threshold: number,
  topK: number = 5
): Promise<KbHit[]> {
  const queryEmbedding = await cachedEmbed(query);
  if (await ensurePgvector()) {
    try {
      const hits = await searchPgvector(queryEmbedding, threshold, topK);
      if (hits.length > 0) return hits;
    } catch {
      // fallback
    }
  }
  return searchJsonFallback(queryEmbedding, threshold, topK);
}

export async function chunkAndEmbedKnowledgeBase(kbId: string, content: string): Promise<number> {
  const chunkSize = 500;
  const overlap = 50;
  const chunks: string[] = [];
  for (let i = 0; i < content.length; i += chunkSize - overlap) {
    chunks.push(content.slice(i, i + chunkSize));
  }

  await prisma.knowledgeBaseChunk.deleteMany({ where: { kbId } });
  const usePg = await ensurePgvector();

  let count = 0;
  for (const text of chunks) {
    const embedding = await embedText(text);
    const created = await prisma.knowledgeBaseChunk.create({
      data: { kbId, content: text, embedding: JSON.stringify(embedding) },
    });
    if (usePg) {
      try {
        const vec = `[${embedding.join(',')}]`;
        await prisma.$executeRawUnsafe(
          `UPDATE knowledge_base_chunks SET embedding_vec = $1::vector WHERE id = $2`,
          vec,
          created.id
        );
      } catch {
        // JSON fallback sufficient
      }
    }
    count++;
  }
  return count;
}

export function formatCitations(hits: KbHit[]): string {
  return hits.map((h, i) => `[${i + 1}] ${h.title}: ${h.content.slice(0, 200)}`).join('\n');
}
