# Mantra Forge CLI & Model Context Protocol (MCP) Harness

Mantra Forge CLI (`cli-anything-mantra-forge` / `mantra-forge`) is a high-speed command-line interface and Model Context Protocol (MCP) stdio server. It enables AI coding agents (Dirac, OpenCode, Hermes, Claude Code) and developers to programmatically generate fullstack architectures, execute AST code patches, verify remote BYOK inference engines, and export production packs under Free and Paid Tiers (Pro / Team / Enterprise).

---

## 🚀 Quickstart & Installation

```bash
cd agent-harness
pip install -e .
```

Verify installation:
```bash
mantra-forge --help
```

---

## 🛠️ Commands & Subcommands

### 1. Status & Paid Tier Inspection
Inspect active subscription tier, quota limits, and backend reachability:
```bash
mantra-forge --tier team status --json
```

### 2. Architecture Planning (`plan`)
Synthesize a full-stack blueprint, floorplan DAG, and entity schema:
```bash
mantra-forge --tier team plan \
  --prompt "Build a high-performance telemetry SaaS with PostgreSQL and Better-Auth" \
  --scale scale_prod \
  --app-type saas \
  --json
```

### 3. Surgical AST Multi-turn Patch (`patch`)
Apply AST code modifications to project files (e.g., adding models or routes):
```bash
mantra-forge --tier team patch \
  --instruction "Add WebhookLog model with id, event, payload, createdAt" \
  --file prisma/schema.prisma \
  --json
```

### 4. BYOK Remote Verification (`verify-byok`)
Test remote inference endpoint latency and fetch live available models:
```bash
mantra-forge verify-byok \
  --base-url "https://api.openai.com/v1" \
  --api-key "$OPENAI_API_KEY" \
  --action fetch \
  --json
```

### 5. Interactive REPL Mode
Run an interactive session:
```bash
mantra-forge --tier team
```

---

## 🤖 Model Context Protocol (MCP) Server for AI Agents

Mantra Forge can be launched as a standard Model Context Protocol (MCP) stdio server so AI agents can use it as a native tool:

```bash
mantra-forge mcp
```

### Registered Tools:
- **`mantra_status`**: Query subscription tier gates, quotas, and service health.
- **`mantra_plan`**: Generate full-stack architecture blueprints, floorplans, and contracts.
- **`mantra_patch`**: Surgical multi-turn AST code modification engine.
- **`mantra_verify_byok`**: Remote inference provider probe and model list retriever.

### Example MCP Configuration (`opencode.json` / Claude Desktop / Cursor):
```json
{
  "mcpServers": {
    "mantra-forge": {
      "command": "cli-anything-mantra-forge",
      "args": ["--tier", "team", "mcp"]
    }
  }
}
```
