import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA_PATH = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"


class AndroidExecutorIsolationTests(unittest.TestCase):
    def test_large_data_installation_is_not_queued_with_diagnostic_commands(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("private final ExecutorService executor = Executors.newSingleThreadExecutor()", java)
        self.assertIn("private final ExecutorService dataExecutor = Executors.newFixedThreadPool(3)", java)
        self.assertIn("dataExecutor.execute(this::ensureDtcDatabase)", java)
        self.assertIn("dataExecutor.execute(this::ensureEpaDatabase)", java)
        self.assertIn("dataExecutor.execute(() ->", java)
        self.assertIn("executor.execute(() ->", java)
        self.assertIn("executor.shutdownNow();", java)
        self.assertIn("dataExecutor.shutdownNow();", java)

    def test_obd_and_vin_work_remain_on_the_serial_command_executor(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("private void connectObd(String address, String callbackName)", java)
        self.assertIn("executor.execute(() -> {", java)
        self.assertIn("decodeVinAndRecalls(vin)", java)
        self.assertIn("writeObd(command.trim().toUpperCase())", java)


if __name__ == "__main__":
    unittest.main()
