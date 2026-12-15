import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class CoreBackupTests(unittest.TestCase):
    def test_backup_page_has_direct_json_download_control(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('id="downloadBackupBtn"', html)
        self.assertIn('$("downloadBackupBtn").onclick=', js)
        self.assertIn('SJBridge.saveJsonBackupFile(filename,text,"SJCoreBackupResult")', js)
        self.assertIn("downloadJsonFile(filename,text)", js)

    def test_import_and_export_share_the_same_file_size_limit(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('const CORE_BACKUP_SCHEMA="sj-maintenance-backup"', js)
        self.assertIn("const CORE_BACKUP_MAX_BYTES=10*1024*1024", js)
        self.assertIn('new Blob([text],{type:"application/json"}).size>CORE_BACKUP_MAX_BYTES', js)
        self.assertIn("حجم نسخه پشتیبان اصلی از سقف ۱۰ مگابایت بیشتر است", js)
        self.assertIn("if(file.size>CORE_BACKUP_MAX_BYTES)", js)
        self.assertIn("function validateCoreBackupData(value)", js)
        self.assertIn("ids.has(row.id)", js)
        self.assertIn('typeof row.make!=="string"||typeof row.model!=="string"', js)
        self.assertIn('typeof row.vehicleId!=="string"||typeof row.type!=="string"', js)
        self.assertIn('typeof row.vehicleId!=="string"||typeof row.title!=="string"', js)

    def test_failed_restore_does_not_claim_success_and_keeps_previous_records(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        handler = js[js.index('$("importFile").onchange='):js.index('const TECH_BACKUP_SCHEMA=')]
        self.assertIn("if(!save())", handler)
        self.assertIn("data=previousData", handler)
        self.assertIn("اطلاعات قبلی حفظ شد", handler)
        self.assertIn("بازیابی "+'"+count+" رکورد انجام و در حافظه ذخیره شد."', handler)

    def test_secure_save_rolls_back_unsaved_mutations(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn("let lastPersistedData=JSON.stringify(data)", js)
        self.assertIn("function rollbackUnsavedChanges()", js)
        self.assertIn("rollbackUnsavedChanges();", js)
        self.assertIn("lastPersistedData=serialized", js)
        self.assertIn("return false;", js)

    def test_cloud_restore_uses_same_record_validation_before_persisting(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        handler = js[js.index('$("cloudDownload").onclick='):js.index("renderAll();dbHealth();")]
        self.assertIn("const validatedRemote=validateCoreBackupData(remote)", handler)
        self.assertIn("data=validatedRemote", handler)
        self.assertLess(handler.index("validateCoreBackupData(remote)"), handler.index("secureSave(restoredJson)"))


if __name__ == "__main__":
    unittest.main()
