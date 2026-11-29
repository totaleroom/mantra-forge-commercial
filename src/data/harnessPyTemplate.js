export const harnessPyTemplate = `import os
import sys
import json
import re

class PythonAgentHarness:
    """
    Sebastian Raschka's 6-Component Agentic Coding Harness
    Components:
    1. Workspace Context Management
    2. Prompt Shaping & Prompt Caching
    3. Tool Sandbox Routing (read_file, run_command)
    4. Token Budgeting & Compaction (OMNI style)
    5. State Resumption & History
    6. Bounded Subagent Delegation
    """

    def __init__(self, workspace_path: str = "."):
        self.workspace = workspace_path
        self.history = []
        self.token_limit = 100000
        self.token_used = 0
        self.tools = {
            "read_file": self.tool_read_file,
            "run_command": self.tool_run_command
        }
        self.cache = {}

    # 1. Workspace Context
    def get_context(self) -> str:
        context_files = [
            ".agent/knowledge/global/code-style.md",
            ".agent/knowledge/project/database-schema.md"
        ]
        merged = []
        for file in context_files:
            if os.path.exists(file):
                with open(file, "r") as f:
                    merged.append(f"=== {file} ===\\n" + f.read())
        return "\\n\\n".join(merged)

    # 2. Prompt Cache
    def get_cached_response(self, prompt_hash: str):
        return self.cache.get(prompt_hash)

    def set_cached_response(self, prompt_hash: str, response: str):
        self.cache[prompt_hash] = response

    # 3. Tool Sandbox
    def execute_tool(self, tool_name: str, args: dict):
        if tool_name not in self.tools:
            return {"error": f"Tool '{tool_name}' is not allowed in sandbox"}
        return self.tools[tool_name](args)

    def tool_read_file(self, args):
        path = args.get("path")
        if not path:
            return {"error": "Missing path parameter"}
        try:
            with open(path, "r") as f:
                return {"content": f.read()}
        except Exception as e:
            return {"error": str(e)}

    def tool_run_command(self, args):
        cmd = args.get("command")
        if not cmd:
            return {"error": "Missing command parameter"}
        # OMNI-style noise-filtering: check for unsafe keywords
        unsafe = ["rm -rf", "mkfs", "dd"]
        if any(u in cmd for u in unsafe):
            return {"error": "Command contains unsafe operation"}
        import subprocess
        try:
            res = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=30)
            # Compaction middleware logic (OMNI-style)
            output = res.stdout if res.returncode == 0 else res.stderr
            return {
                "exit_code": res.returncode,
                "output": self.compact_output(output)
            }
        except Exception as e:
            return {"error": str(e)}

    # 4. Token Reduction & Output Compactor (OMNI style)
    def compact_output(self, text: str) -> str:
        # Filter out verbose success logs, repetitive traces, and keep errors short
        if not text:
            return ""
        # Remove empty lines
        lines = [line for line in text.splitlines() if line.strip()]
        # If output is too long, crop middle and keep start/end
        if len(lines) > 40:
            lines = lines[:15] + ["... [Output truncated by OMNI Compactor middleware] ..."] + lines[-15:]
        return "\\n".join(lines)

    # 5. Resumption
    def save_state(self, path: str = ".agent/session-state.json"):
        state = {
            "history": self.history,
            "token_used": self.token_used,
            "cache_keys": list(self.cache.keys())
        }
        with open(path, "w") as f:
            json.dump(state, f)

    def resume_state(self, path: str = ".agent/session-state.json"):
        if os.path.exists(path):
            with open(path, "r") as f:
                state = json.load(f)
                self.history = state.get("history", [])
                self.token_used = state.get("token_used", 0)

    # 6. Bounded Subagents
    def delegate_to_subagent(self, role: str, prompt: str):
        print(f"[Subagent: {role}] processing task...")
        # Stub implementation for recursive agent loops
        return f"Subagent result for: {prompt}"

if __name__ == "__main__":
    harness = PythonAgentHarness()
    harness.resume_state()
    print("🐍 Raschka-style Python Agent Harness initialized.")
`;
