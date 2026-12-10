export interface WorkspaceFile {
  path: string;
  content: string;
}

export interface TrimmerResult {
  selectedFiles: WorkspaceFile[];
  scores: Record<string, number>;
}

/**
 * A local BM25 ranking algorithm to retrieve the most relevant files in a workspace based on a prompt.
 * Prevents LLM context limit overflow and keeps token cost minimal.
 */
export function getSmartContext(
  prompt: string,
  files: WorkspaceFile[],
  k1: number = 1.2,
  b: number = 0.75,
  topK: number = 5
): TrimmerResult {
  if (files.length === 0) {
    return { selectedFiles: [], scores: {} };
  }

  // Tokenize helper (converts string to lowercase alphanumeric tokens)
  const tokenize = (text: string): string[] => {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 1);
  };

  const queryTerms = Array.from(new Set(tokenize(prompt)));
  if (queryTerms.length === 0) {
    // Fallback if query has no tokens: return first few files
    return {
      selectedFiles: files.slice(0, topK),
      scores: {},
    };
  }

  const docTokens: Record<string, string[]> = {};
  const docLengths: Record<string, number> = {};
  let totalDocLength = 0;

  for (const doc of files) {
    const tokens = tokenize(doc.content);
    docTokens[doc.path] = tokens;
    docLengths[doc.path] = tokens.length;
    totalDocLength += tokens.length;
  }

  const avgDocLength = totalDocLength / files.length;
  const scores: Record<string, number> = {};

  // Compute Document Frequency (DF) for each query term
  const df: Record<string, number> = {};
  for (const term of queryTerms) {
    let count = 0;
    for (const doc of files) {
      if (docTokens[doc.path].includes(term)) {
        count++;
      }
    }
    df[term] = count;
  }

  // Calculate BM25 score for each document
  for (const doc of files) {
    const path = doc.path;
    const tokens = docTokens[path];
    const docLen = docLengths[path];

    let score = 0;

    for (const term of queryTerms) {
      const termFreq = tokens.filter((t) => t === term).length;
      if (termFreq === 0) continue;

      // Inverse Document Frequency (IDF) with smoothing
      const docFreq = df[term] || 0;
      const idf = Math.log((files.length - docFreq + 0.5) / (docFreq + 0.5) + 1.0);

      // BM25 term frequency saturation scaling
      const tfScaled =
        (termFreq * (k1 + 1)) / (termFreq + k1 * (1 - b + b * (docLen / avgDocLength)));

      score += idf * tfScaled;
    }

    scores[path] = score;
  }

  // Sort files by descending score
  const sortedFiles = [...files]
    .filter((doc) => scores[doc.path] > 0)
    .sort((a, b) => scores[b.path] - scores[a.path]);

  // If no files matched query terms, fall back to first topK files
  const selected = sortedFiles.length > 0 ? sortedFiles.slice(0, topK) : files.slice(0, topK);

  return {
    selectedFiles: selected,
    scores,
  };
}

// Inline CLI verification if run directly
if (process.argv.includes('--test')) {
  console.log('Running BM25 context trimmer self-test...');

  const docs: WorkspaceFile[] = [
    {
      path: 'src/components/Button.tsx',
      content: 'import React from "react"; export const Button = () => <button>Click me</button>;',
    },
    {
      path: 'src/hooks/useAuth.ts',
      content:
        'import { useState } from "react"; export const useAuth = () => { const [user, setUser] = useState(null); return { user }; };',
    },
    {
      path: 'prisma/schema.prisma',
      content: 'datasource db { provider = "sqlite" } model User { id String @id }',
    },
    {
      path: 'server/routes/auth.ts',
      content:
        'import { Hono } from "hono"; export const authRouter = new Hono(); authRouter.post("/login", () => {});',
    },
  ];

  const result = getSmartContext('authentication login hooks', docs, 1.2, 0.75, 2);
  const selectedPaths = result.selectedFiles.map((f) => f.path);

  console.log('Scores:', result.scores);
  console.log('Selected Paths:', selectedPaths);

  if (selectedPaths[0] === 'server/routes/auth.ts' || selectedPaths[0] === 'src/hooks/useAuth.ts') {
    console.log('✓ Self-test passed successfully!');
    process.exit(0);
  } else {
    console.error('✗ Self-test failed: wrong relevance ordering');
    process.exit(1);
  }
}
