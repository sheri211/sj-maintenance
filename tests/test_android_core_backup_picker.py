import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA_PATH = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"


class AndroidCoreBackupPickerTests(unittest.TestCase):
    def test_android_bridge_uses_system_create_document_picker(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("@JavascriptInterface public boolean saveJsonBackupFile", java)
        self.assertIn("Intent.ACTION_CREATE_DOCUMENT", java)
        self.assertIn("Intent.CATEGORY_OPENABLE", java)
        self.assertIn('intent.setType("application/json")', java)
        self.assertIn("REQUEST_SAVE_JSON_BACKUP", java)
        self.assertIn("getContentResolver().openOutputStream(destination, \"w\")", java)
        self.assertIn('filename.matches("[A-Za-z0-9._-]{1,100}\\\\.json")', java)
        self.assertIn("60 * 1024 * 1024", java)

    def test_android_save_callback_reports_success_cancel_and_failure(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('response.put("cancelled", true)', java)
        self.assertIn('response.put("ok", true)', java)
        self.assertIn("ذخیره فایل پشتیبان ناموفق بود", java)
        self.assertIn("window.SJCoreBackupResult=raw=>", js)
        self.assertIn('SJBridge.saveJsonBackupFile(filename,text,"SJCoreBackupResult")', js)
        self.assertIn("result.cancelled?", js)

    def test_web_backup_download_fallback_is_retained(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('downloadJsonFile(filename,text)', js)
        self.assertIn('if(window.SJBridge&&SJBridge.saveJsonBackupFile)', js)


if __name__ == "__main__":
    unittest.main()
