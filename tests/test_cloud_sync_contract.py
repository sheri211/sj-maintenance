import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class CloudSyncContractTests(unittest.TestCase):
    def test_browser_sync_module_is_shipped_to_every_platform(self):
        index = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        prepare = (ROOT / "scripts" / "prepare_web_assets.py").read_text(encoding="utf-8")
        service_worker = (ROOT / "app" / "sw.js").read_text(encoding="utf-8")
        self.assertIn('src="sj-cloud-sync.js"', index)
        self.assertIn('"sj-cloud-sync.js"', prepare)
        self.assertIn('"./sj-cloud-sync.js"', service_worker)

    def test_sync_uses_revision_compare_and_swap_and_conflict_state(self):
        core = (ROOT / "app" / "sj-cloud-sync.js").read_text(encoding="utf-8")
        self.assertIn('reason: "both-changed"', core)
        self.assertIn('reason: "compare-and-swap-race"', core)
        self.assertIn('reason: "remote-missing"', core)
        self.assertIn("updateRemote(userId, baseline.updatedAt, localSnapshot)", core)
        self.assertIn("const localHash = fingerprint(localSnapshot)", core)
        self.assertIn("if (isEmptyData(localSnapshot))", core)

    def test_ui_runs_auto_sync_only_after_auth_and_when_visible_online(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('cloudSyncPollTimer=setInterval', app)
        self.assertIn('document.visibilityState==="hidden"||!navigator.onLine', app)
        self.assertIn('window.addEventListener("online"', app)
        self.assertIn('$("cloudAutoSync").checked=cfg.autoSync!==false', app)

    def test_credentials_use_public_anon_key_and_never_request_service_role(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        backend = (ROOT / "backend" / "README.md").read_text(encoding="utf-8")
        self.assertIn("Public anon / publishable key", (ROOT / "app" / "index.html").read_text(encoding="utf-8"))
        self.assertIn("service-role key", backend)
        self.assertNotIn("service_role", app.lower())

    def test_authenticated_session_does_not_call_relative_supabase_api_without_project_config(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        request = app[app.index("async function cloudApiRequest("):app.index("function cloudApplyConfig()")]
        self.assertIn('if(!cfg.url||!cfg.key||!trimSlash(cfg.url).startsWith("https://"))', request)
        self.assertIn("fetch(trimSlash(cfg.url)+path", request)

    def test_local_data_is_bound_to_an_account_before_automatic_upload(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        sync = app[app.index('async function cloudRunSync('):app.index("function cloudScheduleSync()")]
        self.assertIn('const CLOUD_OWNER_KEY="sj-cloud-data-owner-v1"', app)
        self.assertIn("const boundOwner=localStorage.getItem(CLOUD_OWNER_KEY)", sync)
        self.assertIn("boundOwner!==sessionUserId", sync)
        self.assertIn("!boundOwner&&!existingBaseline&&!SJCloudSyncCore.isEmptyData(localSnapshot)", sync)
        self.assertIn("localStorage.setItem(CLOUD_OWNER_KEY,sessionUserId)", sync)
        upload = app[app.index('$("cloudUpload").onclick='):app.index('$("cloudDownload").onclick=')]
        download = app[app.index('$("cloudDownload").onclick='):app.index('window.addEventListener("online"')]
        self.assertIn("localStorage.setItem(CLOUD_OWNER_KEY,s.user.id)", upload)
        self.assertIn("localStorage.setItem(CLOUD_OWNER_KEY,s.user.id)", download)
        self.assertIn("همه داده‌های محلی به حساب فعلی ارسال می‌شوند", upload)

    def test_manual_upload_and_restore_abort_when_active_account_changes(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn("function cloudAssertCurrentAccount(userId)", app)
        upload = app[app.index('$("cloudUpload").onclick='):app.index('$("cloudDownload").onclick=')]
        download = app[app.index('$("cloudDownload").onclick='):app.index('window.addEventListener("online"')]
        self.assertGreaterEqual(upload.count("cloudAssertCurrentAccount(s.user.id)"), 3)
        self.assertGreaterEqual(download.count("cloudAssertCurrentAccount(s.user.id)"), 2)
        self.assertLess(upload.index("cloudAssertCurrentAccount(s.user.id)"), upload.index("cloudReadRemote(s.user.id)"))

    def test_preflight_returns_do_not_leave_the_sync_mutex_locked(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        sync = app[app.index("async function cloudRunSync("):app.index("function cloudScheduleSync()")]
        self.assertLess(sync.index("if(!sessionUserId)"), sync.index("cloudSyncBusy=true"))
        self.assertLess(sync.index("if(boundOwner&&boundOwner!==sessionUserId)"), sync.index("cloudSyncBusy=true"))
        self.assertLess(sync.index("if(!boundOwner&&!existingBaseline"), sync.index("cloudSyncBusy=true"))
        self.assertIn("finally{", sync)
        save = app[app.index("function cloudSaveSession("):app.index("function cloudLoadSession()")]
        self.assertGreater(save.index("cloudSession=s"), save.index("SJBridge.secureSessionSave(serialized)"))
        self.assertGreater(save.index("cloudSession=s"), save.index("SJSessionStore.save(serialized)"))

    def test_auth_and_refresh_requests_reject_non_https_project_urls(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        auth_fetch = app[app.index("async function cloudFetch("):app.index("async function cloudRefresh()")]
        self.assertIn('if(!base.startsWith("https://"))', auth_fetch)
        self.assertIn("fetch(base+path", auth_fetch)

    def test_manual_restore_does_not_overwrite_local_edits_during_network_fetch(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        download = app[app.index('$("cloudDownload").onclick='):app.index('window.addEventListener("online"')]
        self.assertIn("const localFingerprintBefore=SJCloudSyncCore.fingerprint(data)", download)
        self.assertIn("SJCloudSyncCore.fingerprint(data)!==localFingerprintBefore", download)
        self.assertLess(download.index("localFingerprintBefore"), download.index("cloudEnsureSession()"))
        self.assertLess(download.index("SJCloudSyncCore.fingerprint(data)!==localFingerprintBefore"), download.index("cloudPersistLocalData(validatedRemote)"))
        self.assertIn("بازیابی برای جلوگیری از حذف تغییرات متوقف شد", download)

    def test_revision_migration_is_database_owned(self):
        migration = (ROOT / "backend" / "supabase" / "migrations" / "003_sj_backup_revision.sql").read_text(encoding="utf-8")
        workflow = (ROOT / ".github" / "workflows" / "backend-integration.yml").read_text(encoding="utf-8")
        self.assertIn("clock_timestamp()", migration)
        self.assertIn("before update on public.sj_user_backups", migration.lower())
        self.assertIn("003_sj_backup_revision.sql", workflow)
        self.assertIn("sj_backup_revision_integration.sql", workflow)

    def test_sync_payload_includes_diagnostic_history(self):
        app = (ROOT / "app" / "app.js").read_text(encoding="utf-8")
        self.assertIn('"diagnostics"', app)
        self.assertIn('eventType:"sample"', app)
        self.assertIn('capturedAt:new Date(sample.time).toISOString()', app)
        self.assertIn('renderDiagnosticHistory()', app)

    def test_sync_docs_disclose_unencrypted_payload_and_active_app_polling(self):
        backend = (ROOT / "backend" / "README.md").read_text(encoding="utf-8").lower()
        self.assertIn("not end-to-end encrypted", backend)
        self.assertIn("computer sleeps", backend)
        self.assertIn("conflict", backend)


if __name__ == "__main__":
    unittest.main()
