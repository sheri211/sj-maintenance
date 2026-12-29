import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class VehicleDatabaseRetryTests(unittest.TestCase):
    def test_android_exposes_retry_without_parallel_download_queue(self):
        java = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")
        self.assertIn("databaseAttemptInProgress", java)
        self.assertIn("databaseRetryQueued", java)
        self.assertIn("private void scheduleDatabaseAttempt()", java)
        self.assertIn("@JavascriptInterface public void retryVehicleDatabase()", java)
        self.assertIn('o.put("database_installing", databaseAttemptInProgress || databaseRetryQueued)', java)

    def test_catalog_page_has_explicit_retry_control(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('id="retryVehicleDb"', html)
        self.assertIn('SJBridge.retryVehicleDatabase()', js)
        self.assertIn('دیتابیس نسل/موتور دریافت نشده', js)
        self.assertIn('window.SJRefreshStatus=()=>dbHealth()', js)

    def test_engine_database_status_is_not_inferred_from_vehicle_taxonomy_count(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('const engineState=d.database_installed?', js)
        self.assertIn('const engineState=d.database_installed?tr("دیتابیس نسل/موتور آماده","Vehicle generation/engine database ready")', js)
        self.assertIn('tr("دیتابیس نسل/موتور دریافت نشده","Vehicle generation/engine database not installed")', js)


if __name__ == "__main__":
    unittest.main()
