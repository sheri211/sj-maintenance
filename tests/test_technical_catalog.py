import copy
import unittest

from scripts.validate_technical_catalog import validate_catalog


def source_registry():
    return {"sources": [{
        "id": "test_oem_source",
        "name": "Test OEM Source",
        "url": "https://oem.example.test",
        "status": "approved_for_redistribution",
        "license": "OEM Redistribution Agreement (test fixture)",
        "license_url": "https://oem.example.test/license",
        "attribution": "Test fixture — not a real manufacturer document",
        "scope": ["torque_specs", "service_fluids", "manufacturer_dtc"],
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
            "publisher": "Test OEM Source",
            "document_id": "TEST-DOC-001",
            "document_revision": "Revision A",
            "publication_date": "2026-01-01",
            "license_status": "redistribution_approved",
            "license_name": "OEM Redistribution Agreement (test fixture)",
            "license_url": "https://oem.example.test/license",
            "attribution": "Test fixture — not a real manufacturer document",
            "retrieved_at": "2026-12-28T10:00:00Z",
            "content_sha256": "a" * 64,
        },
        "verification": {
            "status": "verified",
            "reviewed_at": "2026-12-28T10:30:00Z",
            "review_method": "oem_document",
            "reviewer": "Test Reviewer",
            "evidence_ids": ["TEST-EVIDENCE-001"],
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

    def test_shippable_data_requires_the_record_type_scope(self):
        registry = source_registry()
        registry["sources"][0]["scope"] = ["service_fluids"]
        errors = validate_catalog({"schema_version": 2, "records": [valid_torque_record()]}, registry)
        self.assertTrue(any("required content scope" in error for error in errors))

    def test_shippable_data_must_use_the_registered_source_host(self):
        record = valid_torque_record()
        record["source"]["source_url"] = "https://unrelated.example.test/fake-oem-document"
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("host is not registered" in error for error in errors))

    def test_registry_cannot_use_an_unbounded_redistribution_status(self):
        registry = source_registry()
        registry["sources"][0]["status"] = "approved_for_redistribution_everything"
        errors = validate_catalog({"schema_version": 2, "records": [valid_torque_record()]}, registry)
        self.assertTrue(any("explicitly approve redistribution" in error for error in errors))

    def test_shippable_data_requires_license_and_review_evidence(self):
        record = valid_torque_record()
        record["source"].pop("attribution")
        record["verification"]["evidence_ids"] = []
        record["verification"].pop("reviewer")
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("source.attribution" in error for error in errors))
        self.assertTrue(any("evidence_ids" in error for error in errors))
        self.assertTrue(any("named reviewer" in error for error in errors))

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
        self.assertTrue(any("manufacturer-specific DTC" in error for error in errors))

    def test_malformed_diagnostic_scope_returns_error_not_exception(self):
        record = valid_torque_record()
        record["record_type"] = "dtc_definition"
        record["data"] = {
            "code": "TEST", "diagnostic_scope": [],
            "system": "test", "module": "test", "description": "test fixture",
            "enable_conditions": [], "possible_causes": [], "test_plan": [],
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("diagnostic_scope must distinguish" in error for error in errors))

    def test_generic_obd_dtc_must_not_claim_vehicle_specific_fitment(self):
        record = valid_torque_record()
        record["record_type"] = "dtc_definition"
        record["vehicle_applicability"]["fitment_status"] = "exact_oem"
        record["data"] = {
            "code": "P0123", "diagnostic_scope": "generic_obd",
            "system": "powertrain", "module": "ECM", "description": "test fixture",
            "enable_conditions": [], "possible_causes": [], "test_plan": [],
        }
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("required content scope" in error for error in errors))
        self.assertTrue(any("generic_reference" in error for error in errors))

    def test_date_fields_require_timezone_aware_iso_timestamps(self):
        record = valid_torque_record()
        record["source"]["retrieved_at"] = "2026-12-28"
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("retrieved_at must be a timezone-aware" in error for error in errors))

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
        self.assertTrue(any("invalid fitment_status" in error for error in errors))

    def test_malformed_local_license_status_returns_error_not_exception(self):
        record = valid_torque_record()
        record["distribution"] = "local_only"
        record["source"]["license_status"] = []
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("invalid source license_status" in error for error in errors))
        self.assertTrue(any("local_only requires" in error for error in errors))

    def test_malformed_url_returns_error_not_exception(self):
        record = valid_torque_record()
        record["source"]["source_url"] = "https://[invalid"
        errors = validate_catalog({"schema_version": 2, "records": [record]}, source_registry())
        self.assertTrue(any("valid HTTPS URL" in error for error in errors))

    def test_malformed_registry_is_reported_as_data_error(self):
        errors = validate_catalog({"schema_version": 2, "records": []}, {"sources": None})
        self.assertTrue(any("source registry sources must be a list" in error for error in errors))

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
