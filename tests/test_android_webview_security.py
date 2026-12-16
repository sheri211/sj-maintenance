import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"
HTML = ROOT / "app" / "index.html"


class AndroidWebViewSecurityTests(unittest.TestCase):
    def test_android_webview_restricts_file_origin_and_mixed_content(self):
        java = JAVA.read_text(encoding="utf-8")
        self.assertIn("setAllowFileAccessFromFileURLs(false)", java)
        self.assertIn("setAllowUniversalAccessFromFileURLs(false)", java)
        self.assertIn("MIXED_CONTENT_NEVER_ALLOW", java)
        self.assertIn("setJavaScriptCanOpenWindowsAutomatically(false)", java)
        self.assertIn("setSupportMultipleWindows(false)", java)
        self.assertIn("ApplicationInfo.FLAG_DEBUGGABLE", java)
        self.assertIn("WebView.setWebContentsDebuggingEnabled(appIsDebuggable)", java)

    def test_webview_navigation_allows_only_local_assets_and_https_external_links(self):
        java = JAVA.read_text(encoding="utf-8")
        self.assertIn('url.startsWith("file:///android_asset/")', java)
        self.assertIn('url.startsWith("https://")', java)
        self.assertIn('// Block file:, intent:, javascript:, http: and unknown schemes', java)

    def test_web_content_security_policy_blocks_remote_scripts_and_objects(self):
        html = HTML.read_text(encoding="utf-8")
        self.assertIn('http-equiv="Content-Security-Policy"', html)
        self.assertIn("script-src 'self'", html)
        self.assertIn("object-src 'none'", html)
        self.assertIn("frame-src 'self' blob:", html)
        self.assertNotIn("unsafe-eval", html)


if __name__ == "__main__":
    unittest.main()
