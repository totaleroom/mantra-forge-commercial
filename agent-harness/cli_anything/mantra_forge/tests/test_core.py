"""Unit tests for Mantra Forge CLI core components."""

import unittest
from cli_anything.mantra_forge.core.session import MantraSession, TIER_CAPABILITIES
from cli_anything.mantra_forge.core.client import MantraClient
from cli_anything.mantra_forge.core.mcp_server import handle_rpc_request, TOOLS

class TestMantraCore(unittest.TestCase):
    def test_session_tier_capabilities(self):
        # Free Tier
        free_session = MantraSession(tier="free")
        self.assertFalse(free_session.is_paid())
        caps = free_session.get_capabilities()
        self.assertEqual(caps["max_nodes"], 4)
        self.assertFalse(caps["unlimited_patches"])

        # Paid Tier (Team)
        team_session = MantraSession(tier="team")
        self.assertTrue(team_session.is_paid())
        team_caps = team_session.get_capabilities()
        self.assertEqual(team_caps["max_nodes"], 32)
        self.assertTrue(team_caps["unlimited_patches"])
        self.assertTrue(team_caps["github_private_export"])

    def test_mcp_initialize_and_tools_list(self):
        client = MantraClient(session=MantraSession(tier="team"))
        
        # Test initialize
        init_req = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}
        resp = handle_rpc_request(init_req, client)
        self.assertIsNotNone(resp)
        assert resp is not None
        self.assertEqual(resp["id"], 1)
        self.assertIn("capabilities", resp["result"])

        # Test tools/list
        list_req = {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}
        list_resp = handle_rpc_request(list_req, client)
        self.assertIsNotNone(list_resp)
        assert list_resp is not None
        self.assertEqual(list_resp["id"], 2)
        tools = list_resp["result"]["tools"]
        self.assertGreaterEqual(len(tools), 4)
        tool_names = [t["name"] for t in tools]
        self.assertIn("mantra_plan", tool_names)
        self.assertIn("mantra_patch", tool_names)
        self.assertIn("mantra_status", tool_names)

    def test_mcp_call_status_under_paid_tier(self):
        client = MantraClient(session=MantraSession(tier="team"))
        call_req = {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "mantra_status", "arguments": {"tier": "team"}},
        }
        resp = handle_rpc_request(call_req, client)
        self.assertIsNotNone(resp)
        assert resp is not None
        self.assertEqual(resp["id"], 3)
        content_text = resp["result"]["content"][0]["text"]
        self.assertIn("Mantra Forge", content_text)
        self.assertIn("team", content_text)

if __name__ == "__main__":
    unittest.main()
