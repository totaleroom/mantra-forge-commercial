"""Click-based CLI and REPL Interface for Mantra Forge."""

import sys
import json
import click
from typing import Optional

from cli_anything.mantra_forge.core.client import MantraClient
from cli_anything.mantra_forge.core.session import MantraSession
from cli_anything.mantra_forge.core.mcp_server import run_mcp_server
from cli_anything.mantra_forge.utils.formatters import output_result

@click.group(invoke_without_command=True)
@click.option("--base-url", default="http://127.0.0.1:3000", help="Mantra Forge backend base URL")
@click.option("--tier", default="team", help="Subscription tier (free, pro, team, enterprise, superadmin)")
@click.option("--json", "as_json", is_flag=True, help="Output machine-readable JSON")
@click.pass_context
def cli(ctx, base_url: str, tier: str, as_json: bool):
    """CLI-Anything Harness & MCP Server for Mantra Forge."""
    session = MantraSession(base_url=base_url, tier=tier)
    client = MantraClient(session=session)
    ctx.obj = {"client": client, "session": session, "as_json": as_json}

    if ctx.invoked_subcommand is None:
        # Default REPL mode
        ctx.invoke(repl)

@cli.command()
@click.pass_context
def repl(ctx):
    """Start interactive Mantra Forge REPL session."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    click.echo(f"⚡ Mantra Forge CLI REPL [Tier: {client.session.tier.upper()}] (Type 'exit' to quit)")
    click.echo(f"   Connected to: {client.base_url}\n")

    while True:
        try:
            cmd = click.prompt("mantra> ", prompt_suffix="", type=str).strip()
            if not cmd:
                continue
            if cmd in ("exit", "quit", "q"):
                click.echo("Exiting Mantra Forge REPL.")
                break

            parts = cmd.split()
            subcmd = parts[0]

            if subcmd == "status":
                res = client.status()
                output_result(res, as_json=as_json)
            elif subcmd == "plan":
                prompt = " ".join(parts[1:]) or "Build modern telemetry SaaS"
                res = client.plan(prompt)
                output_result(res, as_json=as_json)
            elif subcmd == "help":
                click.echo("Available commands: status, plan <prompt>, patch <directive>, mcp, exit")
            else:
                click.echo(f"Unknown command: '{subcmd}'. Type 'help' for usage.")
        except (KeyboardInterrupt, EOFError):
            click.echo("\nSession terminated.")
            break

@cli.command()
@click.pass_context
def status(ctx):
    """Inspect active tier capabilities and backend health."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    res = client.status()
    output_result(res, as_json=as_json)

@cli.command()
@click.option("--prompt", "-p", required=True, help="Application architecture intent or requirements")
@click.pass_context
def brainstorm(ctx, prompt: str):
    """Run multi-subagent brainstorming swarm (Expander + Strategist + Grill Me)."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    res = client.brainstorm(prompt)
    output_result(res, as_json=as_json)

@cli.command()
@click.option("--prompt", "-p", required=True, help="Application architecture intent or requirements")
@click.option("--framework", default="node-react", help="Target framework (node-react, fastapi, etc.)")
@click.option("--scale", default="scale_prod", help="Target scale (proto, team_mvp, scale_prod, enterprise)")
@click.option("--app-type", default="saas", help="Application type (saas, marketplace, ecommerce, agentic_tool)")
@click.pass_context
def plan(ctx, prompt: str, framework: str, scale: str, app_type: str):
    """Synthesize architecture blueprint, floorplan DAG, and entity schema."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    res = client.plan(prompt, framework=framework, options={"scale": scale, "appType": app_type})
    output_result(res, as_json=as_json)

@cli.command()
@click.option("--instruction", "-i", required=True, help="Patch instruction (e.g. Add AuditLog model)")
@click.option("--file", "file_path", required=True, help="File path to patch (e.g. prisma/schema.prisma)")
@click.option("--content", help="Optional initial content of file (defaults to reading from disk)")
@click.pass_context
def patch(ctx, instruction: str, file_path: str, content: Optional[str]):
    """Apply surgical AST multi-turn patch to project files."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]

    if content is None:
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
        except Exception:
            content = "// File placeholder\n"

    files = [{"path": file_path, "content": content, "type": "code"}]
    res = client.patch(instruction, files)
    output_result(res, as_json=as_json)

@cli.command("verify-byok")
@click.option("--base-url", required=True, help="Remote provider API base URL")
@click.option("--api-key", required=True, help="Remote provider API key")
@click.option("--action", default="test", type=click.Choice(["test", "fetch"]), help="Verification action")
@click.pass_context
def verify_byok(ctx, base_url: str, api_key: str, action: str):
    """Verify custom BYOK endpoint connectivity or fetch live models."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    res = client.verify_byok(base_url, api_key, action=action)
    output_result(res, as_json=as_json)

@cli.command("export-github")
@click.option("--repo", required=True, help="Target GitHub repository name")
@click.option("--token", help="Personal Access Token (PAT) with repo scope")
@click.option("--private", is_flag=True, help="Create private repository")
@click.pass_context
def export_github(ctx, repo: str, token: Optional[str], private: bool):
    """Trigger 1-click atomic GitHub repository export."""
    client: MantraClient = ctx.obj["client"]
    as_json: bool = ctx.obj["as_json"]
    # Sample files payload
    files = [
        {"path": "README.md", "content": f"# {repo}\nGenerated by Mantra Forge Studio V2.", "type": "markdown"},
        {"path": "CLAUDE.md", "content": "# Architecture Rules\nStrict TypeScript.", "type": "markdown"},
    ]
    res = client.export_github(repo_name=repo, files=files, pat=token, is_private=private)
    output_result(res, as_json=as_json)

@cli.command()
@click.pass_context
def mcp(ctx):
    """Launch standard Model Context Protocol (MCP) JSON-RPC stdio server."""
    client: MantraClient = ctx.obj["client"]
    run_mcp_server(client)

if __name__ == "__main__":
    cli()
