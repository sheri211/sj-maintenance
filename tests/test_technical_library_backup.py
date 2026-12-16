import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class TechnicalLibraryBackupTests(unittest.TestCase):
    def test_backup_controls_exist_in_technical_library(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="exportTechBtn"', html)
        self.assertIn('id="importTechFile"', html)
        self.assertIn('id="techBackupStatus"', html)

    def test_export_and_restore_keep_file_blobs_and_enforce_size_limit(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('const TECH_BACKUP_SCHEMA="sj-maintenance-technical-library"', js)
        self.assertIn("const TECH_BACKUP_MAX_BYTES=40*1024*1024", js)
        self.assertIn("const TECH_BACKUP_JSON_MAX_BYTES=60*1024*1024", js)
        self.assertIn('new Blob([json],{type:"application/json;charset=utf-8"}).size', js)
        self.assertIn("jsonBytes>TECH_BACKUP_JSON_MAX_BYTES", js)
        self.assertIn("از سقف ۶۰ مگابایت بیشتر است", js)
        self.assertIn("blobToBase64", js)
        self.assertIn("base64ToBlob", js)
        self.assertIn('copy.blobBase64=await blobToBase64(item.blob)', js)
        self.assertIn('blob=base64ToBlob(item.blobBase64,type)', js)
        self.assertIn('store.put(item)', js)
        self.assertIn('شناسه‌های تکراری با نسخه واردشده جایگزین می‌شوند', js)

    def test_backup_restore_accept_only_supported_document_mime_types(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        for mime in ("application/pdf", "image/png", "image/jpeg", "image/webp"):
            self.assertIn(mime, js)

    def test_android_technical_library_export_uses_native_document_picker(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        java = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")
        self.assertIn('if(window.SJBridge&&SJBridge.saveJsonBackupFile)', js)
        self.assertIn('SJBridge.saveJsonBackupFile(filename,json,"SJTechBackupResult")', js)
        self.assertIn("window.SJTechBackupResult=raw=>", js)
        self.assertIn('saveJsonBackupFile(String filename, String content, String callbackName)', java)
        self.assertIn("60 * 1024 * 1024", java)
        self.assertIn("result.cancelled?", js)


if __name__ == "__main__":
    unittest.main()
