import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
JAVA = ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java"
JS = ROOT / "app" / "app.js"
HTML = ROOT / "app" / "index.html"
README = ROOT / "README.md"


class NhtsaComplaintsTests(unittest.TestCase):
    def test_official_model_year_make_model_endpoint_is_used(self):
        source = JAVA.read_text(encoding="utf-8")
        self.assertIn("https://api.nhtsa.gov/complaints/complaintsByVehicle?make=", source)
        self.assertIn("&modelYear=", source)
        self.assertIn("lookupNhtsaComplaints(make, model, year)", source)

    def test_response_is_bounded_and_does_not_copy_reported_vin(self):
        source = JAVA.read_text(encoding="utf-8")
        self.assertIn("Math.min(sourceRows.length(), 50)", source)
        self.assertIn('"odiNumber", "manufacturer", "crash", "fire"', source)
        self.assertIn('"numberOfInjuries"', source)
        self.assertIn('"numberOfDeaths"', source)
        helper = source.split("private JSONObject lookupNhtsaComplaints", 1)[1].split("private JSONObject decodeVinAndRecalls", 1)[0]
        self.assertNotIn('"vin"', helper)

    def test_ui_labels_complaints_as_reports_not_confirmed_faults(self):
        source = JS.read_text(encoding="utf-8")
        self.assertIn("renderNhtsaComplaints", source)
        self.assertIn("rows.slice(0,8)", source)
        self.assertIn("نمایش حداکثر ۸ نمونه", source)
        self.assertIn("خرابی تأییدشده", source)
        self.assertIn("r.complaintLookupError", source)

    def test_vin_page_explains_us_market_scope(self):
        html = HTML.read_text(encoding="utf-8")
        self.assertIn("شکایت‌های ثبت‌شده", html)
        self.assertIn("بازار ایالات متحده", html)

    def test_documentation_discloses_non_vin_specific_complaint_scope(self):
        readme = README.read_text(encoding="utf-8")
        self.assertIn("NHTSA ODI consumer complaints", readme)
        self.assertIn("not confirmed defects", readme)


    def test_vpic_decoder_uses_the_official_extended_api(self):
        source = JAVA.read_text(encoding="utf-8")
        self.assertIn("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/", source)
        self.assertIn('clean.matches("[A-HJ-NPR-Z0-9]{17}")', source)
        self.assertIn('out.put("source", "NHTSA vPIC")', source)

    def test_recalls_are_queried_by_make_model_and_model_year_not_claimed_as_vin_specific(self):
        source = JAVA.read_text(encoding="utf-8")
        helper = source.split("private JSONObject decodeVinAndRecalls", 1)[1].split(
            "private boolean hasBluetoothConnectPermission", 1
        )[0]
        self.assertIn("https://api.nhtsa.gov/recalls/recallsByVehicle?make=", helper)
        self.assertIn("&model=", helper)
        self.assertIn("&modelYear=", helper)
        self.assertIn("NHTSA", helper)

    def test_public_nhtsa_http_client_has_connection_and_read_timeouts(self):
        source = JAVA.read_text(encoding="utf-8")
        helper = source.split("private String httpGet", 1)[1].split("private void callback", 1)[0]
        self.assertIn("setConnectTimeout(12000)", helper)
        self.assertIn("setReadTimeout(20000)", helper)

    def test_nhtsa_http_client_enforces_https_host_allowlist_and_response_size_cap(self):
        source = JAVA.read_text(encoding="utf-8")
        helper = source.split("private String httpGet", 1)[1].split("private void callback", 1)[0]
        self.assertIn('"https".equalsIgnoreCase(endpoint.getProtocol())', helper)
        self.assertIn('"vpic.nhtsa.dot.gov".equalsIgnoreCase(host)', helper)
        self.assertIn('"api.nhtsa.gov".equalsIgnoreCase(host)', helper)
        self.assertIn("setInstanceFollowRedirects(false)", helper)
        self.assertIn("setUseCaches(false)", helper)
        self.assertIn("4 * 1024 * 1024", helper)
        self.assertIn("getContentLength()", helper)
        self.assertIn("out.size() + n > maxResponseBytes", helper)
        self.assertIn("finally {", helper)
        self.assertIn("for (int attempt = 0; attempt < 2; attempt++)", helper)
        self.assertIn("code == 504", helper)
        self.assertIn("code == 503", helper)
        self.assertIn("catch (java.io.IOException networkError)", helper)
        self.assertIn("Thread.sleep(1000L)", helper)


if __name__ == "__main__":
    unittest.main()
