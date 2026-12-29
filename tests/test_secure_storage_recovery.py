import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA_PATH = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"


class SecureStorageRecoveryTests(unittest.TestCase):
    def test_legacy_browser_data_is_not_removed_when_secure_migration_fails(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        migration_guard = "if(!SJBridge.secureSave(JSON.stringify(legacy)))"
        removal = "localStorage.removeItem(KEY)"
        self.assertIn(migration_guard, js)
        self.assertIn("secureMigrationPending=true", js)
        self.assertIn("return {...emptyData,...legacy}", js)
        self.assertIn("if(secureMigrationPending){", js)
        self.assertIn("try{localStorage.removeItem(KEY);secureMigrationPending=false}catch(e)", js)
        self.assertLess(js.index(migration_guard), js.index(removal))
        self.assertIn("secureStorageFatal", js)
        self.assertIn("if(window.SJBridge)secureStorageFatal=true", js)
        self.assertIn("ذخیره‌سازی امن انجام نشد؛ تغییر ذخیره‌نشده کنار گذاشته شد و نسخه قبلی اطلاعات حفظ شد", js)
        self.assertIn("حافظه امن قبلی قابل خواندن نیست؛ بازیابی برای جلوگیری از بازنویسی داده مسدود شد", js)

    def test_logout_removes_both_active_and_recovery_session_files(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn('File previous=new File(getFilesDir(),"sj-cloud-session.enc.previous")', java)
        self.assertIn('if(previous.exists()&&!previous.delete())throw new Exception("Cannot delete previous encrypted session")', java)

    def test_cloud_logout_reports_secure_delete_failure_before_clearing_session(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        line = next(item for item in js.splitlines() if item.startswith('$("cloudLogout").onclick='))
        self.assertIn('if(!SJBridge.secureSessionSave(""))', line)
        self.assertLess(line.index('if(!SJBridge.secureSessionSave(""))'), line.index("cloudSession=null"))
        self.assertIn("خروج امن کامل نشد", line)

    def test_encrypted_replacement_uses_recovery_copy_for_user_data_and_session(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn('replacePrivateFile(tmp, secureDataFile(), "sj-user-data.enc.previous")', java)
        self.assertIn('replacePrivateFile(tmp, secureSessionFile(), "sj-cloud-session.enc.previous")', java)
        self.assertIn("private void replacePrivateFile(File temp, File target, String backupName)", java)
        self.assertIn("private void recoverPrivateFile(File target, String backupName)", java)
        self.assertIn("private boolean isEncryptedFileValid(File file)", java)

    def test_previous_copy_is_retained_until_target_authentication_succeeds(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        start = java.index("private void recoverPrivateFile(File target, String backupName)")
        end = java.index("private void replacePrivateFile(File temp, File target, String backupName)", start)
        recovery = java[start:end]
        self.assertIn("isEncryptedFileValid(target)", recovery)
        self.assertIn("if (currentValid)", recovery)
        self.assertIn("if (!previous.delete())", recovery)
        self.assertIn("both current and previous copies were retained", recovery)
        self.assertIn("if (!previous.renameTo(target))", recovery)


if __name__ == "__main__":
    unittest.main()
