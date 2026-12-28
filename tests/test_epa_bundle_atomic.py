import csv
import hashlib
import io
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import build_epa_bundle as builder


FIELDS = [
    "id", "year", "make", "model", "displ", "cylinders", "trany", "drive",
    "fuelType1", "city08", "highway08", "comb08", "fuelType2", "atvType",
    "range", "evMotor", "VClass", "co2", "ghgScore",
]


def csv_payload(rows=None):
    rows = rows if rows is not None else [[
        "10001", "2020", "Honda", "Civic", "2.0", "4", "Automatic", "FWD",
        "Regular", "30", "38", "33", "", "", "", "", "Compact Cars", "250", "7",
    ]]
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(FIELDS)
    writer.writerows(rows)
    return output.getvalue().encode("utf-8")


class EpaBundleAtomicityTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.asset_dir = Path(self.temp.name)
        self.database = self.asset_dir / "epa.sqlite"
        self.manifest = self.asset_dir / "epa-manifest.json"
        self.old_db = b"previous-known-good-epa-database"
        self.old_manifest = b"previous-known-good-epa-manifest"
        self.database.write_bytes(self.old_db)
        self.manifest.write_bytes(self.old_manifest)

    def build_with(self, fetched, *, allow_unavailable=False, **patches):
        defaults = {
            "ASSET_DIR": self.asset_dir,
            "MIN_ROWS": 1,
            "fetch_archive": lambda: fetched,
        }
        defaults.update(patches)
        with patch.multiple(builder, **defaults):
            return builder.build(allow_unavailable=allow_unavailable)

    def test_successful_build_publishes_database_and_matching_manifest(self):
        payload = csv_payload()
        result = self.build_with((payload, "archive-sha", builder.SOURCE_URLS[0]))
        self.assertTrue(result["available"])
        self.assertEqual(result["records"], 1)
        self.assertEqual(result["year_min"], 2020)
        self.assertTrue(self.database.exists())
        self.assertEqual(
            result["database_sha256"],
            hashlib.sha256(self.database.read_bytes()).hexdigest(),
        )
        self.assertEqual(json.loads(self.manifest.read_text(encoding="utf-8"))["database_sha256"],
                         result["database_sha256"])
        db = sqlite3.connect(self.database)
        try:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(db.execute("SELECT make, model FROM vehicles").fetchone(), ("Honda", "Civic"))
        finally:
            db.close()

    def test_invalid_csv_schema_preserves_previous_bundle(self):
        payload = b"id,year,make,model\n1,2020,Honda,Civic\n"
        with self.assertRaisesRegex(RuntimeError, "missing required columns"):
            self.build_with((payload, "archive-sha", builder.SOURCE_URLS[0]))
        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)

    def test_duplicate_vehicle_ids_are_rejected_and_previous_bundle_is_preserved(self):
        rows = [
            ["10001", "2020", "Honda", "Civic", "2.0", "4", "Automatic", "FWD",
             "Regular", "30", "38", "33", "", "", "", "", "Compact Cars", "250", "7"],
            ["10001", "2021", "Honda", "Accord", "2.0", "4", "Automatic", "FWD",
             "Regular", "29", "37", "32", "", "", "", "", "Midsize Cars", "255", "7"],
        ]
        payload = csv_payload(rows)
        with self.assertRaises(sqlite3.IntegrityError):
            self.build_with((payload, "archive-sha", builder.SOURCE_URLS[0]), MIN_ROWS=1)
        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)

    def test_too_small_dataset_preserves_previous_bundle(self):
        payload = csv_payload()
        with self.assertRaisesRegex(RuntimeError, "unexpectedly small"):
            self.build_with((payload, "archive-sha", builder.SOURCE_URLS[0]), MIN_ROWS=2)
        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)

    def test_manifest_write_failure_preserves_previous_bundle(self):
        payload = csv_payload()
        with self.assertRaisesRegex(OSError, "manifest write failed"):
            self.build_with(
                (payload, "archive-sha", builder.SOURCE_URLS[0]),
                write_manifest_atomic=unittest.mock.Mock(side_effect=OSError("manifest write failed")),
            )
        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)

    def test_unavailable_without_allow_flag_preserves_previous_bundle(self):
        with self.assertRaisesRegex(RuntimeError, "could not be retrieved"):
            self.build_with(None)
        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)

    def test_allowed_unavailable_state_replaces_manifest_and_removes_stale_database(self):
        result = self.build_with(None, allow_unavailable=True)
        self.assertFalse(result["available"])
        self.assertEqual(result["status"], "temporarily_unavailable")
        self.assertFalse(self.database.exists())
        self.assertFalse(json.loads(self.manifest.read_text(encoding="utf-8"))["available"])

    def test_publish_failure_rolls_back_old_database_and_manifest(self):
        with tempfile.TemporaryDirectory(dir=self.asset_dir) as stage_name:
            stage = Path(stage_name)
            (stage / "epa.sqlite").write_bytes(b"new-db")
            (stage / "epa-manifest.json").write_bytes(b"new-manifest")
            real_replace = builder.os.replace
            calls = {"count": 0}

            def fail_manifest_install(source, target):
                calls["count"] += 1
                if calls["count"] == 4:
                    raise PermissionError("simulated Windows file lock")
                return real_replace(source, target)

            with patch.object(builder.os, "replace", side_effect=fail_manifest_install):
                with self.assertRaisesRegex(PermissionError, "simulated Windows file lock"):
                    builder.publish_epa_bundle(stage, self.asset_dir, available=True)

        self.assertEqual(self.database.read_bytes(), self.old_db)
        self.assertEqual(self.manifest.read_bytes(), self.old_manifest)


if __name__ == "__main__":
    unittest.main()
