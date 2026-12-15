#!/usr/bin/env python3
"""Build a separate offline SQLite index from the official FuelEconomy.gov vehicle CSV.

This is US-market fuel-economy/configuration reference data, not OEM repair data.
The upstream file is refreshed by DOE/EPA; its digest and retrieval date are
recorded in the generated manifest. The source database remains separate.
"""
from __future__ import annotations

import csv
import hashlib
import io
import json
import os
import sqlite3
import tempfile
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "app" / "src" / "main" / "assets" / "data"
SOURCE_URL = "https://www.fueleconomy.gov/feg/epadata/vehicles.csv.zip"
MAX_DOWNLOAD = 100 * 1024 * 1024
MAX_EXPANDED = 300 * 1024 * 1024
MIN_ROWS = 30000
COLUMNS = (
    "id", "year", "make", "model", "displ", "cylinders", "trany", "drive",
    "fuelType1", "city08", "highway08", "comb08", "fuelType2", "atvType",
    "range", "evMotor", "VClass", "co2", "ghgScore"
)


def fetch_archive() -> tuple[bytes, str]:
    request = urllib.request.Request(
        SOURCE_URL,
        headers={"User-Agent": "SJ-Maintenance-DataBuilder/1.0", "Accept": "application/zip"},
    )
    digest = hashlib.sha256()
    chunks: list[bytes] = []
    total = 0
    with urllib.request.urlopen(request, timeout=90) as response:
        if response.status != 200:
            raise RuntimeError(f"FuelEconomy.gov returned HTTP {response.status}")
        while True:
            block = response.read(1024 * 1024)
            if not block:
                break
            total += len(block)
            if total > MAX_DOWNLOAD:
                raise RuntimeError("EPA archive exceeded 100 MiB safety limit")
            digest.update(block)
            chunks.append(block)
    if not total:
        raise RuntimeError("EPA archive is empty")
    return b"".join(chunks), digest.hexdigest()


def build() -> dict:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    archive, archive_sha = fetch_archive()
    with zipfile.ZipFile(io.BytesIO(archive)) as zf:
        candidates = [n for n in zf.namelist() if n.lower().endswith(".csv")]
        if not candidates:
            raise RuntimeError("EPA ZIP contains no CSV file")
        info = max((zf.getinfo(n) for n in candidates), key=lambda x: x.file_size)
        if info.file_size > MAX_EXPANDED:
            raise RuntimeError("EPA CSV expanded size exceeds 300 MiB safety limit")
        raw = zf.read(info)
    text = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text, newline=""))
    headers = set(reader.fieldnames or [])
    missing = {"id", "year", "make", "model", "displ", "cylinders", "trany", "drive",
               "fuelType1", "city08", "highway08", "comb08"} - headers
    if missing:
        raise RuntimeError("EPA CSV missing required columns: " + ", ".join(sorted(missing)))

    target = ASSET_DIR / "epa.sqlite"
    fd, temp_name = tempfile.mkstemp(prefix="epa.sqlite.", dir=ASSET_DIR)
    os.close(fd)
    temp = Path(temp_name)
    inserted = 0
    years: list[int] = []
    try:
        conn = sqlite3.connect(temp)
        try:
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
                except ValueError:
                    continue
                make, model = (row.get("make") or "").strip(), (row.get("model") or "").strip()
                if vehicle_id <= 0 or year < 1984 or year > 2100 or not make or not model:
                    continue
                def number(key: str):
                    value = (row.get(key) or "").strip()
                    if not value:
                        return None
                    try:
                        return float(value)
                    except ValueError:
                        return None
                conn.execute(
                    "INSERT OR REPLACE INTO vehicles VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (vehicle_id, year, make, model, number("displ"), number("cylinders"),
                     row.get("trany"), row.get("drive"), row.get("fuelType1"),
                     number("city08"), number("highway08"), number("comb08"),
                     row.get("fuelType2"), row.get("atvType"), number("range"),
                     row.get("evMotor"), row.get("VClass"), number("co2"), row.get("ghgScore"))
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
            db_sha = hashlib.sha256(temp.read_bytes()).hexdigest()
        finally:
            conn.close()
        temp.replace(target)
    finally:
        if temp.exists():
            temp.unlink()

    manifest = {
        "source": "FuelEconomy.gov (US Department of Energy / US Environmental Protection Agency)",
        "source_url": SOURCE_URL,
        "retrieved_at_utc": datetime.now(timezone.utc).isoformat(),
        "archive_sha256": archive_sha,
        "database_sha256": db_sha,
        "records": inserted,
        "year_min": min(years),
        "year_max": max(years),
        "file": "epa.sqlite",
        "scope": "US-market fuel economy and configuration records; not OEM repair specifications",
        "attribution": "Source: FuelEconomy.gov, U.S. Department of Energy and U.S. Environmental Protection Agency",
        "limitations": [
            "US-market configurations only; absence does not mean a vehicle was not sold elsewhere",
            "Fuel economy values are standardized test estimates, not guaranteed real-world consumption",
            "This dataset does not provide repair procedures, OEM torque values, wiring diagrams or universal VIN fitment"
        ]
    }
    (ASSET_DIR / "epa-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return manifest


if __name__ == "__main__":
    build()
