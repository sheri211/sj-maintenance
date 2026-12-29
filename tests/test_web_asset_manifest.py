"""Keep the HTML script manifest, packaged assets and PWA app shell in sync."""
from pathlib import Path
import re
import unittest

from scripts.prepare_web_assets import FILES

ROOT = Path(__file__).resolve().parents[1]


class WebAssetManifestTests(unittest.TestCase):
    def test_every_local_script_is_packaged_and_precached(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        service_worker = (ROOT / "app" / "sw.js").read_text(encoding="utf-8")
        scripts = set(re.findall(r'<script\s+src="([^"]+)"', html))
        packaged = set(FILES)
        app_shell_match = re.search(r"const APP_SHELL = \[(.*?)\];", service_worker, re.S)
        self.assertIsNotNone(app_shell_match, "service worker must declare APP_SHELL")
        precached = {value.removeprefix("./") for value in re.findall(r'"([^"]+)"', app_shell_match.group(1))}
        self.assertEqual(scripts - packaged, set(), "every local script must be copied into packaged builds")
        self.assertEqual(scripts - precached, set(), "every local script must be precached for offline startup")

    def test_locale_script_is_in_the_web_build_and_service_worker(self):
        self.assertIn("sj-i18n.js", FILES)
        service_worker = (ROOT / "app" / "sw.js").read_text(encoding="utf-8")
        self.assertIn('"./sj-i18n.js"', service_worker)


if __name__ == "__main__":
    unittest.main()
