import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
APP_JS = ROOT / "app" / "app.js"
APP_HTML = ROOT / "app" / "index.html"
APP_CSS = ROOT / "app" / "styles.css"


class ObdLiveDataMonitorTests(unittest.TestCase):
    def test_ui_exposes_start_stop_status_and_chart(self):
        html = APP_HTML.read_text(encoding="utf-8")
        self.assertIn('id="startLiveData"', html)
        self.assertIn('id="stopLiveData"', html)
        self.assertIn('id="liveDataStatus"', html)
        self.assertIn('id="liveDataChart"', html)

    def test_live_monitor_uses_eight_implemented_generic_pids(self):
        js = APP_JS.read_text(encoding="utf-8")
        for command in ('cmd:"010C"', 'cmd:"010D"', 'cmd:"0105"', 'cmd:"0104"', 'cmd:"010B"', 'cmd:"010F"', 'cmd:"0111"', 'cmd:"0142"'):
            with self.subTest(command=command):
                self.assertIn(command, js)
        self.assertIn('const livePidSpecs=', js)
        self.assertIn('function parseLivePidValue(', js)
        self.assertIn('liveDataHistory.push(sample)', js)
        self.assertIn('if(liveDataHistory.length>60)liveDataHistory.shift()', js)

    def test_ui_does_not_claim_abs_srs_or_transmission_support(self):
        html = APP_HTML.read_text(encoding="utf-8")
        self.assertIn("Transmission / TCM", html)
        self.assertIn("ABS / ESP", html)
        self.assertIn("SRS / Airbag", html)
        self.assertIn("Not supported", html)
        self.assertIn("پشتیبانی کامل ABS، SRS یا TCM را از ELM327 عمومی نمی‌توان فرض کرد", html)

    def test_obd_requests_are_serialized_and_monitor_stops_on_navigation(self):
        js = APP_JS.read_text(encoding="utf-8")
        self.assertIn('let obdRequestQueue=Promise.resolve()', js)
        self.assertIn('const task=obdRequestQueue.then(execute,execute)', js)
        self.assertIn('if(id!=="obd")stopLiveDataMonitor(', js)
        self.assertIn('stopLiveDataMonitor("اتصال قطع شد.")', js)
        self.assertIn('$("stopLiveData").onclick=()=>stopLiveDataMonitor(', js)

    def test_live_samples_are_saved_to_a_timestamped_vehicle_diagnostic_session(self):
        html = APP_HTML.read_text(encoding="utf-8")
        js = APP_JS.read_text(encoding="utf-8")
        self.assertIn("فقط در حافظه صفحه", html)
        start = js.index("async function readObdSnapshot()")
        end = js.index('$("readObd").onclick', start)
        snapshot = js[start:end]
        self.assertIn('activeDiagnosticSession.lines.push({eventType:"sample"', snapshot)
        self.assertIn('capturedAt:new Date(sample.time).toISOString()', snapshot)
        self.assertNotIn("fetch(", snapshot)
        self.assertIn("MAX_DIAGNOSTIC_SAMPLES=2400", js)
        self.assertIn('renderDiagnosticHistory()', js)


if __name__ == "__main__":
    unittest.main()
