import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class AndroidReleaseVersionTests(unittest.TestCase):
    def test_gradle_and_apk_signing_manifest_use_same_version(self):
        gradle = (ROOT / "app" / "build.gradle").read_text(encoding="utf-8")
        workflow = (ROOT / ".github" / "workflows" / "android-apk.yml").read_text(encoding="utf-8")
        java = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")
        name = re.search(r"versionName '([^']+)'", gradle)
        code = re.search(r"versionCode (\d+)", gradle)
        self.assertIsNotNone(name)
        self.assertIsNotNone(code)
        self.assertIn(f'version_name={name.group(1)}', workflow)
        self.assertIn(f'version_code={code.group(1)}', workflow)
        self.assertIn(f'SJ-Maintenance-Android/{name.group(1)}', java)

    def test_expected_development_version_is_1_5_0_code_11(self):
        gradle = (ROOT / "app" / "build.gradle").read_text(encoding="utf-8")
        self.assertIn("versionName '1.5.0'", gradle)
        self.assertIn("versionCode 11", gradle)


if __name__ == "__main__":
    unittest.main()
