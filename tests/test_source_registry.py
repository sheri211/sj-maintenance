import json
import tempfile
import unittest
from pathlib import Path

from scripts.validate_source_registry import DEFAULT_REGISTRY, is_approved_status, validate


class SourceRegistryTests(unittest.TestCase):
    def setUp(self):
        self.document = json.loads(DEFAULT_REGISTRY.read_text(encoding="utf-8"))

    def test_repository_registry_passes(self):
        self.assertEqual(validate(self.document), [])

    def test_duplicate_ids_are_rejected(self):
        doc = json.loads(json.dumps(self.document))
        doc["sources"].append(dict(doc["sources"][0]))
        self.assertTrue(any("duplicate source id" in e for e in validate(doc)))

    def test_insecure_source_url_is_rejected(self):
        doc = json.loads(json.dumps(self.document))
        doc["sources"][0]["url"] = "http://example.com/data"
        self.assertTrue(any(".url must be an absolute HTTPS URL" in e for e in validate(doc)))

    def test_approved_source_requires_attribution(self):
        doc = json.loads(json.dumps(self.document))
        doc["sources"][0]["attribution"] = ""
        self.assertTrue(any("attribution is required" in e for e in validate(doc)))

    def test_unknown_license_is_not_silently_accepted_as_blank(self):
        doc = json.loads(json.dumps(self.document))
        doc["sources"][0]["license"] = ""
        self.assertTrue(any(".license is required" in e for e in validate(doc)))

    def test_not_approved_candidates_are_not_counted_as_approved(self):
        self.assertFalse(is_approved_status("candidate_only_not_approved_for_verified_repair_guidance"))
        self.assertFalse(is_approved_status("quarantined_candidate_not_approved_for_distribution"))
        self.assertTrue(is_approved_status("approved_for_attributed_taxonomy_ingestion"))

    def test_oem_portals_are_registered_without_claiming_redistribution_rights(self):
        by_id = {item["id"]: item for item in self.document["sources"]}
        expected = {"bmw_aos", "mercedes_xentry", "audi_erwin", "porsche_pcss"}
        self.assertTrue(expected <= set(by_id))
        for source_id in expected:
            source = by_id[source_id]
            self.assertIn("permission_required", source["status"])
            self.assertNotIn("approved", source["status"])
            self.assertTrue(source["limitations"])
            self.assertTrue(source["update_policy"])


if __name__ == "__main__":
    unittest.main()
