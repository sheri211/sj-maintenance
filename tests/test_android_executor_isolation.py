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

    def test_obd_bridge_only_accepts_current_read_only_requests(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn('private volatile boolean obdReady = false;', java)
        self.assertIn('normalized.matches("(?:03|0100|0120|0140|0160|0180|01A0|01C0|01E0|010C|010D|0105|0104|010B|010F|0111|0142|01A6|0902|0202|020C|020D|0205|0204)")', java)
        for pid in ("010C", "010D", "0105", "0104", "010B", "010F", "0111", "0142"):
            self.assertIn(pid, java)
        self.assertIn('r.put("operationClass","read_only")', java)
        self.assertIn('if (!obdReady)', java)

    def test_obd_read_does_not_return_partial_response_as_success(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn('boolean promptReceived = false;', java)
        self.assertIn('if (!promptReceived)', java)
        self.assertIn('پاسخ آداپتور ناقص است', java)

    def test_obd_and_vin_work_remain_on_the_serial_command_executor(self):
        java = JAVA_PATH.read_text(encoding="utf-8")
        self.assertIn("private void connectObd(String address, String callbackName)", java)
        self.assertIn("executor.execute(() -> {", java)
        self.assertIn("decodeVinAndRecalls(vin)", java)
        self.assertIn("writeObd(normalized)", java)
        self.assertIn("normalized.matches(\"(?:03|0100|0120|0140|0160|0180|01A0|01C0|01E0|010C|010D|0105|0104|010B|010F|0111|0142|01A6|0902|0202|020C|020D|0205|0204)\")", java)


if __name__ == "__main__":
    unittest.main()
