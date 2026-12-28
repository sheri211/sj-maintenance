#!/usr/bin/env python3
"""Download pinned, redistributable public vehicle and generic OBD data.

The source databases remain separate. This avoids silently mixing CC-BY and
CC0 records with the existing ODbL vehicle database.
"""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "app" / "src" / "main" / "assets" / "data"
VEHICLES_COMMIT = "3014ec614bb8b3dc4f2937558c9cbff5044bdd5a"
OBDEX_COMMIT = "9ba1ffa095f3140d9e21b985b322ddea3134bb60"
VEHICLES_URL = (
    "https://raw.githubusercontent.com/vehiclesdb/vehiclesdb/"
    + VEHICLES_COMMIT + "/dist/vehicles.min.json"
)
OBDEX_BASE = (
    "https://raw.githubusercontent.com/foerbsnavi/OBDex/"
    + OBDEX_COMMIT + "/data/"
)
FAMILIES = ("P0xxx", "P2xxx", "P3xxx", "B0xxx", "C0xxx", "U0xxx", "U3xxx")
PID_FILES = ("pids/mode01.yaml", "pids/mode09.yaml")


def download(url: str, target: Path, limit: int = 80 * 1024 * 1024) -> str:
    """Download an immutable source with bounded retries for transient upstream errors.

    HTTP 4xx (except 408/429) is treated as a permanent source/configuration failure.
    HTTP 429/5xx and network timeouts are retried with exponential backoff; the
    destination is replaced only after a complete, non-empty download.
    """
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=target.name + ".", dir=target.parent)
    os.close(fd)
    temp = Path(temp_name)
    request = urllib.request.Request(url, headers={"User-Agent": "SJ-Maintenance-DataBuilder/1.0"})
    last_error: Exception | None = None
    try:
        for attempt in range(5):
            digest = hashlib.sha256()
            total = 0
            try:
                with urllib.request.urlopen(request, timeout=90) as response, temp.open("wb") as out:
                    if response.status != 200:
                        raise RuntimeError(f"HTTP {response.status}: {url}")
                    while True:
                        block = response.read(1024 * 1024)
                        if not block:
                            break
                        total += len(block)
                        if total > limit:
                            raise RuntimeError(f"Download exceeded size limit: {url}")
                        digest.update(block)
                        out.write(block)
                    out.flush()
                    os.fsync(out.fileno())
                if total == 0:
                    raise RuntimeError(f"Empty download: {url}")
                temp.replace(target)
                return digest.hexdigest()
            except urllib.error.HTTPError as exc:
                last_error = exc
                transient = exc.code in (408, 429) or 500 <= exc.code <= 599
                if not transient or attempt == 4:
                    raise
                retry_after = exc.headers.get("Retry-After") if exc.headers else None
                try:
                    delay = min(30.0, max(1.0, float(retry_after))) if retry_after else float(2 ** attempt)
                except (TypeError, ValueError):
                    delay = float(2 ** attempt)
            except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as exc:
                last_error = exc
                if attempt == 4:
                    raise
                delay = float(2 ** attempt)
            time.sleep(delay)
        raise RuntimeError(f"Download failed after retries: {url}") from last_error
    finally:
        if temp.exists():
            temp.unlink()


def json_text(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def build_dtc_db() -> tuple[Path, int, int]:
    db_path = ASSET_DIR / "obdex.sqlite"
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()
    conn = sqlite3.connect(db_path)
    dtc_count = 0
    pid_count = 0
    try:
        conn.executescript("""
        PRAGMA journal_mode=DELETE;
        PRAGMA synchronous=FULL;
        CREATE TABLE dtc (
          code TEXT PRIMARY KEY, category TEXT,
          title_en TEXT, title_de TEXT, description_en TEXT, description_de TEXT,
          components_json TEXT NOT NULL, causes_json TEXT NOT NULL,
          symptoms_json TEXT NOT NULL, repair_json TEXT NOT NULL,
          flags_json TEXT NOT NULL, related_json TEXT NOT NULL,
          sources_json TEXT NOT NULL, reviewed TEXT
        );
        CREATE INDEX idx_dtc_title_en ON dtc(title_en);
        CREATE INDEX idx_dtc_title_de ON dtc(title_de);
        CREATE TABLE pids (
          mode TEXT NOT NULL, pid TEXT NOT NULL, bytes INTEGER,
          name_en TEXT, name_de TEXT, formula TEXT, unit TEXT,
          range_json TEXT, sources_json TEXT NOT NULL,
          PRIMARY KEY(mode,pid)
        );
        """)
        for family in FAMILIES:
            url = OBDEX_BASE + "generic/" + family + "_enriched.yaml"
            temp = ASSET_DIR / (family + ".yaml")
            download(url, temp, limit=30 * 1024 * 1024)
            try:
                entries = yaml.safe_load(temp.read_text(encoding="utf-8"))
            finally:
                temp.unlink(missing_ok=True)
            if not isinstance(entries, list) or not entries:
                raise RuntimeError(f"Invalid or empty OBDex family: {family}")
            for item in entries:
                code = str(item.get("code", "")).upper()
                if len(code) != 5 or code[0] not in "PBCU":
                    raise RuntimeError(f"Invalid DTC code in {family}: {code!r}")
                title = item.get("title") or {}
                desc = item.get("description") or {}
                conn.execute(
                    "INSERT INTO dtc VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (
                        code, item.get("category"), (title.get("en") or ""),
                        (title.get("de") or ""), (desc.get("en") or ""),
                        (desc.get("de") or ""),
                        json_text(item.get("affected_components") or []),
                        json_text(item.get("common_causes") or []),
                        json_text(item.get("symptoms") or []),
                        json_text(item.get("repair") or {}),
                        json_text(item.get("flags") or {}),
                        json_text(item.get("related_codes") or []),
                        json_text(item.get("sources") or []),
                        item.get("reviewed"),
                    ),
                )
                dtc_count += 1
        for relative in PID_FILES:
            url = OBDEX_BASE + relative
            temp = ASSET_DIR / Path(relative).name
            download(url, temp, limit=5 * 1024 * 1024)
            try:
                entries = yaml.safe_load(temp.read_text(encoding="utf-8"))
            finally:
                temp.unlink(missing_ok=True)
            if not isinstance(entries, list):
                raise RuntimeError(f"Invalid PID file: {relative}")
            mode = "01" if "mode01" in relative else "09"
            for item in entries:
                name = item.get("name") or {}
                conn.execute(
                    "INSERT OR REPLACE INTO pids VALUES (?,?,?,?,?,?,?,?,?)",
                    (
                        mode, str(item.get("pid", "")).upper(),
                        item.get("bytes"), name.get("en", ""), name.get("de", ""),
                        item.get("formula"), item.get("unit"),
                        json_text(item.get("range")) if item.get("range") is not None else None,
                        json_text(item.get("sources") or []),
                    ),
                )
                pid_count += 1
        conn.commit()
        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"OBDex SQLite integrity check failed: {integrity}")
        if dtc_count < 9000 or pid_count < 100:
            raise RuntimeError(f"Unexpected data counts: DTC={dtc_count}, PID={pid_count}")
    finally:
        conn.close()
    return db_path, dtc_count, pid_count


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    vehicle_path = ASSET_DIR / "vehicles.min.json"
    vehicle_sha = download(VEHICLES_URL, vehicle_path, limit=10 * 1024 * 1024)
    vehicle_data = json.loads(vehicle_path.read_text(encoding="utf-8"))
    makes = vehicle_data.get("makes")
    models = vehicle_data.get("models")
    if not isinstance(makes, list) or not isinstance(models, list) or len(makes) < 900 or len(models) < 15000:
        raise RuntimeError("VehiclesDB taxonomy failed minimum shape/count validation.")
    obdex_path, dtc_count, pid_count = build_dtc_db()
    manifest = {
        "schema_version": 1,
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "vehiclesdb": {
            "commit": VEHICLES_COMMIT, "version": vehicle_data.get("v"),
            "license": "CC-BY-4.0", "attribution": "Vehicle data by VehiclesDB (vehiclesdb.com)",
            "makes": len(makes), "models": len(models),
            "file": "vehicles.min.json", "sha256": vehicle_sha,
        },
        "obdex": {
            "commit": OBDEX_COMMIT, "license": "CC0-1.0",
            "dtc_records": dtc_count, "pid_records": pid_count,
            "file": "obdex.sqlite", "sha256": hashlib.sha256(obdex_path.read_bytes()).hexdigest(),
            "attribution": "OBDex — https://github.com/foerbsnavi/OBDex",
        },
        "notice": "Separate source datasets; do not merge their license obligations implicitly."
    }
    (ASSET_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
