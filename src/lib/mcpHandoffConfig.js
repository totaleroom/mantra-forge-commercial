/**
 * Real Streamable HTTP (/mcp) client configuration builders for MCP-capable coding agents.
 * Replaces legacy `npx mantra link` stubs with working endpoint + Bearer auth snippets.
 */

export const MCP_HARNESSES = [
  {
    id: 'ag',
    name: 'Antigravity CLI',
    badge: 'Streamable HTTP /mcp',
    transport: 'streamable-http',
    configPath: '~/.gemini/antigravity/mcp_config.json',
    desc: 'Google Antigravity agent connected directly via Streamable HTTP /mcp.',
  },
  {
    id: 'hermes',
    name: 'Hermes Agent',
    badge: 'Co-Hosted VPS MCP',
    transport: 'streamable-http',
    configPath: '~/.hermes/config.yaml',
    desc: 'Autonomous Nous Research agent with Streamable HTTP MCP resource & tool sync.',
  },
  {
    id: 'claude',
    name: 'Claude Code',
    badge: 'Anthropic CLI',
    transport: 'http',
    configPath: 'Terminal / ~/.claude.json',
    desc: 'Terminal coding agent registered via `claude mcp add --transport http`.',
  },
  {
    id: 'cursor',
    name: 'Cursor IDE',
    badge: '.cursor/mcp.json',
    transport: 'http',
    configPath: '.cursor/mcp.json',
    desc: 'Project-scoped Cursor MCP config with rules & live SSoT resources.',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    badge: 'opencode.json',
    transport: 'remote',
    configPath: 'opencode.json',
    desc: 'Open-source terminal coding agent using remote MCP & AGENTS.md.',
  },
  {
    id: 'windsurf',
    name: 'Windsurf Cascade',
    badge: 'mcp_config.json',
    transport: 'streamable-http',
    configPath: '~/.codeium/windsurf/mcp_config.json',
    desc: 'Windsurf Cascade MCP bridge consuming Mantra Forge Streamable HTTP.',
  },
];

export function resolveMcpOrigin(apiBase = '') {
  const raw = String(apiBase || '').trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '');
  }
  return 'http://localhost:3001';
}

/**
 * Build a ready-to-paste Streamable HTTP (/mcp) configuration snippet for a target agent.
 */
export function buildAgentHandoffConfig(agentId, { baseUrl = '', mcpToken = '' } = {}) {
  const harness = MCP_HARNESSES.find((h) => h.id === agentId) || MCP_HARNESSES[0];
  const origin = resolveMcpOrigin(baseUrl);
  const streamableUrl = `${origin}/mcp`;
  const token = String(mcpToken || '').trim() || '<YOUR_MCP_TOKEN>';
  const authHeader = `Bearer ${token}`;

  if (harness.id === 'ag' || harness.id === 'windsurf') {
    return {
      ...harness,
      streamableUrl,
      language: 'json',
      instructions: `Tambahkan ke ${harness.configPath}:`,
      snippet: JSON.stringify(
        {
          mcpServers: {
            'mantra-forge': {
              serverUrl: streamableUrl,
              headers: {
                Authorization: authHeader,
              },
            },
          },
        },
        null,
        2,
      ),
    };
  }

  if (harness.id === 'hermes') {
    return {
      ...harness,
      streamableUrl,
      language: 'yaml',
      instructions: `Tambahkan ke ${harness.configPath}:`,
      snippet: [
        'mcp_servers:',
        '  mantra_forge:',
        `    url: "${streamableUrl}"`,
        '    headers:',
        `      Authorization: "${authHeader}"`,
      ].join('\n'),
    };
  }

  if (harness.id === 'claude') {
    return {
      ...harness,
      streamableUrl,
      language: 'bash',
      instructions: 'Jalankan di terminal repositori target:',
      snippet: `claude mcp add --transport http mantra-forge ${streamableUrl} --header "Authorization: ${authHeader}"`,
    };
  }

  if (harness.id === 'opencode') {
    return {
      ...harness,
      streamableUrl,
      language: 'json',
      instructions: `Simpan ke ${harness.configPath} di root proyek:`,
      snippet: JSON.stringify(
        {
          $schema: 'https://opencode.ai/config.json',
          mcp: {
            'mantra-forge': {
              type: 'remote',
              url: streamableUrl,
              headers: {
                Authorization: authHeader,
              },
            },
          },
        },
        null,
        2,
      ),
    };
  }

  // Default: cursor
  return {
    ...harness,
    streamableUrl,
    language: 'json',
    instructions: `Simpan ke ${harness.configPath} di root proyek:`,
    snippet: JSON.stringify(
      {
        mcpServers: {
          'mantra-forge': {
            url: streamableUrl,
            headers: {
              Authorization: authHeader,
            },
          },
        },
      },
      null,
      2,
    ),
  };
}

/**
 * Build Agent Client Protocol (ACP v1) JSON-RPC + SSE connection config.
 */
export function buildAcpHandoffConfig({ baseUrl = '', mcpToken = '', sessionId = '' } = {}) {
  const origin = resolveMcpOrigin(baseUrl);
  const rpcUrl = `${origin}/api/acp`;
  const token = String(mcpToken || '').trim() || '<YOUR_MCP_TOKEN>';
  return {
    protocolVersion: 1,
    rpcUrl,
    capabilitiesUrl: `${origin}/api/acp/capabilities`,
    eventsUrl: sessionId ? `${origin}/api/acp/sessions/${sessionId}/events` : `${origin}/api/acp/sessions/<SESSION_ID>/events`,
    snippet: JSON.stringify(
      {
        acp: {
          protocolVersion: 1,
          endpoint: rpcUrl,
          capabilitiesUrl: `${origin}/api/acp/capabilities`,
          headers: {
            Authorization: `Bearer ${token}`,
          },
          methods: [
            'initialize',
            'session/new',
            'session/prompt',
            'handoff/manifest',
            'pack/read',
            'pack/validate',
          ],
        },
      },
      null,
      2,
    ),
  };
}
