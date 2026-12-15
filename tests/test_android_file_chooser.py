import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA_PATH = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"


class AndroidFileChooserTests(unittest.TestCase):
    def test_android_webview_exposes_system_file_chooser(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("import android.webkit.ValueCallback;", java)
        self.assertIn("new WebChromeClient() {", java)
        self.assertIn("onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback", java)
        self.assertIn("fileChooserParams.createIntent()", java)
        self.assertIn("REQUEST_OPEN_APP_FILE", java)
        self.assertIn("WebChromeClient.FileChooserParams.parseResult(resultCode, resultData)", java)

    def test_file_chooser_returns_selected_uris_to_webview_and_cleans_up(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("fileCallback.onReceiveValue(selected)", java)
        self.assertIn("filePathCallback.onReceiveValue(null)", java)
        self.assertIn("pendingFileChooserCallback.onReceiveValue(null)", java)
        self.assertIn("pendingFileChooserCallback = null", java)

    def test_core_and_technical_import_controls_remain_available(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="importFile"', html)
        self.assertIn('id="importTechFile"', html)
        self.assertIn('name="file" type="file"', html)


if __name__ == "__main__":
    unittest.main()
