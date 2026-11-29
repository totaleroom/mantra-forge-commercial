"""HTTP Client communicating with Mantra Forge backend services."""

import requests
from typing import Dict, Any, List, Optional
from cli_anything.mantra_forge.core.session import MantraSession

class MantraClient:
    def __init__(self, session: Optional[MantraSession] = None):
        self.session = session or MantraSession()
        self.base_url = self.session.base_url.rstrip("/")

    def health(self) -> Dict[str, Any]:
        """Check Mantra Forge backend health."""
        try:
            r = requests.get(f"{self.base_url}/", timeout=10)
            return {
                "ok": r.status_code == 200,
                "status_code": r.status_code,
                "server": r.headers.get("server", "unknown"),
            }
        except Exception as e:
            return {"ok": False, "error": str(e)}

    def brainstorm(
        self,
        prompt: str,
        options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Execute multi-sub-agent pre-flight brainstorming via POST /api/agentic/brainstorm."""
        payload = {
            "prompt": prompt,
            "options": options or {},
        }
        url = f"{self.base_url}/api/agentic/brainstorm"
        try:
            r = requests.post(url, json=payload, timeout=20)
            return r.json()
        except requests.exceptions.RequestException as e:
            return {"success": False, "error": str(e), "url": url}

    def plan(
        self,
        prompt: str,
        framework: str = "node-react",
        options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Synthesize architecture blueprint and floorplan DAG via POST /api/agentic/plan."""
        opts = options or {}
        # Apply tier capabilities
        caps = self.session.get_capabilities()
        opts["tier"] = self.session.tier
        opts["maxNodes"] = caps["max_nodes"]

        # If BYOK configured in session, attach
        if self.session.byok_base_url and self.session.byok_api_key:
            opts["byok"] = {
                "baseUrl": self.session.byok_base_url,
                "apiKey": self.session.byok_api_key,
                "model": self.session.byok_model or "default",
            }

        payload = {
            "prompt": prompt,
            "framework": framework,
            "options": opts,
        }

        url = f"{self.base_url}/api/agentic/plan"
        try:
            r = requests.post(url, json=payload, timeout=30)
            r.raise_for_status()
            data = r.json()
            data["session_tier"] = self.session.tier
            data["capabilities"] = caps
            return data
        except requests.exceptions.RequestException as e:
            return {"success": False, "error": str(e), "url": url}

    def patch(
        self,
        instruction: str,
        files: List[Dict[str, Any]],
        options: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Apply surgical AST patch to files via POST /api/agentic/patch."""
        opts = options or {}
        caps = self.session.get_capabilities()
        opts["tier"] = self.session.tier
        opts["unlimitedPatches"] = caps["unlimited_patches"]

        payload = {
            "instruction": instruction,
            "files": files,
            "options": opts,
        }

        url = f"{self.base_url}/api/agentic/patch"
        try:
            r = requests.post(url, json=payload, timeout=30)
            r.raise_for_status()
            return r.json()
        except requests.exceptions.RequestException as e:
            return {"success": False, "error": str(e), "url": url}

    def verify_byok(
        self,
        base_url: str,
        api_key: str,
        action: str = "test",
    ) -> Dict[str, Any]:
        """Test endpoint connectivity or fetch live models via POST /api/agentic/byok-verify."""
        payload = {
            "baseUrl": base_url,
            "apiKey": api_key,
            "action": action,
        }

        url = f"{self.base_url}/api/agentic/byok-verify"
        try:
            r = requests.post(url, json=payload, timeout=20)
            try:
                return r.json()
            except Exception:
                return {"success": False, "status": r.status_code, "error": r.text}
        except requests.exceptions.RequestException as e:
            return {"success": False, "error": str(e), "url": url}

    def export_github(
        self,
        repo_name: str,
        files: List[Dict[str, Any]],
        pat: Optional[str] = None,
        is_private: bool = False,
        description: str = "Exported from Mantra Forge Studio V2",
    ) -> Dict[str, Any]:
        """Trigger atomic GitHub export via POST /api/agentic/github-export."""
        payload = {
            "repoName": repo_name,
            "files": files,
            "pat": pat,
            "isPrivate": is_private,
            "description": description,
        }

        url = f"{self.base_url}/api/agentic/github-export"
        try:
            r = requests.post(url, json=payload, timeout=30)
            return r.json()
        except requests.exceptions.RequestException as e:
            return {"success": False, "error": str(e), "url": url}

    def status(self) -> Dict[str, Any]:
        """Return full tier capabilities, backend health, and active features."""
        health_info = self.health()
        caps = self.session.get_capabilities()
        return {
            "success": True,
            "service": "Mantra Forge Studio V2",
            "tier": self.session.tier,
            "is_paid": self.session.is_paid(),
            "capabilities": caps,
            "backend": {
                "base_url": self.base_url,
                "reachable": health_info.get("ok", False),
                "status_code": health_info.get("status_code"),
            },
        }
