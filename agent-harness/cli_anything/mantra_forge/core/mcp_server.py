"""Standard Model Context Protocol (MCP) JSON-RPC Stdio Server for Mantra Forge."""

import sys
import json
import traceback
from typing import Dict, Any, Optional
from cli_anything.mantra_forge.core.client import MantraClient
from cli_anything.mantra_forge.core.session import MantraSession

TOOLS = [
    {
        "name": "mantra_status",
        "description": "Check Mantra Forge backend health, active subscription tier (Free, Pro, Team, Enterprise), and quota entitlements.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "tier": {
                    "type": "string",
                    "description": "Subscription tier to evaluate (free, pro, team, enterprise)",
                    "enum": ["free", "pro", "team", "enterprise", "superadmin"],
                    "default": "team",
                }
            },
        },
    },
    {
        "name": "mantra_plan",
        "description": "Synthesize a full-stack architecture blueprint, floorplan DAG nodes, and entity contracts from a natural language prompt.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Application requirements or feature intent"},
                "tier": {"type": "string", "description": "User subscription tier (free, pro, team)", "default": "team"},
                "framework": {"type": "string", "default": "node-react"},
                "scale": {"type": "string", "default": "scale_prod"},
                "appType": {"type": "string", "default": "saas"},
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "mantra_patch",
        "description": "Apply a surgical AST multi-turn patch to project source files (e.g. inject model into prisma schema or route into App.jsx).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "instruction": {"type": "string", "description": "Patch directive (e.g. Add WebhookLog model)"},
                "files": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "path": {"type": "string"},
                            "content": {"type": "string"},
                            "type": {"type": "string"},
                        },
                        "required": ["path", "content"],
                    },
                    "description": "Source files to be patched",
                },
                "tier": {"type": "string", "default": "team"},
            },
            "required": ["instruction", "files"],
        },
    },
    {
        "name": "mantra_brainstorm",
        "description": "Multi-subagent pre-flight brainstorming swarm (Expander + Strategist + Socratic Challenger 'Grill Me'). Synthesizes spec completion, auto-predicts architecture stack, and generates decisive clickable grill questions.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Raw application intent description"},
                "options": {"type": "object", "description": "Optional current stack parameters"},
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "mantra_verify_byok",
        "description": "Verify custom Bring-Your-Own-Key (BYOK) endpoint connectivity and fetch available models.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "baseUrl": {"type": "string", "description": "Custom API Base URL"},
                "apiKey": {"type": "string", "description": "Remote Provider API Key"},
                "action": {"type": "string", "enum": ["test", "fetch"], "default": "test"},
            },
            "required": ["baseUrl", "apiKey"],
        },
    },
]

def handle_rpc_request(req: Dict[str, Any], client: MantraClient) -> Optional[Dict[str, Any]]:
    req_id = req.get("id")
    method = req.get("method")
    params = req.get("params", {})

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "cli-anything-mantra-forge", "version": "1.0.0"},
            },
        }

    if method == "notifications/initialized":
        return None

    if method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {"tools": TOOLS},
        }

    if method == "tools/call":
        tool_name = params.get("name")
        args = params.get("arguments", {})

        if tool_name == "mantra_status":
            tier = args.get("tier", "team")
            client.session.tier = tier
            res = client.status()
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2)}]},
            }

        elif tool_name == "mantra_plan":
            tier = args.get("tier", "team")
            client.session.tier = tier
            prompt = args.get("prompt", "")
            framework = args.get("framework", "node-react")
            res = client.plan(prompt, framework=framework, options={"scale": args.get("scale"), "appType": args.get("appType")})
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2)}]},
            }

        elif tool_name == "mantra_patch":
            tier = args.get("tier", "team")
            client.session.tier = tier
            instruction = args.get("instruction", "")
            files = args.get("files", [])
            res = client.patch(instruction, files)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2)}]},
            }

        elif tool_name == "mantra_brainstorm":
            prompt = args.get("prompt", "")
            options = args.get("options", {})
            res = client.brainstorm(prompt, options)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2)}]},
            }

        elif tool_name == "mantra_verify_byok":
            res = client.verify_byok(
                base_url=args.get("baseUrl"),
                api_key=args.get("apiKey"),
                action=args.get("action", "test"),
            )
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, indent=2)}]},
            }

        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method or tool not found: {tool_name}"},
        }

    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }

def run_mcp_server(client: MantraClient) -> None:
    """Run JSON-RPC 2.0 loop reading from stdin and writing to stdout."""
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            resp = handle_rpc_request(req, client)
            if resp is not None:
                sys.stdout.write(json.dumps(resp) + "\n")
                sys.stdout.flush()
        except Exception as e:
            err_resp = {
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": f"Parse error: {str(e)}", "data": traceback.format_exc()},
            }
            sys.stdout.write(json.dumps(err_resp) + "\n")
            sys.stdout.flush()
