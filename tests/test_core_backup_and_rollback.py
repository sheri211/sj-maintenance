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

    def test_backup_validation_rejects_records_linked_to_missing_vehicles(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn("const vehicleIds=new Set(value.vehicles.map(vehicle=>vehicle.id));", js)
        self.assertIn("[\"services\",\"reminders\",\"inspections\",\"fuel\",\"orders\",\"diagnostics\",\"ownershipExpenses\"]", js)
        self.assertIn("!vehicleIds.has(row.vehicleId)", js)
        self.assertIn("به خودرویی اشاره می‌کند که وجود ندارد", js)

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

    def test_cloud_restore_validates_remote_payload_before_persisting_and_updates_sync_baseline(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        handler = js[js.index('$("cloudDownload").onclick='):js.index('window.addEventListener("online"')]
        self.assertIn("const s=await cloudEnsureSession()", handler)
        self.assertIn("const remote=await cloudReadRemote(s.user.id)", handler)
        self.assertIn("cloudAssertCurrentAccount(s.user.id)", handler)
        self.assertIn("const validatedRemote=validateCoreBackupData(remote.payload)", handler)
        self.assertIn("cloudPersistLocalData(validatedRemote)", handler)
        self.assertIn("cloudSaveBaseline(s.user.id", handler)
        self.assertLess(handler.index("cloudEnsureSession()"), handler.index("cloudAssertCurrentAccount(s.user.id)"))
        self.assertLess(handler.index("cloudAssertCurrentAccount(s.user.id)"), handler.index("cloudReadRemote(s.user.id)"))
        self.assertLess(handler.index("cloudReadRemote(s.user.id)"), handler.index("validateCoreBackupData(remote.payload)"))
        self.assertLess(handler.index("validateCoreBackupData(remote.payload)"), handler.index("cloudPersistLocalData(validatedRemote)"))
        self.assertIn("return {payload:validateCoreBackupData(row.payload),updated_at:row.updated_at}", js)


if __name__ == "__main__":
    unittest.main()
