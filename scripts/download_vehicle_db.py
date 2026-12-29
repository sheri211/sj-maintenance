from __future__ import annotations
import os
import sqlite3
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
TARGET = DATA_DIR / "vehicles.sqlite"
URL = "https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/vehicles.sqlite"
REQUIRED = {"makes", "models", "generations", "engines", "engine_specs"}

def validate(path: Path) -> None:
    db = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True)
    try:
        result = db.execute("PRAGMA integrity_check").fetchone()
        if not result or result[0] != "ok":
            raise RuntimeError(f"SQLite integrity check failed: {result}")
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        missing = REQUIRED - tables
        if missing:
            raise RuntimeError(f"Missing required tables: {sorted(missing)}")
        for table in sorted(REQUIRED):
            count = db.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
            print(f"{table}: {count:,}")
        if db.execute("SELECT COUNT(*) FROM makes").fetchone()[0] == 0:
            raise RuntimeError("Vehicle database is empty.")
    finally:
        db.close()

def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix="vehicles-", suffix=".sqlite", dir=DATA_DIR)
    os.close(fd)
    temp = Path(name)
    try:
        request = urllib.request.Request(URL, headers={"User-Agent": "SJ-Maintenance-VehicleCatalog/1.0"})
        print("Downloading upstream SQLite catalog...")
        with urllib.request.urlopen(request, timeout=120) as response, temp.open("wb") as output:
            total = 0
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                output.write(chunk)
                total += len(chunk)
                print(f"Downloaded {total / 1048576:.1f} MiB", end="\r")
        print()
        validate(temp)
        temp.replace(TARGET)
        print(f"Installed offline database: {TARGET}")
    finally:
        if temp.exists():
            temp.unlink()

if __name__ == "__main__":
    main()
