#!/usr/bin/env python3
"""Fail-closed gate for manufacturer-specific DTC source candidates.

Candidate repositories are research leads, not app data. This gate keeps any
candidate with unresolved upstream provenance or redistribution rights out of
the distributable OBD bundle.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POLICY_PATH = ROOT / "data" / "dtc-candidate-policy.json"
SOURCES_PATH = ROOT / "data" / "sources.json"
COVERAGE_PATH = ROOT / "data" / "manufacturer-coverage.json"
BUNDLE_BUILDER = ROOT / "scripts" / "build_open_data_bundle.py"


def validate(policy: dict, sources: dict, coverage: dict, builder_text: str) -> list[str]:
    errors: list[str] = []
    if policy.get("schema_version") != 1:
        errors.append("unsupported DTC candidate policy schema_version")
    if not isinstance(policy.get("policy"), str) or not policy["policy"].strip():
        errors.append("DTC candidate policy statement is required")
    candidates = policy.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        return errors + ["at least one DTC candidate review record is required"]

    registry = {item.get("id"): item for item in sources.get("sources", []) if isinstance(item, dict)}
    seen: set[str] = set()
    for index, item in enumerate(candidates):
        where = f"candidates[{index}]"
        if not isinstance(item, dict):
            errors.append(f"{where} must be an object")
            continue
        source_id = item.get("source_id")
        if not isinstance(source_id, str) or not source_id:
            errors.append(f"{where}.source_id is required")
            continue
        if source_id in seen:
            errors.append(f"duplicate DTC candidate source_id: {source_id}")
        seen.add(source_id)
        if not re.fullmatch(r"[0-9a-f]{40}", str(item.get("pinned_commit", ""))):
            errors.append(f"{where}.pinned_commit must be a full lowercase 40-character commit")
        if item.get("status") != "quarantined":
            errors.append(f"{where} must remain quarantined until every clearance gate passes")
        if item.get("distribution_enabled") is not False:
            errors.append(f"{where} must not be enabled for distribution")
        if not item.get("reason") or not item.get("required_to_clear"):
            errors.append(f"{where} must document risk reasons and clearance requirements")
        evidence = item.get("evidence_urls")
        if not isinstance(evidence, list) or not evidence or any(
            not isinstance(url, str) or not url.startswith("https://") for url in evidence
        ):
            errors.append(f"{where}.evidence_urls must contain HTTPS evidence links")

        registered = registry.get(source_id)
        if registered is None:
            errors.append(f"{where} source_id is missing from data/sources.json")
        else:
            status = str(registered.get("status", "")).lower()
            if "candidate" not in status and "quarantined" not in status:
                errors.append(f"{where} registry status must remain candidate/quarantined")
            if status.startswith("approved") or "redistribution_approved" in status:
                errors.append(f"{where} quarantined source must not have approved registry status")

    dtc_status = coverage.get("domains", {}).get("manufacturer_dtc", {}).get("status")
    if dtc_status != "generic_only":
        errors.append("manufacturer_dtc coverage must remain generic_only until verified OEM records are ingested")

    candidate_urls = [
        str(item.get("repository", "")).rstrip("/")
        for item in candidates if isinstance(item, dict)
    ]
    for url in candidate_urls:
        if url and url in builder_text:
            errors.append("quarantined DTC candidate is referenced by the distributable data bundle builder")
    return errors


def main() -> int:
    try:
        policy = json.loads(POLICY_PATH.read_text(encoding="utf-8"))
        sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
        coverage = json.loads(COVERAGE_PATH.read_text(encoding="utf-8"))
        builder_text = BUNDLE_BUILDER.read_text(encoding="utf-8")
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"ERROR: cannot load DTC candidate policy inputs: {exc}") from exc
    errors = validate(policy, sources, coverage, builder_text)
    if errors:
        raise SystemExit("\n".join(f"ERROR: {error}" for error in errors))
    print(f"DTC source policy valid: {len(policy['candidates'])} quarantined candidate(s); no unapproved OEM DTC source is bundled.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
