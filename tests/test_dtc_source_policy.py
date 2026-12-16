import copy
import json
import unittest
from pathlib import Path

from scripts.validate_dtc_source_policy import validate

ROOT = Path(__file__).resolve().parents[1]


class DtcSourcePolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads((ROOT / "data" / "dtc-candidate-policy.json").read_text(encoding="utf-8"))
        self.sources = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf-8"))
        self.coverage = json.loads((ROOT / "data" / "manufacturer-coverage.json").read_text(encoding="utf-8"))
        self.builder = (ROOT / "scripts" / "build_open_data_bundle.py").read_text(encoding="utf-8")

    def test_candidate_remains_quarantined_and_not_in_offline_bundle(self):
        self.assertEqual(validate(self.policy, self.sources, self.coverage, self.builder), [])
        candidate = self.policy["candidates"][0]
        self.assertEqual(candidate["status"], "quarantined")
        self.assertFalse(candidate["distribution_enabled"])
        self.assertEqual(self.coverage["domains"]["manufacturer_dtc"]["status"], "generic_only")

    def test_quarantine_cannot_be_disabled(self):
        policy = copy.deepcopy(self.policy)
        policy["candidates"][0]["distribution_enabled"] = True
        self.assertTrue(any("must not be enabled" in error for error in validate(policy, self.sources, self.coverage, self.builder)))

    def test_registry_cannot_mark_quarantined_candidate_approved(self):
        sources = copy.deepcopy(self.sources)
        record = next(item for item in sources["sources"] if item["id"] == "driveforge_vehicle_db")
        record["status"] = "approved_for_distribution"
        self.assertTrue(any("must remain candidate/quarantined" in error for error in validate(self.policy, sources, self.coverage, self.builder)))

    def test_candidate_cannot_be_referenced_by_shipping_builder(self):
        builder = self.builder + "\n# https://github.com/driveforgelabs/vehicle-db\n"
        self.assertTrue(any("referenced by the distributable" in error for error in validate(self.policy, self.sources, self.coverage, builder)))

    def test_manufacturer_coverage_does_not_claim_oem_dtc_completeness(self):
        coverage = copy.deepcopy(self.coverage)
        coverage["domains"]["manufacturer_dtc"]["status"] = "partial"
        self.assertTrue(any("must remain generic_only" in error for error in validate(self.policy, self.sources, coverage, self.builder)))


if __name__ == "__main__":
    unittest.main()
