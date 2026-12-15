#!/usr/bin/env python3
"""Validate the OEM coverage contract and prevent unverified data being advertised as complete."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COVERAGE = ROOT / "data" / "manufacturer-coverage.json"
SCHEMA = ROOT / "data" / "schemas" / "vehicle-technical-record.schema.json"
EXPECTED_MAKES = {"BMW", "Mercedes-Benz", "Audi", "Porsche"}
EXPECTED_DOMAINS = {
    "engine_transmission_specs", "manufacturer_dtc", "service_fluids",
    "torque_specs", "wiring_connectors_fuses", "exploded_parts_views",
}
ALLOWED_STATUS = {"not_yet_ingested", "generic_only", "taxonomy_only", "partial", "verified"}


def validate() -> list[str]:
    errors: list[str] = []
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    coverage = json.loads(COVERAGE.read_text(encoding="utf-8"))
    if schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
        errors.append("technical record schema must declare JSON Schema 2020-12")
    required = set(schema.get("required", []))
    if not {"record_id", "record_type", "vehicle_applicability", "source", "verification", "data"} <= required:
        errors.append("technical record schema is missing provenance/applicability requirements")
    if coverage.get("schema_version") != 1:
        errors.append("unsupported manufacturer coverage schema_version")
    domains = coverage.get("domains", {})
    if set(domains) != EXPECTED_DOMAINS:
        errors.append("coverage domains do not match the six required OEM data domains")
    for name, domain in domains.items():
        if domain.get("status") not in ALLOWED_STATUS:
            errors.append(f"invalid status for domain {name}")
        if not domain.get("required_fields"):
            errors.append(f"domain {name} has no required field contract")
        if not domain.get("verification"):
            errors.append(f"domain {name} has no verification requirement")
    makes = coverage.get("manufacturers", {})
    if set(makes) != EXPECTED_MAKES:
        errors.append("manufacturer coverage must include exactly BMW, Mercedes-Benz, Audi and Porsche")
    for make, item in makes.items():
        if item.get("status") not in {"taxonomy_only", "partial", "verified"}:
            errors.append(f"invalid manufacturer status: {make}")
    gate = coverage.get("release_gate", {})
    for key in ("block_unverified_oem_values", "block_unlicensed_assets", "require_exact_fitment", "require_source_hash_for_documents"):
        if gate.get(key) is not True:
            errors.append(f"release gate {key} must remain enabled")
    return errors


if __name__ == "__main__":
    problems = validate()
    if problems:
        raise SystemExit("\\n".join(problems))
    print("OEM data contract valid: 4 manufacturers, 6 technical domains; no OEM completeness claim is enabled.")
