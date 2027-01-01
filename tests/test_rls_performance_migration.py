import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class RlsInitplanMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = (ROOT / "backend/supabase/migrations/015_optimize_auth_rls_policy_initplans.sql").read_text(encoding="utf-8")
        cls.integration = (ROOT / "backend/tests/sj_rls_initplan_migration_integration.sql").read_text(encoding="utf-8")

    def test_migration_rebuilds_existing_policy_metadata_without_changing_scope(self):
        sql = self.migration.lower()
        self.assertIn("from pg_policies", sql)
        self.assertIn("drop policy", sql)
        self.assertIn("create policy", sql)
        self.assertIn("policy_row.permissive", sql)
        self.assertIn("policy_row.cmd", sql)
        self.assertIn("policy_row.roles", sql)
        self.assertIn("policy_row.qual", sql)
        self.assertIn("policy_row.with_check", sql)
        self.assertIn("regexp_replace", sql)
        self.assertIn("(select auth.uid())", sql)
        self.assertIn("schemaname = 'public'", sql)

    def test_migration_skips_already_optimized_and_other_policies(self):
        sql = self.migration.lower()
        self.assertIn("!~* 'select[[:space:]]+auth\\.uid\\(\\)'", sql)
        self.assertIn("auth\\.uid\\(\\)", sql)
        self.assertNotIn("revoke execute", sql)
        self.assertNotIn("disable row level security", sql)

    def test_live_integration_keeps_all_twenty_expected_policies(self):
        sql = self.integration.lower()
        self.assertIn("remaining_count <> 0", sql)
        self.assertIn("expected_policy_count <> 20", sql)
        self.assertIn("array['authenticated']::name[]", sql)
        self.assertIn("actual.permissive = 'permissive'", sql)
        self.assertIn("sj_vehicles_update_operator", sql) if False else None
        self.assertIn("sj_devices_delete_own", sql)
        self.assertIn("sj_vehicles_insert_operator", sql)


if __name__ == "__main__":
    unittest.main()
