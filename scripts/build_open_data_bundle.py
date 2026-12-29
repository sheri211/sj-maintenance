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
MIN_DTC_RECORDS = 9000
MIN_PID_RECORDS = 100
MIN_VEHICLE_MAKES = 900
MIN_VEHICLE_MODELS = 15000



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



def build_dtc_db(output_path: Path | None = None) -> tuple[Path, int, int]:
    """Build the DTC/PID database without damaging the last known-good bundle.

    All source files and the new SQLite database are staged under unique temporary
    paths. The current database is replaced only after every source has been
    downloaded, parsed, inserted, and the final database has passed its integrity
    and minimum-record checks.
    """
    db_path = output_path or (ASSET_DIR / "obdex.sqlite")
    db_path.parent.mkdir(parents=True, exist_ok=True)

    fd, temp_name = tempfile.mkstemp(prefix=".obdex-", suffix=".sqlite.tmp", dir=db_path.parent)
    os.close(fd)
    temp_db = Path(temp_name)
    conn: sqlite3.Connection | None = None
    dtc_count = 0
    pid_count = 0

    try:
        conn = sqlite3.connect(temp_db)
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

        # A per-build directory prevents concurrent refresh jobs from sharing or
        # deleting one another's intermediate YAML files.
        with tempfile.TemporaryDirectory(prefix="obdex-source-", dir=db_path.parent) as source_dir:
            source_root = Path(source_dir)
            for family in FAMILIES:
                url = OBDEX_BASE + "generic/" + family + "_enriched.yaml"
                source_file = source_root / (family + ".yaml")
                download(url, source_file, limit=30 * 1024 * 1024)
                entries = yaml.safe_load(source_file.read_text(encoding="utf-8"))
                if not isinstance(entries, list) or not entries:
                    raise RuntimeError(f"Invalid or empty OBDex family: {family}")
                for item in entries:
                    if not isinstance(item, dict):
                        raise RuntimeError(f"Invalid DTC record in {family}: expected an object")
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
                source_file = source_root / Path(relative).name
                download(url, source_file, limit=5 * 1024 * 1024)
                entries = yaml.safe_load(source_file.read_text(encoding="utf-8"))
                if not isinstance(entries, list):
                    raise RuntimeError(f"Invalid PID file: {relative}")
                mode = "01" if "mode01" in relative else "09"
                for item in entries:
                    if not isinstance(item, dict):
                        raise RuntimeError(f"Invalid PID record in {relative}: expected an object")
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
        if dtc_count < MIN_DTC_RECORDS or pid_count < MIN_PID_RECORDS:
            raise RuntimeError(
                f"Unexpected data counts: DTC={dtc_count}, PID={pid_count}; "
                f"minimums are DTC={MIN_DTC_RECORDS}, PID={MIN_PID_RECORDS}"
            )
        conn.close()
        conn = None

        # Same-directory replacement is atomic on the target filesystem. The
        # old database remains untouched until this point.
        os.replace(temp_db, db_path)
        return db_path, dtc_count, pid_count
    except Exception:
        if conn is not None:
            conn.close()
        temp_db.unlink(missing_ok=True)
        Path(str(temp_db) + "-journal").unlink(missing_ok=True)
        Path(str(temp_db) + "-wal").unlink(missing_ok=True)
        Path(str(temp_db) + "-shm").unlink(missing_ok=True)
        raise


def build_vehicle_catalog(output_path: Path | None = None) -> tuple[Path, dict, str]:
    """Download and validate vehicle taxonomy before replacing the current file."""
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    vehicle_path = output_path or (ASSET_DIR / "vehicles.min.json")
    vehicle_path.parent.mkdir(parents=True, exist_ok=True)

    # Download into a unique staging directory. A non-empty but malformed or
    # truncated upstream response must never replace the last known-good file.
    with tempfile.TemporaryDirectory(prefix="vehicles-source-", dir=vehicle_path.parent) as source_dir:
        staged_path = Path(source_dir) / "vehicles.min.json"
        vehicle_sha = download(VEHICLES_URL, staged_path, limit=10 * 1024 * 1024)
        try:
            vehicle_data = json.loads(staged_path.read_text(encoding="utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise RuntimeError("VehiclesDB taxonomy is not valid UTF-8 JSON.") from exc

        if not isinstance(vehicle_data, dict):
            raise RuntimeError("VehiclesDB taxonomy root must be a JSON object.")
        makes = vehicle_data.get("makes")
        models = vehicle_data.get("models")
        if (
            not isinstance(makes, list)
            or not isinstance(models, list)
            or len(makes) < MIN_VEHICLE_MAKES
            or len(models) < MIN_VEHICLE_MODELS
        ):
            raise RuntimeError("VehiclesDB taxonomy failed minimum shape/count validation.")

        # Atomic same-filesystem replacement after parse and count validation.
        os.replace(staged_path, vehicle_path)

    return vehicle_path, vehicle_data, vehicle_sha


def write_manifest_atomic(path: Path, manifest: dict) -> None:
    """Write the manifest through a same-directory temporary file."""
    fd, temp_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    os.close(fd)
    temp_path = Path(temp_name)
    try:
        with temp_path.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, path)
    finally:
        temp_path.unlink(missing_ok=True)


BUNDLE_FILENAMES = ("vehicles.min.json", "obdex.sqlite", "manifest.json")


def publish_bundle(staged_dir: Path, destination_dir: Path) -> None:
    """Publish a validated bundle and restore the old set if a replacement fails.

    The staged files live on the destination filesystem. The manifest is installed
    last as the bundle commit marker. This is rollback-safe multi-file publication,
    not a single filesystem-wide atomic swap; readers can briefly observe promotion.
    """
    staged_dir = Path(staged_dir)
    destination_dir = Path(destination_dir)
    backup_dir = staged_dir.parent / "previous"
    backup_dir.mkdir(parents=True, exist_ok=True)

    for name in BUNDLE_FILENAMES:
        if not (staged_dir / name).is_file():
            raise RuntimeError(f"Staged bundle is missing required file: {name}")

    moved_previous: list[str] = []
    installed: list[str] = []
    try:
        # Keep the manifest last: it identifies the fully promoted generation.
        for name in BUNDLE_FILENAMES:
            destination = destination_dir / name
            staged = staged_dir / name
            previous = backup_dir / name

            if destination.exists():
                os.replace(destination, previous)
                moved_previous.append(name)

            os.replace(staged, destination)
            installed.append(name)
    except Exception as publish_error:
        rollback_errors: list[str] = []
        for name in reversed(installed):
            try:
                (destination_dir / name).unlink(missing_ok=True)
            except OSError as exc:
                rollback_errors.append(f"remove {name}: {exc}")
        for name in reversed(moved_previous):
            previous = backup_dir / name
            if previous.exists():
                try:
                    os.replace(previous, destination_dir / name)
                except OSError as exc:
                    rollback_errors.append(f"restore {name}: {exc}")
        if rollback_errors:
            raise RuntimeError(
                "Bundle publication failed and rollback was incomplete: "
                + "; ".join(rollback_errors)
            ) from publish_error
        raise


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".sj-data-bundle-", dir=ASSET_DIR) as transaction_dir:
        transaction_root = Path(transaction_dir)
        staged_dir = transaction_root / "staged"
        staged_dir.mkdir()

        vehicle_path, vehicle_data, vehicle_sha = build_vehicle_catalog(
            staged_dir / "vehicles.min.json"
        )
        obdex_path, dtc_count, pid_count = build_dtc_db(staged_dir / "obdex.sqlite")

        manifest = {
            "schema_version": 1,
            "built_at_utc": datetime.now(timezone.utc).isoformat(),
            "vehiclesdb": {
                "commit": VEHICLES_COMMIT, "version": vehicle_data.get("v"),
                "license": "CC-BY-4.0", "attribution": "Vehicle data by VehiclesDB (vehiclesdb.com)",
                "makes": len(vehicle_data["makes"]), "models": len(vehicle_data["models"]),
                "file": "vehicles.min.json", "sha256": vehicle_sha,
            },
            "obdex": {
                "commit": OBDEX_COMMIT, "license": "CC0-1.0",
                "dtc_records": dtc_count, "pid_records": pid_count,
                "file": "obdex.sqlite",
                "sha256": hashlib.sha256(obdex_path.read_bytes()).hexdigest(),
                "attribution": "OBDex — https://github.com/foerbsnavi/OBDex",
            },
            "notice": "Separate source datasets; do not merge their license obligations implicitly."
        }
        write_manifest_atomic(staged_dir / "manifest.json", manifest)

        # Verify the exact staged bytes referenced by the manifest before promotion.
        staged_manifest = json.loads((staged_dir / "manifest.json").read_text(encoding="utf-8"))
        if staged_manifest["vehiclesdb"]["sha256"] != hashlib.sha256(vehicle_path.read_bytes()).hexdigest():
            raise RuntimeError("Staged vehicle taxonomy hash does not match its manifest.")
        if staged_manifest["obdex"]["sha256"] != hashlib.sha256(obdex_path.read_bytes()).hexdigest():
            raise RuntimeError("Staged OBDex database hash does not match its manifest.")

        publish_bundle(staged_dir, ASSET_DIR)
        print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
