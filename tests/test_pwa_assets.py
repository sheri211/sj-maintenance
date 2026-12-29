import json
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"


class PwaAssetsTests(unittest.TestCase):
    def test_manifest_declares_installable_scoped_web_app(self):
        manifest = json.loads((APP / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertEqual(manifest["start_url"], "./index.html")
        self.assertEqual(manifest["scope"], "./")
        self.assertEqual(manifest["display"], "standalone")
        self.assertEqual(manifest["icons"][0]["src"], "./icon.webp")
        self.assertEqual(manifest["icons"][0]["type"], "image/webp")

    def test_html_links_manifest_and_registers_service_worker(self):
        html = (APP / "index.html").read_text(encoding="utf-8")
        js = (APP / "app.js").read_text(encoding="utf-8")
        self.assertIn('rel="manifest" href="manifest.webmanifest"', html)
        self.assertIn('navigator.serviceWorker.register("./sw.js")', js)

    def test_service_worker_caches_only_app_shell_and_skips_api(self):
        sw = (APP / "sw.js").read_text(encoding="utf-8")
        for path in ('"./index.html"', '"./styles.css"', '"./app.js"', '"./manifest.webmanifest"', '"./icon.webp"'):
            with self.subTest(path=path):
                self.assertIn(path, sw)
        self.assertIn('url.pathname.includes("/api/")', sw)
        self.assertNotIn("caches.put(request, await response.json())", sw)


    def test_stylesheet_has_no_escaped_newlines_or_joined_rules(self):
        css = (APP / "styles.css").read_text(encoding="utf-8")
        self.assertNotIn(r"\n", css, "literal escaped newline can corrupt adjacent CSS rules")
        self.assertIn("input[type=file]::file-selector-button", css)
        self.assertIn("footer a{", css)


    def test_dynamic_status_regions_are_announced(self):
        html = (APP / "index.html").read_text(encoding="utf-8")
        for element_id in ("dbState", "catalogStatus", "backupStatus", "cloudStatus", "obdStatus", "liveDataStatus"):
            with self.subTest(element_id=element_id):
                self.assertIn(f'id="{element_id}" role="status" aria-live="polite" aria-atomic="true"', html)

    def test_dashboard_labels_have_persian_and_english_copy(self):
        html = (APP / "index.html").read_text(encoding="utf-8")
        for label in ("Registered vehicles", "Service records", "Active reminders", "Recorded costs", "Inspections recorded", "Recent activity"):
            with self.subTest(label=label):
                self.assertIn(f'data-en="{label}"', html)


if __name__ == "__main__":
    unittest.main()
