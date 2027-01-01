"""Fail-closed validation for the provenance-first technical-record catalog."""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "technical-records" / "catalog.json"
SOURCES_PATH = ROOT / "data" / "sources.json"

RECORD_TYPES = {
    "engine_spec", "transmission_spec", "service_procedure", "fluid_capacity",
    "torque_spec", "dtc_definition", "pid_definition", "wiring_diagram",
    "connector_pinout", "fuse_assignment", "exploded_view", "parts_fitment",
}
EXACT_TYPES = RECORD_TYPES - {"dtc_definition", "pid_definition"}
EXACT_FITMENT = {"exact_oem", "manufacturer_bulletin", "verified_secondary"}
DISTRIBUTION = {"shippable", "local_only", "metadata_only", "quarantined"}
LICENSE_STATES = {
    "redistribution_approved", "licensed_private_access", "metadata_only",
    "permission_required", "user_owned_local_only", "unknown",
}
VERIFICATION_STATES = {"verified", "partially_verified", "unverified", "rejected", "quarantined", "superseded"}
DOCUMENT_TYPES = {"service_procedure", "wiring_diagram", "connector_pinout", "fuse_assignment", "exploded_view"}
SHA256 = re.compile(r"^[a-fA-F0-9]{64}$")

SCOPE_BY_RECORD_TYPE = {
    "engine_spec": "engine_transmission_specs",
    "transmission_spec": "engine_transmission_specs",
    "service_procedure": "service_procedures",
    "fluid_capacity": "service_fluids",
    "torque_spec": "torque_specs",
    "pid_definition": "PIDs",
    "wiring_diagram": "wiring_connectors_fuses",
    "connector_pinout": "wiring_connectors_fuses",
    "fuse_assignment": "wiring_connectors_fuses",
    "exploded_view": "exploded_parts_views",
    "parts_fitment": "parts_fitment",
}


def _text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _positive_number(value: Any) -> bool:
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    return value > 0 and value not in (float("inf"), float("-inf"))


def _date(value: Any) -> bool:
    if not _text(value) or "T" not in value:
        return False
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.tzinfo is not None
    except ValueError:
        return False


def _https_host(value: Any) -> str | None:
    if not _text(value):
        return None
    try:
        parsed = urlparse(value)
        if parsed.scheme != "https" or not parsed.hostname:
            return None
        return parsed.hostname.lower()
    except ValueError:
        return None


def _has_exact_configuration(applicability: dict[str, Any]) -> bool:
    return any(_text(applicability.get(k)) for k in (
        "generation", "platform_code", "engine_code", "transmission_code"
    ))


def _expected_scope(record_type: Any, data: dict[str, Any]) -> str | None:
    if record_type == "dtc_definition":
        if data.get("diagnostic_scope") == "generic_obd":
            return "generic_SAE_J2012_DTC"
        if data.get("diagnostic_scope") == "manufacturer_specific":
            return "manufacturer_dtc"
        return None
    return SCOPE_BY_RECORD_TYPE.get(record_type) if isinstance(record_type, str) else None


def _validate_record(record: Any, index: int, registry: dict[str, dict[str, Any]]) -> list[str]:
    errors: list[str] = []
    where = f"records[{index}]"
    if not isinstance(record, dict):
        return [f"{where}: record must be an object"]

    required_top = {
        "schema_version", "record_id", "record_type", "vehicle_applicability",
        "source", "verification", "distribution", "data",
    }
    missing = required_top - set(record)
    if missing:
        errors.append(f"{where}: missing top-level fields: {', '.join(sorted(missing))}")
        return errors
    if record.get("schema_version") != 2:
        errors.append(f"{where}: schema_version must be 2")
    record_id = record.get("record_id")
    if not _text(record_id) or not re.fullmatch(r"[A-Za-z0-9._:-]{8,160}", record_id):
        errors.append(f"{where}: record_id must be a stable 8-160 character identifier")

    record_type = record.get("record_type")
    valid_record_type = isinstance(record_type, str) and record_type in RECORD_TYPES
    if not valid_record_type:
        errors.append(f"{where}: unsupported record_type {record_type!r}")

    data = record.get("data")
    if not isinstance(data, dict):
        errors.append(f"{where}: data must be an object")
        data = {}

    app = record.get("vehicle_applicability")
    if not isinstance(app, dict):
        errors.append(f"{where}: vehicle_applicability must be an object")
        app = {}
    for key in ("make", "model", "market"):
        if not _text(app.get(key)):
            errors.append(f"{where}: vehicle_applicability.{key} is required")
    year = app.get("model_year_start")
    if not isinstance(year, int) or isinstance(year, bool) or year < 1886 or year > 2200:
        errors.append(f"{where}: model_year_start must be a valid model year")
    year_end = app.get("model_year_end")
    if year_end is not None and (
        not isinstance(year_end, int) or isinstance(year_end, bool)
        or not isinstance(year, int) or year_end < year or year_end > 2200
    ):
        errors.append(f"{where}: model_year_end must be null or within the model-year range")
    fitment = app.get("fitment_status")
    valid_fitment = isinstance(fitment, str) and fitment in {
        "exact_oem", "manufacturer_bulletin", "verified_secondary",
        "partial_match", "generic_reference", "unverified",
    }
    if not valid_fitment:
        errors.append(f"{where}: invalid fitment_status")
    if valid_record_type and record_type in EXACT_TYPES and not _has_exact_configuration(app):
        errors.append(f"{where}: {record_type} needs generation, platform_code, engine_code or transmission_code for exact applicability")

    source = record.get("source")
    if not isinstance(source, dict):
        errors.append(f"{where}: source must be an object")
        source = {}
    source_id = source.get("source_id")
    source_def = registry.get(source_id) if _text(source_id) else None
    is_user_import = source_id == "user_import"
    if source_def is None and not is_user_import:
        errors.append(f"{where}: source_id is not present in data/sources.json")
    source_host = _https_host(source.get("source_url"))
    if source_host is None:
        errors.append(f"{where}: source_url must be a valid HTTPS URL")
    elif source_def is not None:
        allowed_hosts = {
            host for host in (
                _https_host(source_def.get("url")),
                _https_host(source_def.get("artifact")),
            ) if host
        }
        if allowed_hosts and source_host not in allowed_hosts:
            errors.append(f"{where}: source_url host is not registered for this source")
    license_status = source.get("license_status")
    if not isinstance(license_status, str) or license_status not in LICENSE_STATES:
        errors.append(f"{where}: invalid source license_status")
    if not _date(source.get("retrieved_at")):
        errors.append(f"{where}: retrieved_at must be a timezone-aware ISO-8601 timestamp")

    digest = source.get("content_sha256")
    if valid_record_type and record_type in DOCUMENT_TYPES and (
        not isinstance(digest, str) or not SHA256.fullmatch(digest)
    ):
        errors.append(f"{where}: document-backed records require source.content_sha256")

    verification = record.get("verification")
    if not isinstance(verification, dict):
        errors.append(f"{where}: verification must be an object")
        verification = {}
    vstatus = verification.get("status")
    if not isinstance(vstatus, str) or vstatus not in VERIFICATION_STATES:
        errors.append(f"{where}: invalid verification.status")
    if not _date(verification.get("reviewed_at")):
        errors.append(f"{where}: reviewed_at must be a timezone-aware ISO-8601 timestamp")
    review_method = verification.get("review_method")
    if not _text(review_method):
        errors.append(f"{where}: review_method is required")

    distribution = record.get("distribution")
    valid_distribution = isinstance(distribution, str) and distribution in DISTRIBUTION
    if not valid_distribution:
        errors.append(f"{where}: invalid distribution state")

    if distribution == "shippable":
        registry_status = (source_def or {}).get("status")
        if license_status != "redistribution_approved":
            errors.append(f"{where}: shippable record requires explicit redistribution_approved rights")
        if registry_status != "approved_for_redistribution":
            errors.append(f"{where}: source registry must explicitly approve redistribution")
        required_source_evidence = (
            "publisher", "document_id", "document_revision", "publication_date",
            "license_name", "license_url", "attribution",
        )
        for key in required_source_evidence:
            if not _text(source.get(key)):
                errors.append(f"{where}: shippable record requires source.{key}")
        publication_date = source.get("publication_date")
        try:
            if not isinstance(publication_date, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", publication_date):
                raise ValueError("not a date")
            datetime.strptime(publication_date, "%Y-%m-%d")
        except ValueError:
            errors.append(f"{where}: source.publication_date must be a valid YYYY-MM-DD date")
        if not isinstance(digest, str) or not SHA256.fullmatch(digest):
            errors.append(f"{where}: shippable record requires source.content_sha256")
        if source_def is not None:
            if source.get("publisher") != source_def.get("name"):
                errors.append(f"{where}: source.publisher must match the registered source name")
            if source.get("license_name") != source_def.get("license"):
                errors.append(f"{where}: source.license_name must match the registered license")
            if source.get("license_url") != source_def.get("license_url"):
                errors.append(f"{where}: source.license_url must match the registered license URL")
            if source.get("attribution") != source_def.get("attribution"):
                errors.append(f"{where}: source.attribution must match the registered attribution")
            scope = source_def.get("scope")
            expected_scope = _expected_scope(record_type, data) if valid_record_type else None
            if expected_scope is None or not isinstance(scope, list) or expected_scope not in scope:
                errors.append(f"{where}: source registry does not authorize the required content scope")
        if vstatus != "verified":
            errors.append(f"{where}: shippable record must be independently verified")
        if not _text(verification.get("reviewer")):
            errors.append(f"{where}: shippable record requires a named reviewer")
        evidence_ids = verification.get("evidence_ids")
        if not isinstance(evidence_ids, list) or not evidence_ids or any(not _text(x) for x in evidence_ids):
            errors.append(f"{where}: shippable record requires non-empty evidence_ids")
        if not isinstance(review_method, str) or review_method in {"automated_structure_only", "user_import"}:
            errors.append(f"{where}: structure checks or user import alone cannot verify shippable technical data")
        if valid_record_type and record_type in EXACT_TYPES and (
            not valid_fitment or fitment not in EXACT_FITMENT
        ):
            errors.append(f"{where}: shippable technical data requires verified exact fitment")
        if record_type == "dtc_definition" and data.get("diagnostic_scope") == "manufacturer_specific":
            if not valid_fitment or fitment not in EXACT_FITMENT or not _has_exact_configuration(app):
                errors.append(f"{where}: manufacturer-specific DTC needs exact vehicle applicability")
    elif distribution == "local_only":
        if not isinstance(license_status, str) or license_status not in {"licensed_private_access", "user_owned_local_only"}:
            errors.append(f"{where}: local_only requires private-access or user-owned source rights")
        if is_user_import and license_status != "user_owned_local_only":
            errors.append(f"{where}: user_import must be classified user_owned_local_only")
    elif distribution == "metadata_only":
        if not isinstance(license_status, str) or license_status not in {"metadata_only", "permission_required", "unknown"}:
            errors.append(f"{where}: metadata_only requires metadata/permission/unknown rights")
    elif distribution == "quarantined":
        if vstatus != "quarantined":
            errors.append(f"{where}: quarantined distribution must have verification.status=quarantined")

    required_by_type: dict[str, tuple[str, ...]] = {
        "engine_spec": ("engine_code", "displacement_cc", "configuration"),
        "transmission_spec": ("transmission_code", "transmission_type", "forward_gear_count"),
        "service_procedure": ("operation", "steps", "required_tools", "safety_notes"),
        "fluid_capacity": ("fluid_family", "fluid_specification", "approval_code", "capacity_value", "capacity_unit", "capacity_type", "fill_condition", "filter_included"),
        "torque_spec": ("fastener_location", "thread_size", "torque_nm", "tightening_stages", "fastener_reuse_rule", "lubrication_condition"),
        "dtc_definition": ("code", "diagnostic_scope", "system", "module", "description", "enable_conditions", "possible_causes", "test_plan"),
        "pid_definition": ("mode", "pid", "name", "unit", "formula", "response_bytes"),
        "wiring_diagram": ("system", "component", "diagram_id", "diagram_revision", "asset_sha256"),
        "connector_pinout": ("system", "component", "connector_id", "pins"),
        "fuse_assignment": ("system", "fuse_id", "rating_a", "location", "protected_circuit", "diagram_revision"),
        "exploded_view": ("catalog_group", "illustration_id", "asset_sha256", "asset_license", "parts"),
        "parts_fitment": ("part_number", "manufacturer", "fitment_key", "supersessions", "fitment_constraints"),
    }
    if valid_record_type:
        for key in required_by_type[record_type]:
            if key not in data or data[key] is None or data[key] == "":
                errors.append(f"{where}: data.{key} is required for {record_type}")

    if record_type == "engine_spec":
        if not _positive_number(data.get("displacement_cc")):
            errors.append(f"{where}: displacement_cc must be > 0")
        for key in ("power_kw", "torque_nm"):
            if key in data and data[key] is not None and not _positive_number(data[key]):
                errors.append(f"{where}: {key} must be > 0 when present")
    elif record_type == "transmission_spec":
        if not _positive_number(data.get("forward_gear_count")):
            errors.append(f"{where}: forward_gear_count must be > 0")
    elif record_type == "service_procedure":
        steps = data.get("steps")
        if not isinstance(steps, list) or not steps or any(
            not isinstance(item, dict) or not _text(item.get("instruction")) for item in steps
        ):
            errors.append(f"{where}: service steps must be non-empty objects with instructions")
        for key in ("required_tools", "safety_notes"):
            if not isinstance(data.get(key), list) or not data.get(key):
                errors.append(f"{where}: {key} must be a non-empty list")
    elif record_type == "fluid_capacity":
        if not _positive_number(data.get("capacity_value")):
            errors.append(f"{where}: capacity_value must be > 0")
        if not isinstance(data.get("capacity_unit"), str) or data.get("capacity_unit") not in {"L", "mL", "kg", "g"}:
            errors.append(f"{where}: capacity_unit must be L, mL, kg or g")
        if not isinstance(data.get("capacity_type"), str) or data.get("capacity_type") not in {"dry_fill", "service_refill", "filter_change", "system_capacity"}:
            errors.append(f"{where}: capacity_type must distinguish dry fill/service refill/filter change/system capacity")
        if not isinstance(data.get("filter_included"), bool):
            errors.append(f"{where}: filter_included must be boolean")
        if data.get("fill_condition") == "temperature_controlled":
            limits = data.get("temperature_range_c")
            if not isinstance(limits, list) or len(limits) != 2 or not all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in limits) or limits[0] > limits[1]:
                errors.append(f"{where}: temperature-controlled fill requires a valid two-value temperature_range_c")
    elif record_type == "torque_spec":
        if not _positive_number(data.get("torque_nm")):
            errors.append(f"{where}: torque_nm must be > 0")
        stages = data.get("tightening_stages")
        if not isinstance(stages, list) or not stages or any(
            not isinstance(x, dict) or not _positive_number(x.get("stage"))
            or not (_positive_number(x.get("torque_nm")) or _positive_number(x.get("angle_degrees")))
            for x in stages
        ):
            errors.append(f"{where}: tightening_stages need a positive stage number and torque_nm or angle_degrees")
        if not _text(data.get("fastener_reuse_rule")) or not _text(data.get("lubrication_condition")):
            errors.append(f"{where}: fastener reuse and lubrication conditions must be explicit")
    elif record_type == "dtc_definition":
        diagnostic_scope = data.get("diagnostic_scope")
        if not isinstance(diagnostic_scope, str) or diagnostic_scope not in {"generic_obd", "manufacturer_specific"}:
            errors.append(f"{where}: diagnostic_scope must distinguish generic from manufacturer-specific")
        for key in ("enable_conditions", "possible_causes", "test_plan"):
            if not isinstance(data.get(key), list):
                errors.append(f"{where}: data.{key} must be a list")
        if diagnostic_scope == "manufacturer_specific" and (
            not valid_fitment or fitment not in EXACT_FITMENT
        ):
            errors.append(f"{where}: manufacturer-specific DTC cannot use generic/partial fitment")
        if diagnostic_scope == "generic_obd" and valid_fitment and fitment != "generic_reference":
            errors.append(f"{where}: generic OBD DTC must be labelled generic_reference")
    elif record_type == "pid_definition":
        if not isinstance(data.get("mode"), (str, int)) or isinstance(data.get("mode"), bool) or not isinstance(data.get("response_bytes"), int) or isinstance(data.get("response_bytes"), bool) or data.get("response_bytes", 0) <= 0:
            errors.append(f"{where}: PID mode/response_bytes are invalid")
    elif record_type == "wiring_diagram":
        if not SHA256.fullmatch(str(data.get("asset_sha256", ""))):
            errors.append(f"{where}: wiring diagram asset_sha256 must be SHA-256")
    elif record_type == "connector_pinout":
        pins = data.get("pins")
        if not isinstance(pins, list) or not pins:
            errors.append(f"{where}: pins must be a non-empty list")
        else:
            identifiers = [str(x.get("pin_number", "")) for x in pins if isinstance(x, dict)]
            if len(identifiers) != len(pins) or any(not value for value in identifiers) or len(set(identifiers)) != len(identifiers):
                errors.append(f"{where}: every connector pin needs a unique pin_number")
            if any(not _text(x.get("signal")) for x in pins if isinstance(x, dict)):
                errors.append(f"{where}: every connector pin needs a signal/function")
    elif record_type == "fuse_assignment":
        if not _positive_number(data.get("rating_a")):
            errors.append(f"{where}: fuse rating_a must be > 0")
    elif record_type == "exploded_view":
        if not SHA256.fullmatch(str(data.get("asset_sha256", ""))):
            errors.append(f"{where}: exploded-view asset_sha256 must be SHA-256")
        if data.get("asset_license") != "redistribution_approved" and distribution == "shippable":
            errors.append(f"{where}: shippable exploded view requires licensed asset")
        if not isinstance(data.get("parts"), list) or not data.get("parts"):
            errors.append(f"{where}: exploded view requires a non-empty parts list")
    elif record_type == "parts_fitment":
        fitment_key = data.get("fitment_key")
        if not isinstance(fitment_key, dict):
            errors.append(f"{where}: fitment_key must be a structured object, not a display string")
        else:
            for key in ("make", "model", "model_year", "market"):
                if not _text(fitment_key.get(key)) and not (
                    key == "model_year" and isinstance(fitment_key.get(key), int)
                    and not isinstance(fitment_key.get(key), bool)
                    and 1886 <= fitment_key.get(key) <= 2200
                ):
                    errors.append(f"{where}: fitment_key.{key} is required")
            if not any(_text(fitment_key.get(k)) for k in ("engine_code", "transmission_code", "platform_code", "generation")):
                errors.append(f"{where}: parts fitment requires an engine/transmission/platform/generation constraint")
        if not isinstance(data.get("supersessions"), list) or not isinstance(data.get("fitment_constraints"), list):
            errors.append(f"{where}: supersessions and fitment_constraints must be lists")

    return errors


def validate_catalog(catalog: Any, source_registry: Any) -> list[str]:
    if not isinstance(catalog, dict) or catalog.get("schema_version") != 2:
        return ["catalog schema_version must be 2"]
    records = catalog.get("records")
    if not isinstance(records, list):
        return ["catalog.records must be a list"]
    source_rows = source_registry.get("sources", []) if isinstance(source_registry, dict) else []
    if not isinstance(source_rows, list):
        return ["source registry sources must be a list"]
    registry = {
        row.get("id"): row for row in source_rows
        if isinstance(row, dict) and _text(row.get("id"))
    }
    errors: list[str] = []
    seen: set[str] = set()
    for i, record in enumerate(records):
        if isinstance(record, dict):
            record_id = record.get("record_id")
            if _text(record_id):
                if record_id in seen:
                    errors.append(f"records[{i}]: duplicate record_id {record_id}")
                seen.add(record_id)
        errors.extend(_validate_record(record, i, registry))
    return errors


def main() -> int:
    try:
        catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Technical catalog validation could not read inputs: {exc}", file=sys.stderr)
        return 2
    problems = validate_catalog(catalog, sources)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1
    print(f"Technical catalog contract valid: {len(catalog['records'])} records; no unverified/unlicensed values are approved.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
