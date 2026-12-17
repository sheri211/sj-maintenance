import unittest
from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parents[1]
WORKFLOW = ROOT / ".github" / "workflows" / "android-signed-release.yml"


class SignedAndroidReleaseWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = WORKFLOW.read_text(encoding="utf-8")
        cls.doc = yaml.safe_load(cls.raw)

    def test_release_is_tagged_and_publishes_github_release_assets(self):
        self.assertIn("tags:", self.raw)
        self.assertIn("'v*'", self.raw)
        self.assertIn("softprops/action-gh-release@v2", self.raw)
        self.assertIn("contents: write", self.raw)

    def test_release_requires_all_owner_signing_secrets_without_debug_fallback(self):
        for secret in (
            "ANDROID_KEYSTORE_BASE64",
            "ANDROID_KEYSTORE_PASSWORD",
            "ANDROID_KEY_ALIAS",
            "ANDROID_KEY_PASSWORD",
        ):
            with self.subTest(secret=secret):
                self.assertIn(secret, self.raw)
        self.assertIn("Require owner-controlled signing keystore", self.raw)
        self.assertIn("stable_owner_signing=true", self.raw)
        self.assertNotIn("assembleDebug", self.raw)

    def test_release_build_verifies_signature_and_hash_before_upload(self):
        self.assertIn("assembleRelease", self.raw)
        self.assertIn('"$APKSIGNER" verify', self.raw)
        self.assertIn("sha256sum", self.raw)
        self.assertIn("app-release-manifest.txt", self.raw)


if __name__ == "__main__":
    unittest.main()
