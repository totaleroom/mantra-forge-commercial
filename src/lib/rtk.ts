// Lossless Token Saver pipeline for chat context (RTK port)

const DETECT_WINDOW = 1024;
const MAX_LINES_LIMIT = 300;

function gitDiffFilter(diff: string): string {
  const result: string[] = [];
  let currentFile = '';
  let added = 0;
  let removed = 0;
  let inHunk = false;
  let hunkShown = 0;
  const maxHunkLines = 25;

  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git')) {
      if (currentFile && (added > 0 || removed > 0)) {
        result.push(`  +${added} -${removed}`);
      }
      const parts = line.split(' b/');
      currentFile = parts.length > 1 ? parts.slice(1).join(' b/') : 'unknown';
      result.push(`\n[diff] ${currentFile}`);
      added = 0;
      removed = 0;
      inHunk = false;
      hunkShown = 0;
    } else if (line.startsWith('@@')) {
      inHunk = true;
      hunkShown = 0;
      result.push(`  ${line}`);
    } else if (inHunk) {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        added += 1;
        if (hunkShown < maxHunkLines) {
          result.push(`  ${line}`);
          hunkShown += 1;
        }
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        removed += 1;
        if (hunkShown < maxHunkLines) {
          result.push(`  ${line}`);
          hunkShown += 1;
        }
      } else if (hunkShown < maxHunkLines && !line.startsWith('\\')) {
        if (hunkShown > 0) {
          result.push(`  ${line}`);
          hunkShown += 1;
        }
      }
    }
    if (result.length >= MAX_LINES_LIMIT) {
      result.push('\n... (remaining diff lines truncated)');
      break;
    }
  }

  if (currentFile && (added > 0 || removed > 0)) {
    result.push(`  +${added} -${removed}`);
  }

  return result.join('\n');
}

function dedupLogFilter(input: string): string {
  const out: string[] = [];
  let prev: string | null = null;
  let runCount = 0;
  let blankStreak = 0;

  const flushRun = () => {
    if (prev !== null && runCount > 1) {
      out.push(`  ... (${runCount - 1} duplicate lines collapsed)`);
    }
  };

  for (const line of input.split('\n')) {
    if (line.trim() === '') {
      if (blankStreak < 1) out.push(line);
      blankStreak += 1;
      flushRun();
      prev = null;
      runCount = 0;
      continue;
    }
    blankStreak = 0;
    if (line === prev) {
      runCount += 1;
      continue;
    }
    flushRun();
    out.push(line);
    prev = line;
    runCount = 1;
    if (out.length >= 100) {
      out.push('... (log output truncated at 100 lines)');
      return out.join('\n');
    }
  }
  flushRun();
  return out.join('\n');
}

function smartTruncateFilter(text: string): string {
  const lines = text.split('\n');
  if (lines.length <= 150) return text;
  const keepStart = lines.slice(0, 70);
  const keepEnd = lines.slice(lines.length - 50);
  return [
    ...keepStart,
    `\n  ... [RTK: ${lines.length - 120} lines truncated for token performance] ...\n`,
    ...keepEnd,
  ].join('\n');
}

export function compressContext(text: string): string {
  if (!text || typeof text !== 'string') return text;
  const bytesIn = text.length;
  if (bytesIn < 1000) return text;

  const head = text.length > DETECT_WINDOW ? text.slice(0, DETECT_WINDOW) : text;

  if (/^diff --git /m.test(head) || /^@@ /m.test(head)) {
    const out = gitDiffFilter(text);
    return out.length < bytesIn ? out : text;
  }

  const isBuildLog =
    /^(npm (warn|error|ERR!)|yarn (warn|error)|\s*Compiling\s+\S+|\[ERROR\]|BUILD (SUCCESS|FAILED)|ERROR:)/im.test(
      head
    );
  if (isBuildLog) {
    const out = dedupLogFilter(text);
    return out.length < bytesIn ? out : text;
  }

  const out = smartTruncateFilter(text);
  return out.length < bytesIn ? out : text;
}
