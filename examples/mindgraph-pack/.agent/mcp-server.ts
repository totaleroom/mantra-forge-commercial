import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const AGENT_DIR = join(process.cwd(), ".agent");

function readAgent(rel: string): string {
  const p = join(AGENT_DIR, rel);
  return existsSync(p) ? readFileSync(p, "utf-8") : "";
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
          text: [index.slice(0, 2000), style.slice(0, 2000)].filter(Boolean).join("\n\n---\n\n") || "See .agent/INDEX.md",
        },
      ],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);

console.error("🚀 MCP Server successfully connected over stdio");
