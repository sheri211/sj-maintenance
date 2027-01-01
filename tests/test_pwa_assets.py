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

    def test_notification_preferences_reload_after_sign_in(self):
        js = (APP / "app.js").read_text(encoding="utf-8")
        self.assertIn('cloudStartAutoSync();\n  loadNotificationPreferences();', js)
        self.assertIn('loadNotificationPreferences()}setInterval(dbHealth,6000)', js)
        self.assertIn('$("notificationEmailEnabled").checked=false', js)
        self.assertIn('$("notificationPushEnabled").checked=false', js)
        self.assertIn('email.disabled=true;push.disabled=true;button.disabled=true', js)
        self.assertIn('Do not replace unknown server state with unchecked boxes', js)
        self.assertIn('push_cleanup_unsupported', js)
        self.assertIn('$("notificationEmailEnabled").disabled=false', js)
        self.assertIn('$("saveNotificationPreferences").disabled=false', js)

    def test_technical_catalogue_assets_are_loaded_and_cached(self):
        html = (APP / "index.html").read_text(encoding="utf-8")
        sw = (APP / "sw.js").read_text(encoding="utf-8")
        self.assertIn('src="sj-technical-catalog.js"', html)
        self.assertIn('src="sj-technical-retrieval.js"', html)
        self.assertIn('src="sj-diagnostic-triage.js"', html)
        self.assertIn('src="sj-reminders.js"', html)
        self.assertIn('src="sj-notification-flow.js"', html)
        self.assertIn('"./sj-technical-catalog.js"', sw)
        self.assertIn('"./sj-technical-retrieval.js"', sw)
        self.assertIn('"./sj-diagnostic-triage.js"', sw)
        self.assertIn('"./sj-reminders.js"', sw)
        self.assertIn('"./sj-notification-flow.js"', sw)
        from scripts.prepare_web_assets import FILES
        self.assertIn("sj-diagnostic-triage.js", FILES)
        self.assertIn("sj-reminders.js", FILES)
        self.assertIn("sj-notification-flow.js", FILES)

    def test_ownership_costs_module_is_loaded_cached_and_packaged(self):
        html = (APP / "index.html").read_text(encoding="utf-8")
        sw = (APP / "sw.js").read_text(encoding="utf-8")
        self.assertIn('src="sj-costs.js"', html)
        self.assertIn('"./sj-costs.js"', sw)
        from scripts.prepare_web_assets import FILES
        self.assertIn("sj-costs.js", FILES)

    def test_service_worker_caches_only_app_shell_and_skips_api(self):
        sw = (APP / "sw.js").read_text(encoding="utf-8")
        for path in ('"./index.html"', '"./styles.css"', '"./app.js"', '"./manifest.webmanifest"', '"./icon.webp"'):
            with self.subTest(path=path):
                self.assertIn(path, sw)
        self.assertIn('url.pathname.includes("/api/")', sw)
        self.assertNotIn("caches.put(request, await response.json())", sw)


if __name__ == "__main__":
    unittest.main()
