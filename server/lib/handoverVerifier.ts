/**
 * Verify knowledge-handover documentation against minimal code + pack docs.
 * Server copy — keep in sync with src/lib/handoverVerifier.js
 */

function extractBulletLines(text: string): string[] {
  if (!text || typeof text !== "string") return [];
  return text
    .split("\n")
    .map((l) => l.replace(/^[\s]*[-*•]\s+/, "").trim())
    .filter((l) => l.length > 3);
}

function extractSection(text: string, heading: string): string {
  const re = new RegExp(`##\\s+${heading}[\\s\\S]*?(?=\\n##\\s+|$)`, "i");
  const m = text.match(re);
  return m ? m[0] : "";
}

function tokenizeForMatch(s: string): string[] {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 3);
}

function codeCorpus(codeSnapshot: Record<string, string>): string {
  if (!codeSnapshot || typeof codeSnapshot !== "object") return "";
  return Object.entries(codeSnapshot)
    .map(([path, content]) => `${path}\n${content}`)
    .join("\n")
    .toLowerCase();
}

function docCorpus(packFiles: Record<string, string> = {}): string {
  return Object.values(packFiles).join("\n").toLowerCase();
}

export interface HandoverVerifyResult {
  score: number;
  percentComplete: number;
  verifiedItems: string[];
  missingItems: string[];
  recommendations: string[];
}

export function verifyHandoverContext({
  handoverDoc,
  codeSnapshot = {},
  packFiles = {},
}: {
  handoverDoc: string;
  codeSnapshot?: Record<string, string>;
  packFiles?: Record<string, string>;
}): HandoverVerifyResult {
  const verifiedItems: string[] = [];
  const missingItems: string[] = [];
  const recommendations: string[] = [];

  if (!handoverDoc || !handoverDoc.trim()) {
    return {
      score: 0,
      percentComplete: 0,
      verifiedItems,
      missingItems: ["Knowledge handover document is empty"],
      recommendations: ["Complete the handover Q&A and generate KNOWLEDGE_HANDOVER.md"],
    };
  }

  const codeText = codeCorpus(codeSnapshot);
  const docsText = docCorpus(packFiles);
  const combined = `${codeText}\n${docsText}`;

  const systemsSection = extractSection(handoverDoc, "Systems owned");
  const systems = extractBulletLines(systemsSection);
  for (const system of systems) {
    const tokens = tokenizeForMatch(system).slice(0, 4);
    const hit = tokens.some((t) => combined.includes(t));
    if (hit) verifiedItems.push(`System referenced in code/docs: ${system}`);
    else {
      missingItems.push(`No code/doc match for system: ${system}`);
      recommendations.push(`Add repo path or snippet for "${system}" in code snapshot`);
    }
  }

  const inProgress = extractBulletLines(extractSection(handoverDoc, "Work in progress"));
  if (inProgress.length === 0) {
    missingItems.push("No in-progress work documented");
    recommendations.push("List open PRs and unfinished tasks so nothing is wasted");
  } else {
    verifiedItems.push(`Documented ${inProgress.length} in-progress item(s)`);
  }

  const tribal = extractBulletLines(extractSection(handoverDoc, "Tribal knowledge"));
  if (tribal.length >= 1) {
    verifiedItems.push(`Captured ${tribal.length} tribal knowledge note(s)`);
  } else {
    missingItems.push("Tribal knowledge section is thin");
    recommendations.push(
      'Ask the leaver: "What would break if a newcomer followed only the README?"'
    );
  }

  const runbooks = extractBulletLines(extractSection(handoverDoc, "Runbooks"));
  if (runbooks.length >= 1) {
    verifiedItems.push("Runbook steps documented");
  } else {
    missingItems.push("Runbooks / deploy steps missing");
  }

  const prd = packFiles.prd || packFiles.agent_handoff || "";
  if (prd && handoverDoc) {
    const entityTokens = tokenizeForMatch(prd).filter((t) =>
      /^(user|workspace|invoice|tenant|order)/.test(t)
    );
    const entityHits = entityTokens.filter((t) => combined.includes(t));
    if (entityHits.length > 0) {
      verifiedItems.push(
        `Domain entities appear in code/docs (${entityHits.slice(0, 3).join(", ")})`
      );
    }
  }

  const totalChecks = Math.max(1, systems.length + 3);
  const passed = verifiedItems.length;
  const percentComplete = Math.min(100, Math.round((passed / totalChecks) * 100));
  const score = Math.max(0, Math.min(100, percentComplete - missingItems.length * 5));

  if (missingItems.length > 0) {
    recommendations.push("Schedule a 30-min walkthrough with the leaver for unmatched items");
  }
  if (score >= 70) {
    recommendations.push(
      "Veteran can proceed with build-order phase 0 using AGENT_HANDOFF.md + this report"
    );
  } else {
    recommendations.push("Do not start new features until critical gaps are closed");
  }

  return { score, percentComplete, verifiedItems, missingItems, recommendations };
}
