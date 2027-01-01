import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class DiagnosticDtcPolicySplitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = (ROOT / "backend/supabase/migrations/016_split_diagnostic_dtc_policies.sql").read_text(encoding="utf-8").lower()
        cls.integration = (ROOT / "backend/tests/sj_dtc_policy_split_integration.sql").read_text(encoding="utf-8").lower()

    def test_legacy_all_policy_is_replaced_by_command_scoped_policies(self):
        self.assertIn("drop policy if exists sj_dtc_write_operator", self.migration)
        self.assertIn("for insert", self.migration)
        self.assertIn("for update", self.migration)
        self.assertIn("for delete", self.migration)
        self.assertNotRegex(self.migration, r"(?m)^\\s*for all\\b")

    def test_write_role_predicate_is_preserved_for_all_write_commands(self):
        self.assertEqual(self.migration.count("public.sj_has_org_role("), 4)
        self.assertEqual(self.migration.count("'owner'::text, 'admin'::text, 'technician'::text"), 4)
        self.assertIn("with check", self.migration)
        self.assertIn("using", self.migration)
        self.assertIn("to authenticated", self.migration)

    def test_integration_checks_exactly_one_select_policy_and_each_write_policy(self):
        for fragment in (
            "select_policy_count <> 1",
            "insert_policy_count <> 1",
            "update_policy_count <> 1",
            "delete_policy_count <> 1",
            "legacy for all dtc write policy still exists",
            "sj_dtc_insert_operator",
            "sj_dtc_update_operator",
            "sj_dtc_delete_operator",
        ):
            self.assertIn(fragment, self.integration)


if __name__ == "__main__":
    unittest.main()
