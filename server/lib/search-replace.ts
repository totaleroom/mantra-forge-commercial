export interface PatchResult {
  success: boolean;
  content?: string;
  error?: string;
}

/**
 * Applies search-and-replace diff blocks to the original content string.
 * Supports multiple blocks matching the standard conflict/git format:
 * <<<<<<< SEARCH
 * [original code to find]
 * =======
 * [replacement code]
 * >>>>>>> REPLACE
 */
export function applySearchReplace(originalContent: string, diffContent: string): PatchResult {
  // Normalize line endings to LF
  let currentContent = originalContent.replace(/\r\n/g, '\n');
  const normalizedDiff = diffContent.replace(/\r\n/g, '\n');

  // Match pattern: <<<<<<< SEARCH ... ======= ... >>>>>>> REPLACE
  const blockRegex = /<<<<<<< SEARCH\n([\s\S]*?)\n=======\n([\s\S]*?)\n>>>>>>> REPLACE/g;
  
  const matches = [...normalizedDiff.matchAll(blockRegex)];
  
  if (matches.length === 0) {
    return {
      success: false,
      error: "No valid search-and-replace blocks found. Check formatting: <<<<<<< SEARCH ... ======= ... >>>>>>> REPLACE"
    };
  }

  for (const match of matches) {
    const searchBlock = match[1];
    const replaceBlock = match[2];

    // Try exact matching first
    if (currentContent.includes(searchBlock)) {
      currentContent = currentContent.replace(searchBlock, replaceBlock);
    } else {
      // Fuzzy matching: ignore trailing/leading whitespace and carriage returns
      const cleanSearch = searchBlock.trim();
      const cleanContent = currentContent.replace(/[ \t]+/g, ' ').replace(/\n+/g, '\n');
      const cleanSearchNormalized = cleanSearch.replace(/[ \t]+/g, ' ').replace(/\n+/g, '\n');

      if (cleanContent.includes(cleanSearchNormalized)) {
        // Find approximate position or return fuzzy mismatch error
        return {
          success: false,
          error: `Fuzzy match found but exact match failed. Verify leading/trailing whitespace, tabs, or newlines inside search block:\n${searchBlock}`
        };
      } else {
        return {
          success: false,
          error: `Could not locate search block inside target file. Make sure the search block matches the file content EXACTLY (including indentation):\n${searchBlock}`
        };
      }
    }
  }

  return {
    success: true,
    content: currentContent
  };
}

// Inline CLI test coverage when run directly
if (process.argv.includes('--test')) {
  console.log("Running search-replace patcher self-test...");
  
  const original = `
function greet(name) {
  console.log("Hello, " + name);
  return true;
}

function goodbye() {
  console.log("Bye!");
}
`;

  const diff = `
<<<<<<< SEARCH
function greet(name) {
  console.log("Hello, " + name);
  return true;
}
=======
function greet(name: string): boolean {
  console.log(\`Greetings, \${name}!\`);
  return true;
}
>>>>>>> REPLACE

<<<<<<< SEARCH
function goodbye() {
  console.log("Bye!");
}
=======
function goodbye(): void {
  console.log("Goodbye!");
}
>>>>>>> REPLACE
`;

  const result = applySearchReplace(original, diff);
  if (result.success && result.content?.includes("Greetings, ${name}!")) {
    console.log("✓ Self-test passed successfully!");
    console.log(result.content);
    process.exit(0);
  } else {
    console.error("✗ Self-test failed:", result.error || "Wrong output content");
    process.exit(1);
  }
}
