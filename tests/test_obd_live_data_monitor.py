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

    def test_live_monitor_uses_only_the_four_implemented_generic_pids(self):
        js = APP_JS.read_text(encoding="utf-8")
        for command in ('cmd:"010C"', 'cmd:"010D"', 'cmd:"0105"', 'cmd:"0104"'):
            with self.subTest(command=command):
                self.assertIn(command, js)
        self.assertIn('const livePidSpecs=', js)
        self.assertIn('function parseLivePidValue(', js)
        self.assertIn('liveDataHistory.push(sample)', js)
        self.assertIn('if(liveDataHistory.length>60)liveDataHistory.shift()', js)

    def test_obd_requests_are_serialized_and_monitor_stops_on_navigation(self):
        js = APP_JS.read_text(encoding="utf-8")
        self.assertIn('let obdRequestQueue=Promise.resolve()', js)
        self.assertIn('const task=obdRequestQueue.then(execute,execute)', js)
        self.assertIn('if(id!=="obd")stopLiveDataMonitor(', js)
        self.assertIn('stopLiveDataMonitor("اتصال قطع شد.")', js)
        self.assertIn('$("stopLiveData").onclick=()=>stopLiveDataMonitor(', js)

    def test_live_data_is_not_claimed_as_cloud_or_persisted_history(self):
        html = APP_HTML.read_text(encoding="utf-8")
        js = APP_JS.read_text(encoding="utf-8")
        self.assertIn("فقط در حافظه صفحه", html)
        start = js.index("async function readObdSnapshot()")
        end = js.index('\\n$("readObd").onclick', start)
        snapshot = js[start:end]
        self.assertNotIn("localStorage", snapshot)
        self.assertNotIn("fetch(", snapshot)


if __name__ == "__main__":
    unittest.main()
