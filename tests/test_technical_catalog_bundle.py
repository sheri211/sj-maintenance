import json
import tempfile
import unittest
from pathlib import Path

from scripts.prepare_web_assets import prepare


class TechnicalCatalogBundleTests(unittest.TestCase):
    def test_platform_asset_bundle_embeds_versioned_catalog_and_source_registry(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "web"
            prepare(output, with_data=False)

            generated = output / "sj-technical-catalog.js"
            self.assertTrue(generated.is_file())
            text = generated.read_text(encoding="utf-8")
            self.assertIn("window.SJTechnicalCatalog =", text)

            payload = text.split("=", 1)[1].strip().rstrip(";")
            parsed = json.loads(payload)
            self.assertEqual(parsed["catalog"]["schema_version"], 2)
            self.assertEqual(parsed["catalog"]["records"], [])
            self.assertGreaterEqual(len(parsed["source_registry"]["sources"]), 1)

            self.assertTrue((output / "sj-technical-retrieval.js").is_file())


if __name__ == "__main__":
    unittest.main()
