from html.parser import HTMLParser
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


class FormNames(HTMLParser):
    def __init__(self):
        super().__init__()
        self.names = set()

    def handle_starttag(self, tag, attrs):
        if tag in {"input", "select"}:
            name = dict(attrs).get("name")
            if name:
                self.names.add(name)


class VehicleTechnicalProfileTests(unittest.TestCase):
    def test_vehicle_form_exposes_explicit_exact_fitment_fields(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        form = html.split('<form id="vehicleForm"', 1)[1].split("</form>", 1)[0]
        profile = form.split('<details class="wide vehicle-exact-details"', 1)[1].split("</details>", 1)[0]
        parser = FormNames()
        parser.feed(profile)
        expected = {
            "market", "modelYear", "generation", "platformCode", "engineCode",
            "transmissionCode", "ecuModule", "trim", "drivetrain", "bodyStyle", "engineDisplacementCc", "cylinderCount", "fuelType", "induction", "powerKw", "torqueNm", "transmissionType", "gearCount", "emissionsStandard", "driveLayout", "vinWmi"
        }
        self.assertTrue(expected.issubset(parser.names), f"Missing fields: {sorted(expected - parser.names)}")
        self.assertNotIn("vin", parser.names, "The form must not collect a full VIN in this profile block.")

    def test_vehicle_save_persists_all_exact_fitment_fields(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('const modelYear=optional("modelYear")', app)
        self.assertIn("modelYear,", app)
        for field in (
            "generation", "platformCode", "engineCode", "transmissionCode",
            "ecuModule", "trim", "drivetrain", "bodyStyle", "engineDisplacementCc", "cylinderCount",
            "fuelType", "induction", "powerKw", "torqueNm", "transmissionType", "gearCount",
            "emissionsStandard", "driveLayout"
        ):
            self.assertIn(f'{field}:optional("{field}")', app)
        self.assertIn('market:optional("market").toUpperCase()', app)
        self.assertIn('const vinWmi=optional("vinWmi").toUpperCase()', app)
        self.assertIn('vinWmi});', app)
        self.assertIn(r"/^\d{4}$/", app)
        self.assertIn("Number(modelYear)<1886", app)
        self.assertIn("Number(modelYear)>2200", app)

    def test_ai_context_and_safe_allowlist_include_fitment_but_not_full_vin(self):
        ai = (ROOT / "app" / "sj-ai.js").read_text(encoding="utf-8")
        local_ai = (ROOT / "app" / "sj-local-ai.js").read_text(encoding="utf-8")
        for field in (
            "modelYear", "generation", "platformCode", "engineCode",
            "transmissionCode", "ecuModule", "vinWmi", "engineDisplacementCc", "cylinderCount",
            "fuelType", "induction", "powerKw", "torqueNm", "transmissionType", "gearCount",
            "emissionsStandard", "driveLayout"
        ):
            self.assertIn(field, ai)
            self.assertIn(field, local_ai)
        self.assertIn("vinWmi", local_ai)
        self.assertIn('if (/^[A-HJ-NPR-Z0-9]{3}$/.test(wmi)) out.vinWmi = wmi;', local_ai)
        self.assertIn("window.SJTechnicalRetrieval", ai)
        self.assertIn("technicalKnowledge(question,vehicleId)", ai)
        self.assertIn("technicalEvidence:technicalKnowledge(question,vehicleId)", ai)
        self.assertIn("technical_record", local_ai)
        safe_vehicle = local_ai.split("const keys =", 1)[1].split(";", 1)[0]
        self.assertNotIn('"vin"', safe_vehicle)
        self.assertNotIn('"plate"', safe_vehicle)


if __name__ == "__main__":
    unittest.main()
