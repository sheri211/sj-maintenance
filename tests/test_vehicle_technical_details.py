import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class VehicleTechnicalDetailsTests(unittest.TestCase):
    def test_android_bridge_queries_model_generation_and_engine_fields(self):
        java = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")
        self.assertIn('@JavascriptInterface public String vehicleDetails(String make, String model)', java)
        self.assertIn('@JavascriptInterface public String vehicleEngineSpecs(String engineIdText)', java)
        for column in ("generation_year_start", "displacement_cc", "power_hp", "torque_nm",
                       "transmission", "drivetrain", "zero_to_hundred_s", "top_speed_kmh",
                       "fuel_economy_combined_l100", "wheelbase_mm", "curb_weight_kg"):
            self.assertIn(column, java)
        self.assertIn('FROM engine_specs WHERE engine_id=?', java)
        self.assertIn('row.put("source", "vehicle-makes-models · ODbL-1.0")', java)

    def test_catalog_renders_detail_actions_only_for_odbl_sqlite_rows(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        self.assertIn('x.source==="vehicle-makes-models · ODbL-1.0"', js)
        self.assertIn('data-vehicle-detail', js)
        self.assertIn('SJBridge.vehicleDetails(make,model)', js)
        self.assertIn('SJBridge.vehicleEngineSpecs(String(engineId))', js)
        self.assertIn('id="vehicleDetails"', html)
        self.assertIn('id="vehicleDetailItems"', html)

    def test_generic_taxonomy_is_not_presented_as_engine_level_fitment(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        self.assertIn('x.source==="vehicle-makes-models · ODbL-1.0"', js)
        java = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")
        self.assertIn('row.put("source","VehiclesDB")', java)
        self.assertIn("این اطلاعات دیتابیس عمومی است", html)


if __name__ == "__main__":
    unittest.main()
