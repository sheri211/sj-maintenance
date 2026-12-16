import base64
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class BrandAssetTests(unittest.TestCase):
    def test_approved_webp_is_the_shared_android_and_web_icon(self):
        encoded = (ROOT / "app" / "brand" / "sj-maintenance-launcher.webp.base64").read_text(encoding="ascii").strip()
        artwork = base64.b64decode(encoded, validate=True)
        self.assertGreater(len(artwork), 1024)
        self.assertEqual(artwork[:4], b"RIFF")
        self.assertEqual(artwork[8:12], b"WEBP")
        self.assertEqual(int.from_bytes(artwork[4:8], "little") + 8, len(artwork))

        workflow = (ROOT / ".github" / "workflows" / "android-apk.yml").read_text(encoding="utf-8")
        manifest = (ROOT / "app" / "src" / "main" / "AndroidManifest.xml").read_text(encoding="utf-8")
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")

        self.assertIn("app/src/main/res/mipmap-nodpi/ic_launcher.webp", workflow)
        self.assertIn("app/src/main/assets/icon.webp", workflow)
        self.assertIn('android:icon="@mipmap/ic_launcher"', manifest)
        self.assertIn('android:roundIcon="@mipmap/ic_launcher"', manifest)
        self.assertIn('href="icon.webp"', html)

    def test_readme_describes_the_approved_artwork(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("exact image supplied by the owner", readme)
        self.assertIn("512 × 512 WebP", readme)
        self.assertNotIn("restrained SJ ligature in near-black on warm porcelain", readme)


if __name__ == "__main__":
    unittest.main()
