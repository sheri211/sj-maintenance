import copy
import unittest

from scripts.validate_technical_catalog import validate_catalog


def source_registry():
    return {"sources": [{
        "id": "test_oem_source",
        "url": "https://oem.example.test",
        "status": "approved_for_redistribution",
        "scope": ["torque_specs", "fluid_capacities", "manufacturer_dtc"],
    }]}


def valid_torque_record():
    return {
        "schema_version": 2,
        "record_id": "test:torque:001",
        "record_type": "torque_spec",
        "vehicle_applicability": {
            "make": "Example Motors",
            "model": "Model A",
            "generation": "Gen 2",
            "model_year_start": 2022,
            "model_year_end": 2025,
            "market": "DE",
            "engine_code": "ENG-A",
            "fitment_status": "exact_oem",
        },
        "source": {
            "source_id": "test_oem_source",
            "source_url": "https://oem.example.test/document/1",
            "license_status": "redistribution_approved",
            "retrieved_at": "2026-12-28T10:00:00Z",
            "content_sha256": "a" * 64,
        },
        "verification": {
            "status": "verified",
            "reviewed_at": "2026-12-28T10:30:00Z",
            "review_method": "oem_document",
        },
        "distribution": "shippable",
        "data": {
            "fastener_location": "TEST FIXTURE ONLY",
            "thread_size": "M-test",
            "torque_nm": 10,
            "tightening_stages": [{"stage": 1, "torque_nm": 10}],
            "angle_degrees": None,
            "fastener_reuse_rule": "test fixture",
            "lubrication_condition": "test fixture",
        },
    }


class TechnicalCatalogTests(unittest.TestCase):
    def test_empty_catalog_is_valid_and_does_not_invent_vehicle_facts(self):
        self.assertEqual(validate_catalog({"schema_version": 2, "records": []}, source_registry()), [])

    def test_fully_provenanced_exact_torque_record_passes_contract(self):
        self.assertEqual(validate_catalog({"schema_version": 2, "records": [valid_torque_record()]}, source_registry()), [])

    def test_duplicate_record_ids_are_rejected(self):
        record = valid_torque_record()
        duplicate = copy.deepcopy(record)
        errors = validate_catalog({"schema_version": 2, "records": [record, duplicate]}, source_registry())
        self.assertTrue(any("duplicate record_id" in error for error in errors))

    def test_shippable_data_requires_explicit_redistribution_rights(self):
        record = valid_torque_record()
        record["source"]["license_status"] = "licensed_private_access"
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("redistribution_approved" in error for error in errors))

    def test_exact_technical_fitment_requires_configuration_identifier(self):
        record = valid_torque_record()
        for key in ("generation", "platform_code", "engine_code", "transmission_code"):
            record["vehicle_applicability"].pop(key, None)
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("needs generation, platform_code" in error for error in errors))

    def test_fluid_record_distinguishes_capacity_type_and_approval(self):
        record = valid_torque_record()
        record["record_type"] = "fluid_capacity"
        record["data"] = {
            "fluid_family": "test", "fluid_specification": "test", "approval_code": "",
            "capacity_value": 5, "capacity_unit": "L", "capacity_type": "unknown",
            "fill_condition": "test", "filter_included": False,
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("approval_code is required" in error for error in errors))
        self.assertTrue(any("capacity_type must distinguish" in error for error in errors))

    def test_torque_record_requires_stages_reuse_and_lubrication_context(self):
        record = valid_torque_record()
        record["data"]["tightening_stages"] = []
        record["data"]["fastener_reuse_rule"] = ""
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("tightening_stages" in error for error in errors))
        self.assertTrue(any("reuse and lubrication" in error for error in errors))

    def test_manufacturer_dtc_cannot_be_marked_generic_or_partial_fitment(self):
        record = valid_torque_record()
        record["record_type"] = "dtc_definition"
        record["vehicle_applicability"]["fitment_status"] = "generic_reference"
        record["data"] = {
            "code": "TEST-CODE", "diagnostic_scope": "manufacturer_specific",
            "system": "test", "module": "test", "description": "test fixture",
            "enable_conditions": [], "possible_causes": [], "test_plan": [],
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("manufacturer-specific DTC cannot use" in error for error in errors))

    def test_malformed_record_types_return_validation_errors_not_exceptions(self):
        record = valid_torque_record()
        record["data"] = []
        record["record_type"] = []
        record["distribution"] = []
        record["vehicle_applicability"]["fitment_status"] = []
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("unsupported record_type" in error for error in errors))
        self.assertTrue(any("invalid distribution state" in error for error in errors))
        self.assertTrue(any("data must be an object" in error for error in errors))
        record["record_type"] = []
        record["vehicle_applicability"]["fitment_status"] = []
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("invalid fitment_status" in error for error in errors))

    def test_malformed_manufacturer_fitment_returns_error_not_exception(self):
        record = valid_torque_record()
        record["record_type"] = "dtc_definition"
        record["vehicle_applicability"]["fitment_status"] = []
        record["data"] = {
            "code": "TEST-CODE", "diagnostic_scope": "manufacturer_specific",
            "system": "test", "module": "test", "description": "test fixture",
            "enable_conditions": [], "possible_causes": [], "test_plan": [],
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("invalid fitment_status" in error for error in errors))
        self.assertTrue(any("exact vehicle applicability" in error for error in errors))

    def test_date_fields_require_timezone_aware_iso_timestamps(self):
        record = valid_torque_record()
        record["source"]["retrieved_at"] = "2026-12-28"
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("retrieved_at must be an ISO-8601 timestamp" in error for error in errors))

    def test_document_asset_requires_hash_even_for_non_public_distribution(self):
        record = valid_torque_record()
        record["record_type"] = "wiring_diagram"
        record["source"].pop("content_sha256")
        record["distribution"] = "metadata_only"
        record["source"]["license_status"] = "metadata_only"
        record["verification"]["status"] = "unverified"
        record["data"] = {
            "system": "test", "component": "test", "diagram_id": "test",
            "diagram_revision": "A", "asset_sha256": "b" * 64,
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("require source.content_sha256" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
