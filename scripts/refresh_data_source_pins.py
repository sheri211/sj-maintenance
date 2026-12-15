#!/usr/bin/env python3
"""Refresh immutable upstream commit pins; CI validates before a PR is opened."""
from __future__ import annotations

import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "scripts" / "build_open_data_bundle.py"
REGISTRY = ROOT / "data" / "sources.json"


def latest_commit(repository: str) -> str:
    request = urllib.request.Request(
        f"https://api.github.com/repos/{repository}/commits/main",
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "SJ-Maintenance-DataRefresh/1.0",
            **({"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}"} if os.getenv("GITHUB_TOKEN") else {}),
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        payload = json.load(response)
    sha = payload.get("sha", "")
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise RuntimeError(f"Invalid latest commit for {repository}")
    return sha


def main() -> None:
    vehicles = latest_commit("vehiclesdb/vehiclesdb")
    obdex = latest_commit("foerbsnavi/OBDex")
    code = BUILDER.read_text(encoding="utf-8")
    code = re.sub(r'VEHICLES_COMMIT = "[0-9a-f]{40}"', f'VEHICLES_COMMIT = "{vehicles}"', code)
    code = re.sub(r'OBDEX_COMMIT = "[0-9a-f]{40}"', f'OBDEX_COMMIT = "{obdex}"', code)
    BUILDER.write_text(code, encoding="utf-8")
    manifest = json.loads(REGISTRY.read_text(encoding="utf-8"))
    by_id = {item["id"]: item for item in manifest["sources"]}
    by_id["vehiclesdb"]["commit"] = vehicles
    by_id["vehiclesdb"]["artifact"] = (
        "https://raw.githubusercontent.com/vehiclesdb/vehiclesdb/"
        + vehicles + "/dist/vehicles.min.json"
    )
    by_id["obdex"]["commit"] = obdex
    by_id["obdex"]["artifact"] = (
        "https://github.com/foerbsnavi/OBDex/tree/" + obdex + "/data"
    )
    REGISTRY.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"VehiclesDB pinned to {vehicles}")
    print(f"OBDex pinned to {obdex}")


if __name__ == "__main__":
    main()
