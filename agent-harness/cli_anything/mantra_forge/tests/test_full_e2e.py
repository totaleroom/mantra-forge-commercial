"""End-to-End integration test for Mantra Forge CLI under Paid Tier (Team / Pro)."""

import unittest
from cli_anything.mantra_forge.core.session import MantraSession
from cli_anything.mantra_forge.core.client import MantraClient
from cli_anything.mantra_forge.core.mcp_server import handle_rpc_request

class TestPaidTierE2E(unittest.TestCase):
    def setUp(self):
        # Initialize client configured for Paid Team Tier pointing to live local service
        self.session = MantraSession(tier="team", base_url="http://127.0.0.1:3000")
        self.client = MantraClient(session=self.session)

    def test_01_backend_reachable(self):
        health = self.client.health()
        self.assertTrue(health.get("ok"), f"Mantra Forge backend unreachable: {health}")

    def test_02_paid_tier_status_verification(self):
        status_res = self.client.status()
        self.assertTrue(status_res["success"])
        self.assertEqual(status_res["tier"], "team")
        self.assertTrue(status_res["is_paid"])
        caps = status_res["capabilities"]
        self.assertGreaterEqual(caps["max_nodes"], 32)
        self.assertTrue(caps["unlimited_patches"])
        self.assertTrue(caps["github_private_export"])
        self.assertTrue(caps["full_pack_export"])

    def test_03_paid_tier_plan_synthesis(self):
        prompt = "Build a high-throughput webhook audit orchestrator with PostgreSQL and Better-Auth"
        plan_res = self.client.plan(
            prompt=prompt,
            framework="node-react",
            options={"scale": "scale_prod", "appType": "saas"},
        )
        self.assertTrue(plan_res.get("success"), f"Plan failed: {plan_res}")
        self.assertIn("blueprint", plan_res)
        blueprint = plan_res["blueprint"]
        nodes = blueprint.get("floorplan", {}).get("nodes", [])
        self.assertGreaterEqual(len(nodes), 3, "Blueprint should generate nodes")
        self.assertEqual(plan_res.get("session_tier"), "team")

    def test_04_paid_tier_ast_patch_execution(self):
        initial_prisma = """datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

model User {
  id    String @id @default(uuid())
  email String @unique
}
"""
        patch_res = self.client.patch(
            instruction="Add AuditLog model with id, action, userId, timestamp",
            files=[{"path": "prisma/schema.prisma", "content": initial_prisma, "type": "code"}],
        )
        self.assertTrue(patch_res.get("success"), f"Patch failed: {patch_res}")
        updated_files = patch_res.get("updatedFiles", [])
        self.assertEqual(len(updated_files), 1)
        content = updated_files[0]["content"]
        self.assertIn("model AuditLog", content)
        self.assertIn("event", content)

    def test_05_paid_tier_byok_verify_connectivity(self):
        byok_res = self.client.verify_byok(
            base_url="https://api.openai.com/v1",
            api_key="sk-test-dummy-key-for-connectivity",
            action="test",
        )
        # Endpoint should respond (status may be false due to dummy key or true for connectivity)
        self.assertIn("success", byok_res)
        self.assertIn("latencyMs", byok_res)

    def test_06_mcp_stdio_tool_call_under_paid_tier(self):
        req = {
            "jsonrpc": "2.0",
            "id": 100,
            "method": "tools/call",
            "params": {
                "name": "mantra_plan",
                "arguments": {
                    "prompt": "Autonomous billing telemetry agent",
                    "tier": "team",
                    "scale": "scale_prod",
                },
            },
        }
        resp = handle_rpc_request(req, self.client)
        self.assertIsNotNone(resp)
        assert resp is not None
        self.assertEqual(resp["id"], 100)
        self.assertNotIn("error", resp)
        text_content = resp["result"]["content"][0]["text"]
        self.assertIn("blueprint", text_content)

if __name__ == "__main__":
    unittest.main()
