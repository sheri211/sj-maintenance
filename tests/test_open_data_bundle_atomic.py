import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import yaml

from scripts import build_open_data_bundle as builder


class OpenDataBundleAtomicityTests(unittest.TestCase):
    def test_failed_source_download_preserves_previous_database_and_cleans_temps(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            target = asset_dir / "obdex.sqlite"
            previous = b"previous-known-good-obdex-database"
            target.write_bytes(previous)

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "FAMILIES", ("P0xxx",)),
                patch.object(builder, "download", side_effect=RuntimeError("upstream unavailable")),
            ):
                with self.assertRaisesRegex(RuntimeError, "upstream unavailable"):
                    builder.build_dtc_db()

            self.assertEqual(target.read_bytes(), previous)
            self.assertEqual([p.name for p in asset_dir.iterdir()], ["obdex.sqlite"])

    def test_successful_build_replaces_database_only_after_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            target = asset_dir / "obdex.sqlite"
            target.write_bytes(b"previous-known-good-obdex-database")

            def fake_download(url, destination, limit):
                if "/generic/" in url:
                    destination.write_text(
                        """- code: P0001
  title:
    en: Sample DTC
  description:
    en: Sample description
""",
                        encoding="utf-8",
                    )
                else:
                    destination.write_text(
                        """- pid: '0C'
  bytes: 2
  name:
    en: Engine RPM
""",
                        encoding="utf-8",
                    )
                return "test-source-digest"

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "FAMILIES", ("P0xxx",)),
                patch.object(builder, "PID_FILES", ("pids/mode01.yaml",)),
                patch.object(builder, "MIN_DTC_RECORDS", 1),
                patch.object(builder, "MIN_PID_RECORDS", 1),
                patch.object(builder, "download", side_effect=fake_download),
            ):
                db_path, dtc_count, pid_count = builder.build_dtc_db()

            self.assertEqual(db_path, target)
            self.assertEqual((dtc_count, pid_count), (1, 1))
            db = sqlite3.connect(target)
            try:
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                self.assertEqual(db.execute("SELECT code FROM dtc").fetchone()[0], "P0001")
                self.assertEqual(db.execute("SELECT pid FROM pids").fetchone()[0], "0C")
            finally:
                # sqlite3.Connection's context manager commits/rolls back but
                # does not close the handle; explicit close is required on Windows
                # before TemporaryDirectory can remove the database file.
                db.close()
            self.assertFalse(any(p.name.endswith(".tmp") for p in asset_dir.iterdir()))
            self.assertEqual(len(list(asset_dir.iterdir())), 1)

    def test_invalid_source_data_does_not_replace_previous_database(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            target = asset_dir / "obdex.sqlite"
            previous = b"previous-known-good-obdex-database"
            target.write_bytes(previous)

            def invalid_download(_url, destination, **_kwargs):
                destination.write_text("not: [valid: yaml", encoding="utf-8")
                return "test-source-digest"

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "FAMILIES", ("P0xxx",)),
                patch.object(builder, "download", side_effect=invalid_download),
            ):
                with self.assertRaises(yaml.YAMLError):
                    builder.build_dtc_db()

            self.assertEqual(target.read_bytes(), previous)
            self.assertEqual([p.name for p in asset_dir.iterdir()], ["obdex.sqlite"])

    def test_invalid_vehicle_taxonomy_does_not_replace_previous_file(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            target = asset_dir / "vehicles.min.json"
            previous = b"previous-known-good-vehicle-catalog"
            target.write_bytes(previous)

            def invalid_download(_url, destination, **_kwargs):
                destination.write_text('{"makes": [], "models": []}', encoding="utf-8")
                return "invalid-test-digest"

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "MIN_VEHICLE_MAKES", 1),
                patch.object(builder, "MIN_VEHICLE_MODELS", 1),
                patch.object(builder, "download", side_effect=invalid_download),
            ):
                with self.assertRaisesRegex(RuntimeError, "minimum shape/count"):
                    builder.build_vehicle_catalog()

            self.assertEqual(target.read_bytes(), previous)
            self.assertEqual([p.name for p in asset_dir.iterdir()], ["vehicles.min.json"])

    def test_successful_vehicle_taxonomy_replaces_only_after_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            target = asset_dir / "vehicles.min.json"
            target.write_bytes(b"previous-known-good-vehicle-catalog")

            def valid_download(_url, destination, **_kwargs):
                destination.write_text('{"makes": ["A"], "models": ["B"]}', encoding="utf-8")
                return "valid-test-digest"

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "MIN_VEHICLE_MAKES", 1),
                patch.object(builder, "MIN_VEHICLE_MODELS", 1),
                patch.object(builder, "download", side_effect=valid_download),
            ):
                path, data, digest = builder.build_vehicle_catalog()

            self.assertEqual(path, target)
            self.assertEqual(data, {"makes": ["A"], "models": ["B"]})
            self.assertEqual(digest, "valid-test-digest")
            self.assertEqual(json.loads(target.read_text(encoding="utf-8")), data)
            self.assertEqual([p.name for p in asset_dir.iterdir()], ["vehicles.min.json"])

    def test_failed_manifest_serialization_preserves_previous_manifest(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "manifest.json"
            previous = b"previous-manifest"
            target.write_bytes(previous)

            with self.assertRaises(TypeError):
                builder.write_manifest_atomic(target, {"unsupported": object()})

            self.assertEqual(target.read_bytes(), previous)
            self.assertEqual([p.name for p in target.parent.iterdir()], ["manifest.json"])


if __name__ == "__main__":
    unittest.main()
