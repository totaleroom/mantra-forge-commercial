"""Session and tier configuration manager for Mantra Forge CLI."""

from dataclasses import dataclass, field
from typing import Dict, Any, Optional

TIER_CAPABILITIES = {
    "free": {
        "max_nodes": 4,
        "unlimited_patches": False,
        "mcp_server": False,
        "knowledge_base": False,
        "github_private_export": False,
        "full_pack_export": False,
        "self_correction": False,
        "token_limit": 4000,
        "label": "Free Tier (Guest / Trial)",
    },
    "pro": {
        "max_nodes": 12,
        "unlimited_patches": True,
        "mcp_server": True,
        "knowledge_base": True,
        "github_private_export": True,
        "full_pack_export": True,
        "self_correction": True,
        "token_limit": 16000,
        "label": "Pro Tier (Paid Individual)",
    },
    "team": {
        "max_nodes": 32,
        "unlimited_patches": True,
        "mcp_server": True,
        "knowledge_base": True,
        "github_private_export": True,
        "full_pack_export": True,
        "self_correction": True,
        "token_limit": 32000,
        "label": "Team Tier (Paid Organization)",
    },
    "enterprise": {
        "max_nodes": 128,
        "unlimited_patches": True,
        "mcp_server": True,
        "knowledge_base": True,
        "github_private_export": True,
        "full_pack_export": True,
        "self_correction": True,
        "token_limit": 128000,
        "label": "Enterprise HA (Dedicated SLA)",
    },
    "superadmin": {
        "max_nodes": 999,
        "unlimited_patches": True,
        "mcp_server": True,
        "knowledge_base": True,
        "github_private_export": True,
        "full_pack_export": True,
        "self_correction": True,
        "token_limit": 999999,
        "label": "Superadmin (Root Access)",
    },
}

@dataclass
class MantraSession:
    tier: str = "team"
    base_url: str = "http://127.0.0.1:3000"
    api_key: Optional[str] = None
    byok_base_url: Optional[str] = None
    byok_api_key: Optional[str] = None
    byok_model: Optional[str] = None

    def get_capabilities(self) -> Dict[str, Any]:
        tier_key = self.tier.lower()
        return TIER_CAPABILITIES.get(tier_key, TIER_CAPABILITIES["free"])

    def is_paid(self) -> bool:
        return self.tier.lower() in ("pro", "team", "enterprise", "superadmin")
