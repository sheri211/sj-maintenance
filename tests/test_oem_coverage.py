import unittest
from scripts.validate_oem_coverage import validate


class OemCoverageTests(unittest.TestCase):
    def test_oem_coverage_contract_is_valid(self):
        self.assertEqual(validate(), [])

    def test_coverage_does_not_claim_unbuilt_oem_data(self):
        import json
        from pathlib import Path
        root = Path(__file__).resolve().parents[1]
        data = json.loads((root / "data" / "manufacturer-coverage.json").read_text(encoding="utf-8"))
        self.assertEqual(data["manufacturers"]["BMW"]["status"], "taxonomy_only")
        self.assertEqual(data["manufacturers"]["Mercedes-Benz"]["status"], "taxonomy_only")
        self.assertEqual(data["manufacturers"]["Audi"]["status"], "taxonomy_only")
        self.assertEqual(data["manufacturers"]["Porsche"]["status"], "taxonomy_only")
        for key in ("engine_transmission_specs", "service_fluids", "torque_specs",
                    "wiring_connectors_fuses", "exploded_parts_views"):
            self.assertEqual(data["domains"][key]["status"], "not_yet_ingested")


if __name__ == "__main__":
    unittest.main()
