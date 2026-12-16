import unittest
from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "backend" / "openapi" / "sj-platform-v1.yaml"


class OpenApiContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = yaml.safe_load(SPEC.read_text(encoding="utf-8"))

    def test_contract_is_versioned_and_not_misrepresented_as_implemented(self):
        self.assertEqual(self.doc["openapi"], "3.1.0")
        self.assertEqual(self.doc["info"]["version"], "1.0.0")
        self.assertEqual(self.doc["x-sj-implementation-status"], "planned-contract-only")
        self.assertIn("not implemented or deployed yet", self.doc["info"]["description"])

    def test_sensitive_vip_and_webhook_boundaries_are_explicit(self):
        self.assertIn("/v1/entitlements", self.doc["paths"])
        self.assertIn("/v1/checkout-sessions", self.doc["paths"])
        self.assertIn("/internal/webhooks/payments/{provider}", self.doc["paths"])
        self.assertEqual(self.doc["paths"]["/internal/webhooks/payments/{provider}"]["post"]["security"], [])

    def test_diagnostic_api_is_metadata_only_not_remote_ecu_control(self):
        description = self.doc["paths"]["/v1/diagnostic-sessions"]["post"]["description"]
        self.assertIn("not a remote ECU command endpoint", description)
        self.assertNotIn("/v1/ecu/write", self.doc["paths"])

    def test_core_resources_have_schemas(self):
        schemas = self.doc["components"]["schemas"]
        for name in ("Vehicle", "ServiceRecord", "Inspection", "DiagnosticSession", "DtcEvent", "Entitlement", "PaymentOrder"):
            with self.subTest(schema=name):
                self.assertIn(name, schemas)


if __name__ == "__main__":
    unittest.main()
