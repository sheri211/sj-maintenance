import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class InspectionFeatureTests(unittest.TestCase):
    def test_inspection_is_wired_into_ui_and_storage(self):
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('data-tab="inspection"', html)
        self.assertIn('id="inspectionForm"', html)
        self.assertIn('id="inspectionList"', html)
        self.assertIn('inspections:[]', js)
        self.assertIn('data.inspections.push(', js)
        self.assertIn('data.inspections.filter(', js)
        self.assertIn('return {vehicles:value.vehicles,services:value.services,reminders:value.reminders,inspections:value.inspections||[],selectedVehicleId,...extra}', js)

    def test_global_vehicle_context_is_validated_and_preserved_in_backup(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('const selectedVehicleId=value.selectedVehicleId===undefined?"":value.selectedVehicleId;', js)
        self.assertIn('!value.vehicles.some(vehicle=>vehicle.id===selectedVehicleId)', js)
        self.assertIn('data.selectedVehicleId=data.vehicles.length===1?data.vehicles[0].id:""', js)
        self.assertIn('const localSnapshot=JSON.parse(JSON.stringify(data))', js)

    def test_inspection_restore_accepts_legacy_backups_and_rejects_bad_statuses(self):
        js = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('if(key==="inspections"&&value[key]===undefined)continue;', js)
        self.assertIn('Object.prototype.hasOwnProperty.call(inspectionStates,status)', js)
        self.assertIn('بازرسی شماره', js)


if __name__ == "__main__":
    unittest.main()
