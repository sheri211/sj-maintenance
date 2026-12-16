#!/usr/bin/env python3
"""Fail-closed structural and provenance checks for the SJ source registry."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_REGISTRY = ROOT / "data" / "sources.json"
REQUIRED = ("id", "name", "url", "license", "license_url", "status",
            "scope", "limitations", "attribution", "update_policy")


def is_approved_status(status: object) -> bool:
    """Only explicit approved statuses count; strings containing not_approved do not."""
    return isinstance(status, str) and (status == "approved" or status.startswith("approved_"))


def validate(document: object) -> list[str]:
    errors: list[str] = []
    if not isinstance(document, dict):
        return ["registry root must be a JSON object"]
    if document.get("schema_version") != 1:
        errors.append("schema_version must equal 1")
    if not isinstance(document.get("project"), str) or not document["project"].strip():
        errors.append("project must be a non-empty string")
    if not isinstance(document.get("policy"), str) or not document["policy"].strip():
        errors.append("policy must be a non-empty string")
    sources = document.get("sources")
    if not isinstance(sources, list) or not sources:
        return errors + ["sources must be a non-empty array"]

    seen: set[str] = set()
    for index, source in enumerate(sources):
        where = f"sources[{index}]"
        if not isinstance(source, dict):
            errors.append(f"{where} must be an object")
            continue
        for key in REQUIRED:
            if key not in source or source[key] is None or source[key] == "":
                errors.append(f"{where}.{key} is required")
        source_id = source.get("id")
        if isinstance(source_id, str) and source_id:
            if source_id in seen:
                errors.append(f"duplicate source id: {source_id}")
            seen.add(source_id)
        for key in ("url", "license_url", "artifact"):
            value = source.get(key)
            if value is None:
                continue
            parsed = urlparse(value) if isinstance(value, str) else None
            if parsed is None or parsed.scheme != "https" or not parsed.netloc:
                errors.append(f"{where}.{key} must be an absolute HTTPS URL")
        if not isinstance(source.get("scope"), list) or not source["scope"]:
            errors.append(f"{where}.scope must be a non-empty array")
        if not isinstance(source.get("limitations"), list) or not source["limitations"]:
            errors.append(f"{where}.limitations must be a non-empty array")
        if not isinstance(source.get("status"), str) or not source["status"].strip():
            errors.append(f"{where}.status must be a non-empty string")
        elif is_approved_status(source["status"].lower()):
            for key in ("attribution", "update_policy", "license", "limitations"):
                if not isinstance(source.get(key), str if key != "limitations" else list):
                    errors.append(f"{where}: approved source requires valid {key}")
            if isinstance(source.get("limitations"), list) and not source["limitations"]:
                errors.append(f"{where}: approved source must disclose limitations")
    return errors


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_REGISTRY
    try:
        document = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: cannot read source registry {path}: {exc}", file=sys.stderr)
        return 2
    errors = validate(document)
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    approved_count = sum(
        is_approved_status(str(item.get("status", "")).lower())
        for item in document["sources"] if isinstance(item, dict)
    )
    print(f"Source registry valid: {len(document['sources'])} sources; {approved_count} approved-status entries.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
