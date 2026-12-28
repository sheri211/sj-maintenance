import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ObdFreezeFrameTests(unittest.TestCase):
    def test_mode_02_queries_standard_freeze_frame_pids(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        for command in ('"0202"', '"020C"', '"020D"', '"0205"', '"0204"'):
            self.assertIn(command, js)
        self.assertIn('id="readFreezeFrame"', html)
        self.assertIn('id="freezeFrameResult"', html)

    def test_mode_02_parser_uses_service_42_response_and_pid_02(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('pidModeValue(response,"42","02")', js)
        self.assertIn('function parseFreezeFrameDtc(response)', js)
        self.assertIn('function pidModeValue(response,mode,pid)', js)

    def test_freeze_frame_values_use_standard_formulas_and_handle_missing_pids(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('(v.a*256+v.b)/4', js)
        self.assertIn('(v.a-40)', js)
        self.assertIn('(v.a*100/255)', js)
        self.assertIn('پشتیبانی‌نشده یا پاسخ نامعتبر', js)
        self.assertIn('خطا/عدم پاسخ', js)

    def test_documentation_discloses_generic_mode_02_limitations(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("Mode 02 Freeze Frame", readme)
        self.assertIn("manufacturer-specific extended freeze-frame", readme)


if __name__ == "__main__":
    unittest.main()
