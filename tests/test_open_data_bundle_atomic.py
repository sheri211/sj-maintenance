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


    def test_main_build_failure_preserves_the_entire_previous_bundle(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            previous = {
                "vehicles.min.json": b"previous-vehicles",
                "obdex.sqlite": b"previous-obdex",
                "manifest.json": b"previous-manifest",
            }
            for name, content in previous.items():
                (asset_dir / name).write_bytes(content)

            def staged_vehicle(output_path):
                output_path.parent.mkdir(parents=True, exist_ok=True)
                output_path.write_text('{"makes": ["A"], "models": ["B"]}', encoding="utf-8")
                return output_path, {"makes": ["A"], "models": ["B"], "v": 1}, "vehicle-hash"

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "build_vehicle_catalog", side_effect=staged_vehicle),
                patch.object(builder, "build_dtc_db", side_effect=RuntimeError("OBDex source failed")),
            ):
                with self.assertRaisesRegex(RuntimeError, "OBDex source failed"):
                    builder.main()

            for name, content in previous.items():
                self.assertEqual((asset_dir / name).read_bytes(), content)
            self.assertEqual(set(p.name for p in asset_dir.iterdir()), set(previous))

    def test_main_publishes_matching_files_and_manifest_after_validation(self):
        with tempfile.TemporaryDirectory() as folder:
            asset_dir = Path(folder)
            vehicle_data = {"makes": ["A"], "models": ["B"], "v": 1}

            def staged_vehicle(output_path):
                output_path.parent.mkdir(parents=True, exist_ok=True)
                content = json.dumps(vehicle_data).encode("utf-8")
                output_path.write_bytes(content)
                import hashlib
                return output_path, vehicle_data, hashlib.sha256(content).hexdigest()

            def staged_obdex(output_path):
                output_path.parent.mkdir(parents=True, exist_ok=True)
                output_path.write_bytes(b"validated-test-database")
                return output_path, 1, 1

            with (
                patch.object(builder, "ASSET_DIR", asset_dir),
                patch.object(builder, "build_vehicle_catalog", side_effect=staged_vehicle),
                patch.object(builder, "build_dtc_db", side_effect=staged_obdex),
            ):
                builder.main()

            manifest = json.loads((asset_dir / "manifest.json").read_text(encoding="utf-8"))
            import hashlib
            self.assertEqual(
                manifest["vehiclesdb"]["sha256"],
                hashlib.sha256((asset_dir / "vehicles.min.json").read_bytes()).hexdigest(),
            )
            self.assertEqual(
                manifest["obdex"]["sha256"],
                hashlib.sha256((asset_dir / "obdex.sqlite").read_bytes()).hexdigest(),
            )
            self.assertEqual(set(p.name for p in asset_dir.iterdir()), set(builder.BUNDLE_FILENAMES))

    def test_publish_bundle_replaces_the_validated_set(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            staged = root / "staged"
            destination = root / "data"
            staged.mkdir()
            destination.mkdir()
            for name in builder.BUNDLE_FILENAMES:
                (staged / name).write_bytes(("new-" + name).encode())
                (destination / name).write_bytes(("old-" + name).encode())

            builder.publish_bundle(staged, destination)

            for name in builder.BUNDLE_FILENAMES:
                self.assertEqual((destination / name).read_bytes(), ("new-" + name).encode())
                self.assertFalse((staged / name).exists())

    def test_publish_bundle_rolls_back_all_previous_files_after_replace_failure(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            staged = root / "staged"
            destination = root / "data"
            staged.mkdir()
            destination.mkdir()
            previous = {}
            for name in builder.BUNDLE_FILENAMES:
                previous[name] = ("old-" + name).encode()
                (staged / name).write_bytes(("new-" + name).encode())
                (destination / name).write_bytes(previous[name])

            real_replace = builder.os.replace
            calls = {"count": 0}

            def fail_second_install(source, target):
                calls["count"] += 1
                if calls["count"] == 4:
                    raise PermissionError("simulated Windows file lock")
                return real_replace(source, target)

            with patch.object(builder.os, "replace", side_effect=fail_second_install):
                with self.assertRaisesRegex(PermissionError, "simulated Windows file lock"):
                    builder.publish_bundle(staged, destination)

            for name, content in previous.items():
                self.assertEqual((destination / name).read_bytes(), content)


if __name__ == "__main__":
    unittest.main()
