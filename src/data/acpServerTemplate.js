export const acpServerTemplate = `import * as readline from 'readline';

interface JsonRpcRequest {
  jsonrpc: '2.0';
  method: string;
  params?: any;
  id?: string | number | null;
}

interface JsonRpcResponse {
  jsonrpc: '2.0';
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
  id: string | number | null;
}

class AcpServer {
  private rl: readline.Interface;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: false
    });
  }

  public start() {
    this.rl.on('line', (line) => {
      try {
        const request: JsonRpcRequest = JSON.parse(line);
        this.handleRequest(request);
      } catch (err: any) {
        this.sendError(null, -32700, 'Parse error: Invalid JSON');
      }
    });
    console.error('🚀 ACP Agent Server running over stdio...');
  }

  private handleRequest(req: JsonRpcRequest) {
    if (req.jsonrpc !== '2.0') {
      return this.sendError(req.id || null, -32600, 'Invalid Request: missing jsonrpc version');
    }

    switch (req.method) {
      case 'initialize':
        return this.sendResult(req.id, {
          protocolVersion: '2024-11-05',
          capabilities: {
            tools: {}
          },
          serverInfo: {
            name: 'Mantra-Forge-ACP-Agent',
            version: '1.0.0'
          }
        });

      case 'tools/list':
        return this.sendResult(req.id, {
          tools: [
            {
              name: 'query_schema',
              description: 'Retrieve database schema definitions and types.',
              inputSchema: {
                type: 'object',
                properties: {}
              }
            },
            {
              name: 'health_check',
              description: 'Retrieve local agent status and errors.',
              inputSchema: {
                type: 'object',
                properties: {}
              }
            }
          ]
        });

      case 'tools/call':
        return this.handleToolCall(req);

      default:
        return this.sendError(req.id || null, -32601, \`Method not found: \${req.method}\`);
    }
  }

  private handleToolCall(req: JsonRpcRequest) {
    const { name, arguments: args } = req.params || {};
    if (!name) {
      return this.sendError(req.id, -32602, 'Invalid params: name is required');
    }

    // Execute tool
    switch (name) {
      case 'query_schema':
        return this.sendResult(req.id, {
          content: [
            {
              type: 'text',
              text: 'Active Database Schema loaded in context'
            }
          ]
        });
      case 'health_check':
        return this.sendResult(req.id, {
          content: [
            {
              type: 'text',
              text: 'All systems green'
            }
          ]
        });
      default:
        return this.sendError(req.id, -32601, \`Tool not found: \${name}\`);
    }
  }

  private sendResult(id: any, result: any) {
    const response: JsonRpcResponse = {
      jsonrpc: '2.0',
      result,
      id
    };
    this.write(response);
  }

  private sendError(id: any, code: number, message: string, data?: any) {
    const response: JsonRpcResponse = {
      jsonrpc: '2.0',
      error: { code, message, data },
      id
    };
    this.write(response);
  }

  private write(payload: any) {
    process.stdout.write(JSON.stringify(payload) + '\\n');
  }
}

const server = new AcpServer();
server.start();
`;
