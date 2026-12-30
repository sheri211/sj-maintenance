import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class VehicleDatabasePinTests(unittest.TestCase):
    def setUp(self):
        manifest = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf-8"))
        self.source = next(item for item in manifest["sources"] if item["id"] == "vehicle_makes_models_odbl")
        self.android = (ROOT / "app" / "src" / "main" / "java" / "com" / "sj" / "maintenance" / "MainActivity.java").read_text(encoding="utf-8")

    def test_upstream_vehicle_database_is_immutable_and_fully_described(self):
        commit = self.source["commit"]
        self.assertRegex(commit, r"^[0-9a-f]{40}$")
        self.assertIn(commit, self.source["artifact"])
        self.assertRegex(self.source["git_blob_sha1"], r"^[0-9a-f]{40}$")
        self.assertEqual(self.source["artifact_size_bytes"], 60080128)
        self.assertEqual(self.source["dataset_counts"], {
            "makes": 216, "models": 3640, "generations": 8102, "engines": 31520
        })
        self.assertIn("separate_database", self.source["status"])
        self.assertEqual(self.source["license"], "ODbL-1.0")

    def test_android_verifies_exact_git_blob_before_accepting_vehicle_database(self):
        self.assertIn('DB_GIT_BLOB_SHA1 = "' + self.source["git_blob_sha1"] + '"', self.android)
        self.assertIn("DB_EXPECTED_BYTES = " + str(self.source["artifact_size_bytes"]) + "L", self.android)
        self.assertIn("matchesPinnedVehicleDatabase(target)", self.android)
        self.assertIn("matchesPinnedVehicleDatabase(temp)", self.android)
        self.assertIn('MessageDigest.getInstance("SHA-1")', self.android)
        self.assertIn('digest.update(("blob " + file.length() + "\\0")', self.android)
        self.assertIn("minimums = {200, 3000, 7000, 30000}", self.android)

    def test_android_vehicle_database_download_is_https_host_pinned_and_redirect_free(self):
        self.assertIn('"https".equalsIgnoreCase(databaseUrl.getProtocol())', self.android)
        self.assertIn('"raw.githubusercontent.com".equalsIgnoreCase(databaseUrl.getHost())', self.android)
        self.assertIn("databaseUrl.getPort() != -1", self.android)
        self.assertIn("databaseUrl.getUserInfo() != null", self.android)
        self.assertIn("databaseUrl.getQuery() != null", self.android)
        self.assertIn("databaseUrl.getRef() != null", self.android)
        self.assertIn("connection.setInstanceFollowRedirects(false)", self.android)
        self.assertNotIn("connection.setInstanceFollowRedirects(true)", self.android)

    def test_android_never_downloads_vehicle_database_from_moving_main_branch(self):
        self.assertNotIn("vehicle-makes-models/main/data/vehicles.sqlite", self.android)
        self.assertIn('DB_COMMIT = "' + self.source["commit"] + '"', self.android)
        self.assertIn(' + "/data/vehicles.sqlite"', self.android)


if __name__ == "__main__":
    unittest.main()
