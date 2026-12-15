import json
import tempfile
import unittest
from pathlib import Path

from scripts.validate_source_registry import DEFAULT_REGISTRY, validate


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


if __name__ == "__main__":
    unittest.main()
