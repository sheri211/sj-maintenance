import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class SourceManifestTests(unittest.TestCase):
    def test_source_registry_is_valid_and_provenanced(self):
        manifest = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["schema_version"], 1)
        self.assertGreaterEqual(len(manifest["sources"]), 7)
        ids = set()
        for source in manifest["sources"]:
            self.assertTrue(source["id"])
            self.assertNotIn(source["id"], ids)
            ids.add(source["id"])
            self.assertTrue(source["url"].startswith("https://"))
            self.assertTrue(source["license"])
            self.assertTrue(source["status"])
            self.assertTrue(source["limitations"])

    def test_incompatible_database_licenses_are_kept_separate(self):
        manifest = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf-8"))
        by_id = {item["id"]: item for item in manifest["sources"]}
        self.assertEqual(by_id["vehiclesdb"]["license"], "CC-BY-4.0")
        self.assertEqual(by_id["obdex"]["license"], "CC0-1.0")
        self.assertEqual(by_id["vehicle_makes_models_odbl"]["license"], "ODbL-1.0")
        self.assertIn("separate_database", by_id["vehicle_makes_models_odbl"]["status"])
        self.assertEqual(by_id["epa_fueleconomy"]["status"], "approved_for_attributed_us_market_data_ingestion_excluding_third_party_photographs")
        self.assertIn("FuelEconomy.gov", by_id["epa_fueleconomy"]["name"])
        self.assertIn("US-market", " ".join(by_id["epa_fueleconomy"]["limitations"]))\n        self.assertIn("disclaimer", by_id["epa_fueleconomy"]["license_url"])\n        self.assertIn("Courtesy of FuelEconomy.gov", by_id["epa_fueleconomy"]["attribution"])

    def test_epa_builder_keeps_auditable_source_and_validation(self):
        builder = (ROOT / "scripts" / "build_epa_bundle.py").read_text(encoding="utf-8")
        self.assertIn("https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip", builder)
        self.assertIn("archive_sha256", builder)
        self.assertIn("PRAGMA integrity_check", builder)
        self.assertIn("MIN_ROWS = 30000", builder)


if __name__ == "__main__":
    unittest.main()
