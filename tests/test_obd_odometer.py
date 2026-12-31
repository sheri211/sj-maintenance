import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class OdometerCaptureContractTests(unittest.TestCase):
    def test_android_bridge_allows_only_the_new_read_only_pid(self):
        source = (ROOT / "app/src/main/java/com/sj/maintenance/MainActivity.java").read_text(encoding="utf-8")
        self.assertIn("01A6", source)
        self.assertIn("0902", source)
        self.assertIn('operationClass","read_only"', source)
        self.assertIn('(?:03|0100|0120|0140|0160|0180|01A0|01C0|01E0|010C|010D|0105|0104|010B|010F|0111|0142|01A6|0902|0202|020C|020D|0205|0204)', source)

    def test_capture_requires_explicit_confirmation_and_rejects_rollback(self):
        source = (ROOT / "app/app.js").read_text(encoding="utf-8")
        self.assertIn('obdCall("01A6")', source)
        self.assertIn('obdCall("0902")', source)
        self.assertIn("identifyConnectedVehicle", source)
        self.assertIn("obdVehicleBindingConfirmed", source)
        self.assertIn("reading.kilometres<known", source)
        self.assertIn("if(!confirm(", source)
        self.assertIn('vehicle.odometerSource=reading.source', source)

    def test_web_bundle_and_offline_cache_include_odometer_parser(self):
        html = (ROOT / "app/index.html").read_text(encoding="utf-8")
        sw = (ROOT / "app/sw.js").read_text(encoding="utf-8")
        builder = (ROOT / "scripts/prepare_web_assets.py").read_text(encoding="utf-8")
        self.assertIn('<script src="sj-odometer.js"></script>', html)
        self.assertIn('"./sj-odometer.js"', sw)
        self.assertIn('"sj-odometer.js"', builder)


if __name__ == "__main__":
    unittest.main()
