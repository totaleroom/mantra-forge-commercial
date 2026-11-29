/**
 * Agent Client Protocol (ACP) v1 JSON-RPC 2.0 Types & Constants.
 * Standardizes session lifecycle, BYOK-backed harness prompts, streaming updates, and handoff manifest inspection.
 */

export const ACP_PROTOCOL_VERSION = 1;

export const ACP_METHODS = [
  "initialize",
  "session/new",
  "session/load",
  "session/list",
  "session/prompt",
  "session/cancel",
  "handoff/manifest",
  "pack/read",
  "pack/validate",
] as const;

export type AcpMethod = (typeof ACP_METHODS)[number];

export type AcpStopReason = "end_turn" | "cancelled" | "error";

export type AcpUpdateKind =
  | "plan"
  | "agent_thought_chunk"
  | "agent_message_chunk"
  | "tool_call"
  | "tool_call_update"
  | "done"
  | "error";

export interface AcpSessionUpdate {
  seq: number;
  sessionId: string;
  sessionUpdate: AcpUpdateKind;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface AcpByokConfig {
  providerId?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface AcpJsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface AcpJsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}
