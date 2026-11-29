"""Terminal formatting and output serializers for Mantra Forge CLI."""

import json
from typing import Any, Dict

def output_result(data: Any, as_json: bool = False) -> None:
    """Format and print result to standard output."""
    if as_json:
        print(json.dumps(data, indent=2, ensure_ascii=False))
        return

    if isinstance(data, dict):
        if "service" in data:
            print(f"\n⚡ {data['service']} [Tier: {data.get('tier', 'unknown').upper()}]")
            print(f"  Backend: {data.get('backend', {}).get('base_url')} (Reachable: {data.get('backend', {}).get('reachable')})")
            print("  Capabilities:")
            for k, v in data.get("capabilities", {}).items():
                print(f"    - {k}: {v}")
            print()
            return

        if "blueprint" in data:
            bp = data["blueprint"]
            nodes = bp.get("floorplan", {}).get("nodes", [])
            edges = bp.get("floorplan", {}).get("edges", [])
            entities = bp.get("contract", {}).get("entities", [])
            print(f"\n📐 Mantra Forge Blueprint Generated [Tier: {data.get('session_tier', 'free').upper()}]")
            print(f"  Nodes: {len(nodes)} | Edges: {len(edges)} | Contract Entities: {len(entities)}")
            for n in nodes[:5]:
                print(f"    • [{n.get('type', 'node').upper()}] {n.get('name')} ({n.get('role')})")
            if len(nodes) > 5:
                print(f"    ... and {len(nodes) - 5} more nodes.")
            print()
            return

        if "updatedFiles" in data or "patchedFiles" in data:
            files_list = data.get("updatedFiles") or data.get("patchedFiles") or []
            print(f"\n✂️ AST Patch Completed ({len(files_list)} file(s))")
            for f in files_list:
                print(f"  • {f.get('path')} [{f.get('status', 'MODIFIED')}]")
            print()
            return

    print(json.dumps(data, indent=2))
