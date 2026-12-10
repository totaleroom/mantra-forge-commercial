import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import {
  FORGE_META_SYS,
  FORGE_PERSONA,
  buildMetaPrompt,
  buildFilePrompt,
  getFiles,
} from '../src/lib/forgeEngine.js';
import { buildProjectIR } from '../src/lib/projectIR.js';
import { buildScaffoldBatch, isScaffoldFile } from '../src/lib/scaffoldEngine.js';
import { callServerLLM } from './lib/serverLlm.js';
import { generateBlueprint } from './lib/agentic/blueprintEngine.js';
import { loadDevFlags } from './routes/admin/configStore.js';
import { FMAP } from '../src/data/configConstants.js';
import { compressContext } from '../src/lib/rtk.js';
import { parseSchema } from '../src/lib/schema-reflector.js';
import { validatePack, getValidationSummary } from '../src/lib/validator.js';
import { TELEMETRY_TEMPLATE } from './lib/telemetry-template.js';
import { getLearningRulesForFiles } from './lib/learning.js';
import {
  getActivePackForSession,
  getActivePackForUser,
  getUserIdForSession,
  saveActivePackForUser,
} from './lib/activePackStore.js';
import { withSlot, ConcurrencyLimitError } from './lib/concurrency/semaphore.js';
import { assertHealthReportReadable, resolveHealthReportPath } from './lib/mcpPathJail.js';
import dotenv from 'dotenv';
import fs from 'fs';

dotenv.config({ quiet: true });

/**
 * Creates a configured Mantra Forge MCP Server instance.
 * When `options.userId` is provided (stateless Streamable HTTP), active pack
 * lookups resolve directly for that user without requiring an SSE sessionId.
 */
export function createMcpServer(options?: { userId?: string }): Server {
  const server = new Server(
    {
      name: 'mantra-forge-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
        resources: { listChanged: true },
        prompts: {},
      },
    }
  );

  const resolvePack = (extra?: any) =>
    options?.userId
      ? getActivePackForUser(options.userId)
      : getActivePackForSession(extra?.sessionId);

  // Register available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    let allowedTools: Record<string, boolean> = {
      generate_mantra_pack: true,
      compress_context: true,
      read_telemetry_health: true,
      reflect_schema: true,
      inspect_active_pack: true,
      plan_agentic_blueprint: true,
    };
    try {
      const flags = loadDevFlags();
      if (flags && (flags as any).allowedTools) {
        allowedTools = (flags as any).allowedTools;
      }
    } catch (e) {
      console.warn('[MCP ListTools] Failed to load dev flags:', e);
    }

    const allTools = [
      {
        name: 'generate_mantra_pack',
        description:
          'Executes the full Mantra Forge prompt orchestration pipeline to generate all configuration files and specifications for a project idea.',
        inputSchema: {
          type: 'object',
          properties: {
            idea: { type: 'string', description: 'The raw project idea/description' },
            mode: {
              type: 'string',
              enum: ['app', 'agent'],
              default: 'app',
              description:
                "Generation mode: 'app' (full web app setup) or 'agent' (agent rules and harness only)",
            },
            tags: {
              type: 'object',
              description: 'Configuration tags describing tech stack preferences',
              properties: {
                appType: { type: 'array', items: { type: 'string' } },
                frontend: { type: 'array', items: { type: 'string' } },
                database: { type: 'array', items: { type: 'string' } },
                auth: { type: 'array', items: { type: 'string' } },
                backend: { type: 'array', items: { type: 'string' } },
              },
            },
            providerId: { type: 'string', default: 'openai', description: 'AI API provider name' },
            model: { type: 'string', default: 'gpt-4o', description: 'AI Model to call' },
            apiKey: { type: 'string', description: 'Optional API Key override' },
          },
          required: ['idea'],
        },
      },
      {
        name: 'compress_context',
        description:
          'Compresses large git diffs, build logs, and console stack traces losslessly using RTK Token Saver filters.',
        inputSchema: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'Raw context text to compress' },
          },
          required: ['text'],
        },
      },
      {
        name: 'read_telemetry_health',
        description:
          'Reads the generated .agent/health-report.json file from the specified user project root directory.',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Absolute path to the target project directory',
            },
          },
          required: ['projectPath'],
        },
      },
      {
        name: 'reflect_schema',
        description:
          'Parses database schema files (.prisma or SQL DDL) to extract tables, types, and model connections.',
        inputSchema: {
          type: 'object',
          properties: {
            schemaContent: {
              type: 'string',
              description: 'Raw DDL or Prisma schema content string',
            },
          },
          required: ['schemaContent'],
        },
      },
      {
        name: 'inspect_active_pack',
        description:
          "Inspects the user's currently loaded Mantra Forge context pack, including file manifest, byte sizes, and Project IR entities.",
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'plan_agentic_blueprint',
        description:
          'Generates a structured multi-entity application blueprint (entities, REST endpoints, UI components, and CPM tasks) from a raw project idea.',
        inputSchema: {
          type: 'object',
          properties: {
            idea: { type: 'string', description: 'The raw project idea/description' },
            archetype: {
              type: 'string',
              description: 'Optional archetype hint (e.g. SaaS, FinTech, E-Commerce, AI/RAG)',
            },
          },
          required: ['idea'],
        },
      },
    ];

    const filteredTools = allTools.filter((t) => allowedTools[t.name] !== false);
    return { tools: filteredTools };
  });

  // Handle tool requests
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const { name, arguments: args } = request.params;

    let allowedTools: Record<string, boolean> = {
      generate_mantra_pack: true,
      compress_context: true,
      read_telemetry_health: true,
      reflect_schema: true,
      inspect_active_pack: true,
      plan_agentic_blueprint: true,
    };
    try {
      const flags = loadDevFlags();
      if (flags && (flags as any).allowedTools) {
        allowedTools = (flags as any).allowedTools;
      }
    } catch (_e) {}

    if (allowedTools[name] === false) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Tool '${name}' is disabled by the administrator.` }],
      };
    }

    try {
      if (name === 'compress_context') {
        const { text } = args as { text: string };
        const compressed = compressContext(text);
        return {
          content: [{ type: 'text', text: compressed }],
        };
      }

      if (name === 'reflect_schema') {
        const { schemaContent } = args as { schemaContent: string };
        const parsed = parseSchema(schemaContent);
        return {
          content: [{ type: 'text', text: JSON.stringify(parsed, null, 2) }],
        };
      }

      if (name === 'read_telemetry_health') {
        const { projectPath } = args as { projectPath: string };
        const resolved = resolveHealthReportPath(projectPath);
        if (!resolved.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Invalid projectPath — ${resolved.reason}` }],
          };
        }

        const readable = assertHealthReportReadable(resolved.filePath);
        if (!readable.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Cannot read health report — ${readable.reason}` }],
          };
        }

        const data = fs.readFileSync(resolved.filePath, 'utf-8');
        return {
          content: [{ type: 'text', text: data }],
        };
      }

      if (name === 'inspect_active_pack') {
        const pack = resolvePack(extra);
        if (!pack || !pack.files) {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  { loaded: false, message: 'No active Mantra Forge context pack loaded.' },
                  null,
                  2
                ),
              },
            ],
          };
        }
        const files = Object.entries(pack.files).map(([key, content]) => ({
          key,
          path: FMAP[key]?.fn || key,
          bytes: typeof content === 'string' ? content.length : 0,
        }));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  loaded: true,
                  projectName: pack.projectName || pack.meta?.projectName || 'Project',
                  branch: pack.activeBranch || 'main',
                  fileCount: files.length,
                  hasProjectIR: Boolean(pack.meta?.projectIR),
                  entities:
                    pack.meta?.projectIR?.entities?.map((e: any) => e.modelName) ||
                    pack.meta?.entities ||
                    [],
                  files,
                },
                null,
                2
              ),
            },
          ],
        };
      }

      if (name === 'plan_agentic_blueprint') {
        const { idea, archetype } = (args || {}) as { idea: string; archetype?: string };
        const promptText = archetype
          ? `${String(idea || '').trim()} (${archetype})`
          : String(idea || '');
        const targetFramework =
          archetype === 'fastapi-react' || archetype === 'node-react' ? archetype : undefined;
        const blueprint = await generateBlueprint(
          promptText,
          targetFramework ? { targetFramework } : {}
        );
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(blueprint, null, 2),
            },
          ],
        };
      }

      if (name === 'generate_mantra_pack') {
        // Per-user concurrency cap (max 1 concurrent MCP generation per user) so
        // one Team user can't monopolize the sequential loop and many users can't
        // oversubscribe the event loop. Keyed by the SSE-bound user; falls back
        // to a shared key for the stdio (unbound) transport.
        const sessionId = (extra as any)?.sessionId;
        const userId = options?.userId || getUserIdForSession(sessionId) || 'mcp:local';
        try {
          return await withSlot(userId, 1, async () => {
            const {
              idea,
              mode = 'app',
              tags = {},
              providerId = 'openai',
              model = 'gpt-4o',
              apiKey,
            } = args as any;

            const providerEnvKey = `${providerId.toUpperCase()}_API_KEY`;
            const resolvedApiKey =
              apiKey || process.env[providerEnvKey] || process.env.OPENAI_API_KEY || '';

            const cs = {
              providerId,
              model,
              apiKey: resolvedApiKey,
            };

            const metaPrompt = buildMetaPrompt(idea, mode, tags);
            const rawMeta = await callServerLLM({
              ...cs,
              systemPrompt: FORGE_META_SYS,
              userPrompt: metaPrompt,
              maxTokens: 2000,
            });

            let meta: any = {
              projectName: 'MantraProject',
              oneLiner: '',
              appType: 'SaaS',
              techStack: {
                framework: tags.frontend?.[0] || 'Next.js',
                database: tags.database?.[0] || 'SQLite',
                auth: tags.auth?.[0] || 'Better Auth',
              },
              entities: [],
              roles: [],
              coreFeatures: [],
              keyFlows: [],
            };

            try {
              const clean = rawMeta.replace(/```json|```/g, '').trim();
              const match = clean.match(/\{[\s\S]*\}/);
              if (match) meta = { ...meta, ...JSON.parse(match[0]) };
            } catch (e) {
              console.error('Error parsing meta JSON:', e);
            }

            meta.projectIR = buildProjectIR(meta, tags);

            const activeFiles = getFiles(mode, tags);
            const generated: Record<string, string> = {};
            const logs: string[] = [
              `Project parsed: ${meta.projectName}`,
              `Project IR: ${meta.projectIR.entities.length} entities, tenancy=${meta.projectIR.tenancy}`,
            ];

            // Build deterministic scaffold files first (no LLM cost, instant IR alignment)
            const scaffoldKeys = activeFiles.map((f) => f.key).filter((k) => isScaffoldFile(k));
            Object.assign(generated, buildScaffoldBatch(scaffoldKeys, meta, tags, idea));
            if (Object.keys(generated).length > 0) {
              logs.push(`Scaffolded ${Object.keys(generated).length} deterministic files`);
            }

            const memoryState = {
              projectName: meta.projectName,
              entities: meta.entities,
              roles: meta.roles,
              coreFeatures: meta.coreFeatures,
              extractedDetails: {} as any,
            };

            // Scope learning to the bound pack workspace when available (no cross-tenant bleed)
            const boundPack = resolvePack(extra);
            const learningWorkspaceId = boundPack?.workspaceId || null;
            const learningRulesByFile = await getLearningRulesForFiles(
              activeFiles.map((f) => f.key),
              learningWorkspaceId
            );

            // Sequential generation loop for remaining non-scaffold files
            for (const file of activeFiles) {
              if (generated[file.key]) continue;
              logs.push(`Generating ${file.fn}...`);

              const learningRules = learningRulesByFile[file.key] || '';
              const userPrompt =
                buildFilePrompt(file.key, meta, idea, tags, memoryState) + learningRules;

              const content = await callServerLLM({
                ...cs,
                systemPrompt: FORGE_PERSONA,
                userPrompt,
                maxTokens: file.maxT || 2000,
              });

              generated[file.key] = content;
              logs.push(`✓ Generated ${file.fn}`);

              if (['agent_index', 'schema_md', 'api_conventions'].includes(file.key)) {
                try {
                  const extractPrompt = `You are a precise JSON extractor. Read this file content and extract only the primary physical specifications as a compact JSON object.
File type: ${file.key.toUpperCase()}
Content:
${content}

Return ONLY a raw JSON object with keys:
- For AGENT_INDEX: {"primaryEntities": ["name1", "name2"], "keyFlows": ["flow1", "flow2"]}
- For SCHEMA_MD: {"dbTables": [{"name": "table1", "fields": ["f1", "f2"]}]}
- For API_CONVENTIONS: {"apiRoutes": [{"path": "/api/x", "method": "POST"}]}
No markdown fences, no formatting.`;

                  const jsonStr = await callServerLLM({
                    ...cs,
                    systemPrompt:
                      'You are a raw JSON parser. Return ONLY clean JSON without markdown.',
                    userPrompt: extractPrompt,
                    maxTokens: 1000,
                  });
                  const cleanJson = jsonStr.replace(/```json|```/g, '').trim();
                  const extracted = JSON.parse(cleanJson);
                  memoryState.extractedDetails[file.key] = extracted;
                } catch (e) {
                  console.warn('Failed state extraction for', file.key, e);
                }
              }
            }

            // Inject the generated SAT Telemetry file into the pack
            generated['.agent/telemetry'] = TELEMETRY_TEMPLATE;
            logs.push(`✓ Injected SAT telemetry hook into .agent/telemetry.ts`);

            logs.push('Validating generated files...');
            const validationResults = validatePack(generated, meta);
            const validationSummary = getValidationSummary(validationResults);

            if (userId !== 'mcp:local') {
              saveActivePackForUser(userId, {
                projectName: meta.projectName,
                idea,
                meta: { ...meta, tags },
                files: generated,
              });
            }

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    {
                      projectName: meta.projectName,
                      logs,
                      validationSummary,
                      files: generated,
                    },
                    null,
                    2
                  ),
                },
              ],
            };
          });
        } catch (err: any) {
          if (err instanceof ConcurrencyLimitError) {
            return {
              isError: true,
              content: [{ type: 'text', text: `Generation throttled: ${err.message}` }],
            };
          }
          throw err;
        }
      }

      throw new Error(`Unknown tool: ${name}`);
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Execution failed: ${err.message || err}` }],
      };
    }
  });

  // Register resources list handler
  server.setRequestHandler(ListResourcesRequestSchema, async (_request, extra) => {
    const pack = resolvePack(extra);
    if (!pack || !pack.files) {
      return { resources: [] };
    }

    const resources = Object.entries(pack.files).map(([key, _content]) => {
      const fileDef = FMAP[key];
      const filename = fileDef?.fn || key;
      const label = fileDef?.label || key;
      const type = fileDef?.type || 'context';

      let mimeType = 'text/markdown';
      if (filename.endsWith('.json')) mimeType = 'application/json';
      else if (filename.endsWith('.yaml') || filename.endsWith('.yml'))
        mimeType = 'application/yaml';
      else if (filename.endsWith('.ts') || filename.endsWith('.js')) mimeType = 'text/typescript';
      else if (filename.endsWith('.html')) mimeType = 'text/html';

      return {
        uri: `mantra://project/${key}`,
        name: label,
        mimeType,
        description: `Generated ${type} file: ${filename}`,
      };
    });

    return { resources };
  });

  // Register resource content reader handler
  server.setRequestHandler(ReadResourceRequestSchema, async (request, extra) => {
    const { uri } = request.params;
    const match = uri.match(/^mantra:\/\/project\/(.+)$/);
    if (!match) {
      throw new Error(`Invalid resource URI: ${uri}`);
    }

    const key = match[1];
    const pack = resolvePack(extra);
    if (!pack || !pack.files || pack.files[key] === undefined) {
      throw new Error(`Resource not found: ${uri}`);
    }

    const filename = FMAP[key]?.fn || key;
    let mimeType = 'text/markdown';
    if (filename.endsWith('.json')) mimeType = 'application/json';
    else if (filename.endsWith('.yaml') || filename.endsWith('.yml')) mimeType = 'application/yaml';
    else if (filename.endsWith('.ts') || filename.endsWith('.js')) mimeType = 'text/typescript';
    else if (filename.endsWith('.html')) mimeType = 'text/html';

    return {
      contents: [
        {
          uri,
          mimeType,
          text: pack.files[key],
        },
      ],
    };
  });

  // Register prompts list handler
  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: [
        {
          name: 'bootstrap_project',
          description:
            'Generate a detailed onboarding walkthrough, showing the tech stack and steps to scaffold/run the project based on AGENTS.md.',
          arguments: [],
        },
      ],
    };
  });

  // Register prompt resolver handler
  server.setRequestHandler(GetPromptRequestSchema, async (request, extra) => {
    const { name } = request.params;
    if (name !== 'bootstrap_project') {
      throw new Error(`Unknown prompt: ${name}`);
    }

    const pack = resolvePack(extra);
    if (!pack) {
      return {
        description: 'Get started onboarding instructions (No Mantra Pack Loaded yet)',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: "Hi! It looks like you haven't generated a context pack in Mantra Forge Studio yet. Select your stack, generate your files, and reconnect to load the workspace resources.",
            },
          },
        ],
      };
    }

    const projectName = pack.projectName || pack.meta?.projectName || 'the project';
    const idea = pack.idea || pack.meta?.userIdea || '';
    const oneLiner = pack.oneLiner || pack.meta?.oneLiner || '';
    const techStack = JSON.stringify(pack.meta?.techStack || {});

    const agentsMd = pack.files?.['agents_md'] || 'No AGENTS.md file generated.';

    return {
      description: `Bootstrap prompt for ${projectName}`,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `You are an AI assistant helping a developer build a new project.
The project is: "${projectName}" - "${oneLiner}"
Original project idea: "${idea}"
Tech Stack: ${techStack}

Below is the universal bootstrap file (AGENTS.md) generated by Mantra Forge:
\`\`\`markdown
${agentsMd}
\`\`\`

Please review the Quick Start commands, tech stack, project structure, and development sequence.
Guide the developer step-by-step through:
1. Running the scaffold and installation commands to set up the workspace.
2. Creating the directories and placing the generated context files.
3. Starting the development server.
Ask me if I'm ready to begin!`,
          },
        },
      ],
    };
  });

  return server;
}

export const mcpServer = createMcpServer();

// Run Stdio Transport if this file is run directly
if (process.argv[1] && (process.argv[1].endsWith('mcp.ts') || process.argv[1].endsWith('mcp.js'))) {
  const transport = new StdioServerTransport();
  mcpServer
    .connect(transport)
    .then(() => {
      console.error('Mantra Forge MCP Server running over STDIO');
    })
    .catch((err) => {
      console.error('MCP Server transport failure:', err);
      process.exit(1);
    });
}
