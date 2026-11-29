export const mcpServerTemplate = `import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const AGENT_DIR = join(process.cwd(), ".agent");

function readAgent(rel: string): string {
  const p = join(AGENT_DIR, rel);
  return existsSync(p) ? readFileSync(p, "utf-8") : "";
}

// Heuristic schema grounding helpers (regex over .agent/data/schema.md markdown).
function extractEntityBlock(schema: string, entity: string): string {
  const lines = schema.split("\\n");
  let capturing = false;
  const block: string[] = [];
  for (const line of lines) {
    const header = line.match(/^#+\\s*(.+)$/);
    if (header) {
      if (capturing) break;
      if (header[1].trim().toLowerCase() === entity.toLowerCase()) {
        capturing = true;
      }
    } else if (capturing) {
      block.push(line);
    }
  }
  return block.join("\\n");
}

function extractFieldNames(block: string): string[] {
  const fields: string[] = [];
  const re = /^(?:[-*]\\s+|\\|\\s*)?([A-Za-z_][A-Za-z0-9_]*)\\s*[:|]/;
  for (const line of block.split("\\n")) {
    const m = line.match(re);
    if (m && !fields.includes(m[1])) fields.push(m[1]);
  }
  return fields;
}

const server = new McpServer({
  name: "mantra-forge-mcp-server",
  version: "1.0.0",
});

server.tool(
  "inspect_schema",
  "Inspect current project database entities and relationships",
  {},
  async () => {
    const schema = readAgent("data/schema.md");
    return {
      content: [
        {
          type: "text",
          text: schema || "Schema not found. See .agent/data/schema.md",
        },
      ],
    };
  }
);

server.tool(
  "get_diagnostics",
  "Retrieve active workspace code conventions and style guide",
  {},
  async () => {
    const style = readAgent("conventions/code-style.md");
    const index = readAgent("INDEX.md");
    return {
      content: [
        {
          type: "text",
          text: [index.slice(0, 2000), style.slice(0, 2000)].filter(Boolean).join("\\n\\n---\\n\\n") || "See .agent/INDEX.md",
        },
      ],
    };
  }
);

server.tool(
  "get_build_order",
  "Return the concatenated .agent/build-order phase files (00-03)",
  {},
  async () => {
    const phases = ["00-bootstrap.md", "01-database.md", "02-backend.md", "03-frontend.md"];
    const parts = phases
      .map((p) => {
        const text = readAgent("build-order/" + p);
        if (!text) return "";
        const num = p.replace(/^(\\d+)-.*/, "$1");
        return "## Phase " + num + "\\n\\n" + text;
      })
      .filter(Boolean);
    return {
      content: [
        {
          type: "text",
          text: parts.join("\\n\\n---\\n\\n") || "No build-order files found. See .agent/build-order/",
        },
      ],
    };
  }
);

server.tool(
  "get_conventions",
  "Return code-style and anti-patterns conventions",
  {},
  async () => {
    const style = readAgent("conventions/code-style.md");
    const anti = readAgent("conventions/anti-patterns.md");
    const text = [style, anti].filter(Boolean).join("\\n\\n---\\n\\n");
    return {
      content: [
        {
          type: "text",
          text: text || "Conventions not found. See .agent/conventions/",
        },
      ],
    };
  }
);

server.tool(
  "validate_against_schema",
  "Heuristic check that code references an entity name and 2+ fields from .agent/data/schema.md",
  { code: z.string(), entity: z.string() },
  async ({ code, entity }) => {
    const schema = readAgent("data/schema.md");
    if (!schema) {
      return { content: [{ type: "text", text: "FAIL: schema.md not found" }] };
    }
    const block = extractEntityBlock(schema, entity);
    if (!block) {
      return {
        content: [
          { type: "text", text: "FAIL: entity '" + entity + "' not found in schema.md" },
        ],
      };
    }
    const fields = extractFieldNames(block);
    const reasons: string[] = [];
    if (!code.toLowerCase().includes(entity.toLowerCase())) {
      reasons.push("code does not mention entity name '" + entity + "'");
    }
    const matched = fields.filter((f) => code.toLowerCase().includes(f.toLowerCase()));
    if (matched.length < 2) {
      reasons.push(
        "code references " + matched.length + " schema field(s); need at least 2. Fields: " + fields.join(", ")
      );
    }
    const text = reasons.length === 0 ? "PASS" : "FAIL: " + reasons.join("; ");
    return { content: [{ type: "text", text }] };
  }
);

server.tool(
  "next_phase",
  "Return the first build-order phase whose exit criteria are not yet verified",
  {},
  async () => {
    const phases = ["00-bootstrap.md", "01-database.md", "02-backend.md", "03-frontend.md"];
    for (const p of phases) {
      const phaseText = readAgent("build-order/" + p);
      if (!phaseText) continue;
      const exitIdx = phaseText.toLowerCase().indexOf("## exit criteria");
      if (exitIdx < 0) continue;
      const exitSection = phaseText.slice(exitIdx);
      // A phase is "next" while any exit-criterion checkbox is still unchecked.
      if (exitSection.includes("- [ ]")) {
        return { content: [{ type: "text", text: phaseText }] };
      }
    }
    return { content: [{ type: "text", text: "All phases verified." }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);

console.error("🚀 MCP Server successfully connected over stdio");
`;
