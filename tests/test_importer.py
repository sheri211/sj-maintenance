import sqlite3
import tempfile
import unittest
from pathlib import Path

from scripts.download_vehicle_db import REQUIRED, validate


class ImporterTests(unittest.TestCase):
    def test_validate_accepts_expected_schema(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "catalog.sqlite"
            db = sqlite3.connect(path)
            for table in REQUIRED:
                db.execute(f'CREATE TABLE "{table}" (id INTEGER PRIMARY KEY)')
            db.execute("INSERT INTO makes DEFAULT VALUES")
            db.execute("INSERT INTO models DEFAULT VALUES")
            db.commit()
            db.close()
            validate(path)

    def test_validate_rejects_missing_tables(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "bad.sqlite"
            sqlite3.connect(path).close()
            with self.assertRaises(RuntimeError):
                validate(path)


if __name__ == "__main__":
    unittest.main()
