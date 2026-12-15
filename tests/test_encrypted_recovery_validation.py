import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA_PATH = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"


class EncryptedRecoveryValidationTests(unittest.TestCase):
    def test_both_current_and_previous_copies_are_authenticated_before_recovery(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        start = java.index("private void recoverPrivateFile(File target, String backupName)")
        end = java.index("private void replacePrivateFile(File temp, File target, String backupName)", start)
        method = java[start:end]
        self.assertIn("isEncryptedFileValid(target)", method)
        self.assertIn("isEncryptedFileValid(previous)", method)
        self.assertIn("else if (previousValid)", method)
        self.assertIn("Both encrypted copies failed authentication; both were retained", method)
        self.assertIn("if (!previousValid) throw new Exception", method)

    def test_new_encrypted_file_is_authenticated_before_recovery_copy_is_deleted(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        start = java.index("private void replacePrivateFile(File temp, File target, String backupName)")
        end = java.index("private File secureSessionFile()", start)
        method = java[start:end]
        self.assertIn("isEncryptedFileValid(target)", method)
        self.assertLess(method.index("isEncryptedFileValid(target)"), method.index("if (previous.exists()) previous.delete()"))
        self.assertIn("previous.renameTo(target)", method)


if __name__ == "__main__":
    unittest.main()
