import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class NotificationPipelineContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.migration = (ROOT / "backend/supabase/migrations/012_sj_maintenance_notifications.sql").read_text(encoding="utf-8")
        cls.opt_out_migration = (ROOT / "backend/supabase/migrations/013_enforce_notification_opt_out.sql").read_text(encoding="utf-8")
        cls.in_flight_migration = (ROOT / "backend/supabase/migrations/014_reconcile_inflight_notification_completion.sql").read_text(encoding="utf-8")
        cls.worker = (ROOT / "backend/supabase/functions/sj-reminder-worker/index.ts").read_text(encoding="utf-8")
        cls.handler = (ROOT / "backend/supabase/functions/sj-reminder-worker/handler.mjs").read_text(encoding="utf-8")
        cls.config = (ROOT / "backend/supabase/config.toml").read_text(encoding="utf-8")
        cls.app = (ROOT / "app/app.js").read_text(encoding="utf-8")
        cls.html = (ROOT / "app/index.html").read_text(encoding="utf-8")
        cls.sw = (ROOT / "app/sw.js").read_text(encoding="utf-8")
        cls.preference_flow = (ROOT / "app/sj-notification-flow.js").read_text(encoding="utf-8")
        cls.integration = (ROOT / "backend/tests/sj_notification_pipeline_integration.sql").read_text(encoding="utf-8")

    def test_preferences_are_opt_in_and_user_scoped(self):
        self.assertIn("email_enabled boolean not null default false", self.migration)
        self.assertIn("push_enabled boolean not null default false", self.migration)
        self.assertIn("auth.uid()) = user_id", self.migration)
        self.assertIn("email_confirmed_at is not null", self.migration)

    def test_delivery_queue_is_idempotent_and_private(self):
        self.assertIn("unique (user_id, reminder_id, event_key, channel)", self.migration)
        self.assertIn("enable row level security", self.migration.lower())
        self.assertIn("revoke all on public.sj_notification_deliveries from public, anon, authenticated", self.migration)
        self.assertIn("for update skip locked", self.migration.lower())
        self.assertIn("locked_until", self.migration)
        self.assertIn("attempts between 0 and 5", self.migration)
        self.assertIn("attempts>=5", self.migration)

    def test_due_scanner_uses_date_or_odometer_and_cloud_backup(self):
        self.assertIn("public.sj_user_backups", self.migration)
        self.assertIn("date_due or km_due", self.migration)
        self.assertIn("sj_private.safe_nonnegative_numeric", self.migration)
        self.assertIn("on conflict (user_id, reminder_id, event_key, channel) do nothing", self.migration)

    def test_scheduler_uses_vault_token_not_service_role_key(self):
        self.assertIn("vault.create_secret", self.migration)
        self.assertIn("sj_reminder_cron_token", self.migration)
        self.assertIn("cron.schedule", self.migration)
        self.assertNotIn("service_role_key", self.migration.lower())
        self.assertIn("[functions.sj-reminder-worker]", self.config)
        self.assertIn("verify_jwt = false", self.config)

    def test_worker_validates_cron_and_user_sessions_separately(self):
        self.assertIn("sj_verify_reminder_cron_token", self.worker)
        self.assertIn("/auth/v1/user", self.worker)
        self.assertIn("SUPABASE_SERVICE_ROLE_KEY", self.worker)
        self.assertIn("RESEND_API_KEY", self.worker)
        self.assertIn("sendNotification", self.worker)
        self.assertIn("Idempotency-Key", self.worker)

    def test_app_defaults_to_the_owner_controlled_supabase_project_with_public_key(self):
        self.assertIn('https://fnvqddktjvtsxfjfukmx.supabase.co', self.app)
        self.assertIn('sb_publishable_', self.app)
        self.assertNotIn('SUPABASE_SERVICE_ROLE_KEY', self.app)

    def test_preference_flow_rolls_back_or_disables_in_safe_order(self):
        self.assertIn("window.SJNotificationFlow.save", self.app)
        self.assertIn("loadNotificationPreferences();", self.app)
        self.assertIn("notification_preferences_save_not_confirmed", self.app)
        self.assertIn("prepared.rollback()", self.preference_flow)
        self.assertIn("push_enabled is false", self.preference_flow.lower())

    def test_web_push_permission_request_starts_before_async_account_work(self):
        save = self.app.split("async function saveNotificationPreferences()", 1)[1].split('$("saveNotificationPreferences").addEventListener', 1)[0]
        load = self.app.split("async function loadNotificationPreferences()", 1)[1].split("async function saveNotificationPreferences()", 1)[0]
        self.assertLess(save.index("Notification.requestPermission()"), save.index("await cloudEnsureSession()"))
        self.assertIn("permissionRequest.catch(()=>{})", save)
        self.assertIn("let pushConfigReady=false", load)
        self.assertIn("notificationPushConfigReady=pushConfigReady", load)
        self.assertIn("let notificationPushConfigReady=false", self.app)
        self.assertIn("push.disabled=!pushConfigReady&&prefs.push_enabled!==true", load)
        self.assertIn("if(!notificationPushConfigReady)", save)
        self.assertIn("cloudSession=null;notificationPushConfigReady=false", self.app)
        self.assertNotIn("await Notification.requestPermission()", save)
        self.assertIn("1.5.0-bilingual-15", self.sw)

    def test_worker_uses_bounded_background_delivery(self):
        self.assertIn("EdgeRuntime", self.worker)
        self.assertIn("waitUntil(backgroundTask)", self.worker)
        self.assertIn("p_limit: 5", self.worker)
        self.assertIn("timeout: 8000", self.worker)
        self.assertIn("accepted: true", self.worker)
        self.assertIn("sj_reminder_worker_background_completed", self.worker)
        self.assertIn("delivery_completion_not_confirmed", self.worker)
        self.assertIn("unresolved: Number(payload.unresolved) || 0", self.worker)
        self.assertIn("sj_cancel_ineligible_reminder_notifications", self.worker)
        self.assertIn("sj_is_reminder_notification_eligible", self.worker)
        self.assertIn("sj_cancel_reminder_notification", self.worker)
        self.assertIn("cancelled: Number(payload.cancelled) || 0", self.worker)
        self.assertIn("const cancelledBeforeDispatch = Number(await rpc(\"sj_cancel_ineligible_reminder_notifications\"", self.worker)
        self.assertIn("let cancelled = cancelledBeforeDispatch", self.worker)

    def test_live_database_integration_covers_delivery_state_machine_and_rolls_back(self):
        for expected in (
            "sj_enqueue_due_reminder_notifications",
            "sj_claim_reminder_notifications",
            "sj_complete_reminder_notification",
            "sj_fail_reminder_notification",
            "where id=complete_id) <> 'sent'",
            "where id=retry_id) <> 'failed'",
            "rollback;"
        ):
            with self.subTest(expected=expected):
                self.assertIn(expected.lower(), self.integration.lower())
        self.assertIn("no provider is called", self.integration.lower())

    def test_opt_out_migration_cancels_queued_and_processing_deliveries(self):
        migration = self.opt_out_migration.lower()
        self.assertIn("'cancelled'", migration)
        self.assertIn("sj_is_reminder_notification_eligible", migration)
        self.assertIn("sj_cancel_reminder_notification", migration)
        self.assertIn("sj_cancel_ineligible_reminder_notifications", migration)
        self.assertIn("cancel_reminders_on_preference_change", migration)
        self.assertIn("sj_cancel_reminders_on_preference_change", migration)
        self.assertIn("cancel_reminders_without_push_subscription", migration)
        self.assertIn("sj_cancel_reminders_on_push_revocation", migration)
        self.assertIn("status in ('queued','processing')", migration)
        self.assertIn("revoke all on function", migration)
        self.assertIn("to service_role", migration)

    def test_inflight_provider_acceptance_is_recorded_as_sent(self):
        migration = self.in_flight_migration.lower()
        self.assertIn("status='processing'", migration)
        self.assertIn("status='cancelled'", migration)
        self.assertIn("last_error_code in ('user_opted_out','push_subscription_revoked')", migration)
        self.assertIn("status='sent'", migration)
        self.assertIn("grant execute on function public.sj_complete_reminder_notification", migration)
        integration = self.integration.lower()
        self.assertIn("provider-accepted in-flight delivery must reconcile to sent", integration)
        self.assertIn("provider-test-accepted-after-opt-out", integration)

    def test_opt_out_integration_covers_before_claim_and_after_claim(self):
        integration = self.integration.lower()
        self.assertIn("pre-claim opt-out must immediately cancel", integration)
        self.assertIn("post-claim opt-out must cancel a processing delivery", integration)
        self.assertIn("cancelled delivery must not reactivate after re-consent", integration)
        self.assertIn("revoking one device must not cancel while another subscription remains", integration)
        self.assertIn("revoking the last push subscription must cancel queued push delivery", integration)
        self.assertIn("rollback;", integration)

    def test_push_ui_and_service_worker_hooks_exist(self):
        self.assertIn('id="notificationPreferences"', self.html)
        self.assertIn('id="notificationEmailEnabled"', self.html)
        self.assertIn('id="notificationPushEnabled"', self.html)
        self.assertIn("saveNotificationPreferences", self.app)
        self.assertIn("pushManager.subscribe", self.app)
        self.assertIn('addEventListener("push"', self.sw)
        self.assertIn('addEventListener("notificationclick"', self.sw)


if __name__ == "__main__":
    unittest.main()
