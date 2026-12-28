#!/usr/bin/env python3
"""Build a separate offline SQLite index from the official FuelEconomy.gov vehicle CSV.

This is US-market fuel-economy/configuration reference data, not OEM repair data.
The official endpoint is retried and both ZIP and uncompressed CSV endpoints are
supported. No stale third-party mirror is substituted when the official source
is unavailable.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import os
import sqlite3
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "app" / "src" / "main" / "assets" / "data"
SOURCE_URLS = (
    "https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip",
    "https://www.fueleconomy.gov/feg/epadata/vehicles.csv",
)
MAX_DOWNLOAD = 100 * 1024 * 1024
MAX_EXPANDED = 300 * 1024 * 1024
MIN_ROWS = 30000


def fetch_archive() -> tuple[bytes, str, str] | None:
    last_error: Exception | None = None
    for url in SOURCE_URLS:
        for attempt in range(2):
            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 (compatible; SJ-Maintenance-DataBuilder/1.1)",
                    "Accept": "application/zip,text/csv,*/*",
                    "Cache-Control": "no-cache",
                },
            )
            try:
                digest = hashlib.sha256()
                chunks: list[bytes] = []
                total = 0
                with urllib.request.urlopen(request, timeout=15) as response:
                    if response.status != 200:
                        raise RuntimeError(f"FuelEconomy.gov returned HTTP {response.status}")
                    while True:
                        block = response.read(1024 * 1024)
                        if not block:
                            break
                        total += len(block)
                        if total > MAX_DOWNLOAD:
                            raise RuntimeError("EPA download exceeded 100 MiB safety limit")
                        digest.update(block)
                        chunks.append(block)
                if not total:
                    raise RuntimeError("EPA download is empty")
                return b"".join(chunks), digest.hexdigest(), url
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, RuntimeError) as exc:
                last_error = exc
                code = getattr(exc, "code", None)
                retryable = code in (None, 429, 500, 502, 503, 504) or isinstance(exc, (urllib.error.URLError, TimeoutError))
                if not retryable:
                    break
                if attempt < 1:
                    time.sleep(2)
    if last_error:
        print(f"WARNING: official EPA bulk endpoint unavailable: {last_error}")
    return None



EPA_FILENAMES = ("epa.sqlite", "epa-manifest.json")


def write_manifest_atomic(path: Path, manifest: dict) -> None:
    """Write a manifest to a same-directory temporary file, then replace it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    os.close(fd)
    temp = Path(temp_name)
    try:
        with temp.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def publish_epa_bundle(staged_dir: Path, destination_dir: Path, *, available: bool) -> None:
    """Promote EPA DB + manifest as one rollback-safe bundle.

    Staging is created under destination_dir, so os.replace remains on one
    filesystem. The old database and manifest are retained until both new
    artifacts are installed. The manifest is always installed last. This is
    rollback-safe promotion, not a single filesystem-wide atomic swap.
    """
    staged_dir = Path(staged_dir)
    destination_dir = Path(destination_dir)
    destination_dir.mkdir(parents=True, exist_ok=True)
    required = ["epa-manifest.json"] + (["epa.sqlite"] if available else [])
    for name in required:
        if not (staged_dir / name).is_file():
            raise RuntimeError(f"Staged EPA bundle is missing {name}")

    backup_dir = staged_dir / "previous"
    backup_dir.mkdir(parents=True, exist_ok=True)
    moved_previous: list[str] = []
    installed: list[str] = []
    try:
        # Move the old set aside first. When unavailable=True, this also removes
        # any stale database from the published set, but only after its manifest
        # replacement has succeeded; rollback restores it if promotion fails.
        for name in EPA_FILENAMES:
            destination = destination_dir / name
            if destination.exists():
                os.replace(destination, backup_dir / name)
                moved_previous.append(name)

        if available:
            os.replace(staged_dir / "epa.sqlite", destination_dir / "epa.sqlite")
            installed.append("epa.sqlite")

        # The manifest is the commit marker and is promoted last.
        os.replace(staged_dir / "epa-manifest.json", destination_dir / "epa-manifest.json")
        installed.append("epa-manifest.json")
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
                "EPA bundle promotion failed and rollback was incomplete: "
                + "; ".join(rollback_errors)
            ) from publish_error
        raise


def _unavailable_manifest() -> dict:
    return {
        "available": False,
        "source": "FuelEconomy.gov (US Department of Energy / US Environmental Protection Agency)",
        "source_urls": list(SOURCE_URLS),
        "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
        "records": 0,
        "file": None,
        "status": "temporarily_unavailable",
        "limitations": [
            "Official bulk endpoint was unavailable during this build; no stale or substitute data are published."
        ],
    }


def build(allow_unavailable: bool = False) -> dict:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)

    # All outputs are staged on the destination filesystem. A download, parse,
    # SQLite, hash or manifest failure leaves the previously published EPA set
    # untouched.
    with tempfile.TemporaryDirectory(prefix=".epa-bundle-", dir=ASSET_DIR) as stage_name:
        stage = Path(stage_name)
        target = stage / "epa.sqlite"
        fetched = fetch_archive()

        if fetched is None:
            if not allow_unavailable:
                raise RuntimeError("Official FuelEconomy.gov bulk data could not be retrieved after retries.")
            manifest = _unavailable_manifest()
            write_manifest_atomic(stage / "epa-manifest.json", manifest)
            publish_epa_bundle(stage, ASSET_DIR, available=False)
            print("WARNING: EPA data skipped; the published manifest marks the EPA catalog unavailable.")
            return manifest

        archive, archive_sha, source_url = fetched
        if archive[:2] == b"PK":
            with zipfile.ZipFile(io.BytesIO(archive)) as zf:
                candidates = [name for name in zf.namelist() if name.lower().endswith(".csv")]
                if not candidates:
                    raise RuntimeError("EPA ZIP contains no CSV file")
                info = max((zf.getinfo(name) for name in candidates), key=lambda item: item.file_size)
                if info.file_size > MAX_EXPANDED:
                    raise RuntimeError("EPA CSV expanded size exceeds 300 MiB safety limit")
                raw = zf.read(info)
        else:
            if len(archive) > MAX_EXPANDED:
                raise RuntimeError("EPA CSV exceeds 300 MiB safety limit")
            raw = archive

        text = raw.decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(text, newline=""))
        headers = set(reader.fieldnames or [])
        required = {
            "id", "year", "make", "model", "displ", "cylinders", "trany", "drive",
            "fuelType1", "city08", "highway08", "comb08",
        }
        missing = required - headers
        if missing:
            raise RuntimeError("EPA CSV missing required columns: " + ", ".join(sorted(missing)))

        inserted = 0
        years: list[int] = []
        conn: sqlite3.Connection | None = None
        try:
            conn = sqlite3.connect(target)
            conn.executescript("""
                PRAGMA journal_mode=DELETE;
                PRAGMA synchronous=FULL;
                CREATE TABLE vehicles (
                  id INTEGER PRIMARY KEY, year INTEGER NOT NULL,
                  make TEXT NOT NULL, model TEXT NOT NULL,
                  displ REAL, cylinders REAL, trany TEXT, drive TEXT,
                  fuel_type1 TEXT, city08 REAL, highway08 REAL, comb08 REAL,
                  fuel_type2 TEXT, atv_type TEXT, range_miles REAL,
                  ev_motor TEXT, vehicle_class TEXT, co2 REAL, ghg_score TEXT
                );
                CREATE INDEX idx_epa_make_model_year ON vehicles(make, model, year);
                CREATE INDEX idx_epa_model ON vehicles(model);
            """)
            for row in reader:
                try:
                    vehicle_id = int(row.get("id") or 0)
                    year = int(row.get("year") or 0)
                except (TypeError, ValueError):
                    continue
                make = (row.get("make") or "").strip()
                model = (row.get("model") or "").strip()
                if vehicle_id <= 0 or year < 1984 or year > 2100 or not make or not model:
                    continue

                def number(key: str):
                    value = (row.get(key) or "").strip()
                    if not value:
                        return None
                    try:
                        return float(value)
                    except (TypeError, ValueError):
                        return None

                conn.execute(
                    "INSERT OR REPLACE INTO vehicles VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (
                        vehicle_id, year, make, model, number("displ"), number("cylinders"),
                        row.get("trany"), row.get("drive"), row.get("fuelType1"),
                        number("city08"), number("highway08"), number("comb08"),
                        row.get("fuelType2"), row.get("atvType"), number("range"),
                        row.get("evMotor"), row.get("VClass"), number("co2"), row.get("ghgScore"),
                    ),
                )
                inserted += 1
                years.append(year)

            conn.commit()
            if inserted < MIN_ROWS:
                raise RuntimeError(f"EPA dataset unexpectedly small: {inserted} records")
            if conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise RuntimeError("EPA SQLite integrity check failed")
            duplicate_ids = conn.execute(
                "SELECT COUNT(*) FROM (SELECT id FROM vehicles GROUP BY id HAVING COUNT(*) > 1)"
            ).fetchone()[0]
            if duplicate_ids:
                raise RuntimeError(f"EPA duplicate vehicle IDs found: {duplicate_ids}")
        finally:
            if conn is not None:
                conn.close()

        db_sha = hashlib.sha256(target.read_bytes()).hexdigest()
        manifest = {
            "available": True,
            "source": "FuelEconomy.gov (US Department of Energy / US Environmental Protection Agency)",
            "source_url": source_url,
            "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
            "archive_sha256": archive_sha,
            "database_sha256": db_sha,
            "records": inserted,
            "year_min": min(years),
            "year_max": max(years),
            "file": "epa.sqlite",
            "scope": "US-market fuel economy and configuration records; not OEM repair specifications",
            "attribution": "Courtesy of FuelEconomy.gov, U.S. Dept. of Energy.",
            "limitations": [
                "US-market configurations only; absence does not mean a vehicle was not sold elsewhere",
                "Fuel economy values are standardized test estimates, not guaranteed real-world consumption",
                "This dataset does not provide repair procedures, OEM torque values, wiring diagrams or universal VIN fitment",
            ],
        }
        write_manifest_atomic(stage / "epa-manifest.json", manifest)

        staged_manifest = json.loads((stage / "epa-manifest.json").read_text(encoding="utf-8"))
        if staged_manifest["database_sha256"] != hashlib.sha256(target.read_bytes()).hexdigest():
            raise RuntimeError("EPA staged database hash does not match the manifest.")

        publish_epa_bundle(stage, ASSET_DIR, available=True)
        print(json.dumps(manifest, ensure_ascii=False, indent=2))
        return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--allow-unavailable", action="store_true",
                        help="Continue without EPA data if the official endpoint is temporarily unavailable")
    args = parser.parse_args()
    build(allow_unavailable=args.allow_unavailable)
