import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "backend" / "supabase" / "migrations" / "002_sj_core_platform.sql"


class SupabaseCoreMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sql = MIGRATION.read_text(encoding="utf-8").lower()

    def test_core_tables_exist_and_enable_rls(self):
        tables = [
            "sj_profiles", "sj_organizations", "sj_organization_members",
            "sj_vehicles", "sj_service_records", "sj_maintenance_reminders",
            "sj_vehicle_inspections", "sj_diagnostic_sessions",
            "sj_diagnostic_dtc_events", "sj_technical_documents",
            "sj_device_registrations", "sj_subscriptions", "sj_entitlements",
            "sj_payment_orders", "sj_payment_provider_events", "sj_audit_events",
        ]
        for table in tables:
            with self.subTest(table=table):
                self.assertIn(f"create table if not exists public.{table}", self.sql)
                self.assertIn(f"alter table public.{table} enable row level security", self.sql)

    def test_sensitive_billing_and_audit_tables_are_not_client_writable(self):
        self.assertIn("public.sj_payment_provider_events", self.sql)
        self.assertIn("public.sj_audit_events", self.sql)
        self.assertIn("from anon, authenticated", self.sql)
        self.assertIn("grant all on public.sj_payment_provider_events, public.sj_audit_events to service_role", self.sql)
        self.assertNotIn("grant insert, update, delete on public.sj_subscriptions", self.sql)
        self.assertNotIn("grant insert, update, delete on public.sj_entitlements", self.sql)
        self.assertNotIn("grant insert, update, delete on public.sj_payment_orders", self.sql)

    def test_org_creation_is_atomic_and_role_functions_are_secured(self):
        self.assertIn("create or replace function public.sj_create_organization", self.sql)
        self.assertIn("security definer", self.sql)
        self.assertIn("set search_path = pg_catalog, public, pg_temp", self.sql)
        self.assertIn("revoke all on function public.sj_create_organization(text) from public", self.sql)
        self.assertIn("grant execute on function public.sj_create_organization(text) to authenticated", self.sql)


    def test_tenant_scope_and_creator_fields_are_immutable(self):
        self.assertIn("create or replace function public.sj_prevent_tenant_scope_change()", self.sql)
        self.assertIn("immutable ownership/scope field", self.sql)
        self.assertIn("'sj_diagnostic_dtc_events'", self.sql)
        self.assertIn("'sj_technical_documents'", self.sql)
        self.assertIn("table_name || '_protect_scope'", self.sql)
        self.assertIn("as $sj$", self.sql)
        self.assertIn("do $sj$", self.sql)

    def test_diagnostic_vehicle_delete_does_not_null_the_tenant_id(self):
        self.assertIn("on delete set null (vehicle_id)", self.sql)

    def test_provider_events_are_linked_to_orders_and_service_role_only(self):
        self.assertIn("payment_order_id uuid references public.sj_payment_orders(id)", self.sql)
        self.assertIn("grant all on public.sj_payment_provider_events, public.sj_audit_events to service_role", self.sql)

    def test_vehicle_identifiers_are_ciphertext_and_keyed_lookup_only(self):
        self.assertIn("vin_ciphertext bytea", self.sql)
        self.assertIn("vin_lookup_hmac bytea", self.sql)
        self.assertIn("plate_ciphertext bytea", self.sql)
        self.assertNotRegex(self.sql, r"\bvin\s+text\b")
        self.assertNotRegex(self.sql, r"\blicense_plate\s+text\b")

    def test_legacy_backup_default_is_extended_without_removing_old_rows(self):
        self.assertIn("alter table public.sj_user_backups", self.sql)
        self.assertIn('"inspections":[]', self.sql)


    def test_membership_invitation_migration_is_server_controlled(self):
        migration = (ROOT / "backend" / "supabase" / "migrations" / "008_org_membership_invitations.sql").read_text(encoding="utf-8").lower()
        self.assertIn("enable row level security", migration)
        self.assertIn("revoke all on public.sj_organization_invitations from anon, authenticated", migration)
        self.assertIn("digest(raw_token, 'sha256')", migration)
        self.assertIn("email_confirmed_at", migration)
        self.assertIn("sj_accept_org_invitation", migration)
        self.assertIn("sj_create_org_invitation", migration)
        self.assertIn("sj_list_org_invitations", migration)
        self.assertIn("sj_revoke_org_invitation", migration)
        self.assertIn("sj_remove_org_member", migration)
        self.assertIn("sj_set_org_member_role", migration)
        self.assertIn("only the organization owner may grant or change admin role", migration)
        self.assertIn("organization.member_role_changed", migration)
        self.assertIn("actor_role is null or actor_role not in ('owner','admin')", migration)
        self.assertIn("target_role = 'owner'", migration)
        self.assertIn("only the organization owner may invite an admin", migration)
        self.assertIn("grant execute on function public.sj_accept_org_invitation(text) to authenticated", migration)
        self.assertNotIn("grant insert, update, delete on public.sj_organization_invitations to authenticated", migration)


class SupabaseOrganizationDirectoryMigrationTests(unittest.TestCase):
    def test_member_directory_is_admin_only_and_read_only(self):
        migration = (ROOT / "backend" / "supabase" / "migrations" / "009_org_member_directory.sql").read_text(encoding="utf-8").lower()
        self.assertIn("returns table", migration)
        self.assertIn("join auth.users", migration)
        self.assertIn("sj_has_org_role(target_organization_id, array['owner','admin'])", migration)
        self.assertIn("revoke all on function public.sj_list_org_members(uuid) from public, anon", migration)
        self.assertIn("grant execute on function public.sj_list_org_members(uuid) to authenticated", migration)
        self.assertNotIn("grant select on public.sj_organization_invitations", migration)


if __name__ == "__main__":
    unittest.main()
