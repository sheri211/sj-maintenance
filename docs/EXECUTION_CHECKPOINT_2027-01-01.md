# SJ Maintenance — Execution Checkpoint (2027-01-01)

**Repository:** https://github.com/sheri211/sj-maintenance  
**Working branch:** `feature/automotive-ai-core`  
**Verified branch head before this checkpoint:** `7df96a6d69bedff8837b70aed366caaf098572db`  
**PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12) — open, not merged  
**Latest preview created from that head:** [preview-508](https://github.com/sheri211/sj-maintenance/releases/tag/preview-508)

This checkpoint records remote GitHub evidence observed on 2027-01-01. It does not certify production readiness, physical vehicle compatibility, licensed OEM coverage or owner-controlled signing.

## 1. Exact-head CI evidence

All three push workflows associated with `7df96a6d69bedff8837b70aed366caaf098572db` completed successfully:

- [Automotive AI quality gate #545](https://github.com/sheri211/sj-maintenance/actions/runs/53122815622) — success.
- [Android APK #719](https://github.com/sheri211/sj-maintenance/actions/runs/53122815579) — success.
- [Platform preview #508](https://github.com/sheri211/sj-maintenance/actions/runs/53122815709) — success; all seven jobs succeeded: common tests, macOS desktop, iOS, Android, Windows desktop, Linux desktop and publication.

The Platform Preview workflow downloaded six release artifact groups, verified their downloaded SHA-256 digests against the uploaded artifact digests, generated `SHA256SUMS.txt`, and published the GitHub pre-release `preview-508`.

No exact-head CodeQL or Dependency Review success is claimed in this checkpoint. The three successful workflows above are the evidence actually retrieved for this SHA.

## 2. Preview 508 distribution facts

Release: https://github.com/sheri211/sj-maintenance/releases/tag/preview-508

The publication workflow produced six platform artifact groups: Windows, Linux, macOS, Android, iOS and Web/PWA. It also uploaded an iOS simulator screenshot and UI visual-QA evidence as workflow artifacts.

Verified limitations from the build logs:

- **Android:** APK signature verification succeeded, but `STABLE_SIGNING=false`. The signer is `Android Debug`, not an owner-controlled persistent release identity. Certificate SHA-256: `3b8458389e8cbfcb6e7b5de23a27b3725c50f3e53ad6608874b83498c6819ab6`. Do not assume this APK can update an installation signed with another key.
- **Windows:** packaging succeeded; the log explicitly says no code-signing certificate was configured and signing was skipped.
- **macOS:** DMG packaging succeeded; notarization was skipped because notarization options/credentials could not be generated.
- **iOS:** an IPA and simulator screenshot were produced, but the IPA remains unsigned and is not App Store/TestFlight-ready.
- **Linux:** DEB/AppImage packaging succeeded. Package creation is not a substitute for independent installation testing on target distributions.
- **Web:** the PWA package was produced; installable PWA deployment requires HTTPS hosting.

The release is a **pre-release**, not a stable or commercially signed production release. Verify downloaded assets using the release's published `SHA256SUMS.txt`.

## 3. Pull-request divergence and change control

PR #12 is still open and unmerged. GitHub reports it as not mergeable.

A commit comparison against `main` reports:

- Feature branch ahead by **465 commits**.
- Feature branch behind by **37 commits**.
- The branches are **diverged**, not a simple fast-forward.
- At least 15 paths are changed on both sides, including `AGENTS.md`, `app/app.js`, `app/index.html`, `app/styles.css`, `app/sj-data.js`, the PWA workflow, UI standards/skills and E2E tests.

No merge, rebase, force-push, reset or overwrite was performed. Because shared application and workflow files changed on both sides, branch reconciliation requires a deliberate file-by-file integration plan and fresh regression tests. CI success on the feature head does not remove this integration risk.

## 4. Automotive and platform capability boundaries

The feature branch contains multi-vehicle identity logic, generic read-only Android OBD-II support, PID capability discovery, Smart Vehicle Access source validation, BLE discovery and bounded GATT service/characteristic inspection.

Important boundaries remain:

- Bluetooth head units do not automatically expose ECU odometer or diagnostic data.
- BLE currently provides discovery/GATT topology inspection and a gated UART profile assessment; it is **not** a working BLE OBD data transport. No generic characteristic writes, notifications or ECU commands are claimed.
- Generic ELM327/OBD-II does not establish full ABS/SRS/TCM/BCM or manufacturer-specific UDS coverage.
- VIN and odometer availability depends on the vehicle ECU and supported diagnostic data. GPS is not treated as an odometer.
- CI fixtures and simulator tests are not physical vehicle/adapter validation.

## 5. Cloud, notifications and commercial gates

Repository code includes Supabase schema/functions and notification/invitation flows, but this checkpoint does not claim that the production user journey is fully operational. The following require separate verification:

- Connect the app to the owner-controlled Supabase project and verify real sign-up/login, RLS isolation and two-device sync/restore.
- Configure Resend and the required Supabase Edge Function secrets in the deployment secret manager; send and verify a real invitation email.
- Verify scheduled maintenance notification delivery end-to-end on real devices and email accounts.
- Validate tenant isolation for real multi-user workshops.
- Configure permanent Android signing, Apple distribution signing/provisioning, Windows code signing and macOS notarization if commercial distribution is intended.
- Obtain appropriate licenses and validate exact vehicle applicability for commercial/OEM repair data.
- Complete independent security, privacy, licensing and backup-recovery reviews.

Never put passwords, private keys, signing keystores, service-role credentials or provider API keys in chat or source control.

## 6. Next engineering sequence

1. Reconcile the 37 main-side commits without destructive history rewriting; explicitly resolve the overlapping paths and preserve feature-only work.
2. Run the complete test matrix again on the reconciled branch, including Chromium E2E, PWA packaging, Android, desktop platform builds, PostgreSQL integration and CodeQL.
3. Inspect Preview 508 artifacts and the published checksum manifest; perform owner-device installation tests only after taking a backup and checking signing identity.
4. Complete BLE transport only against a documented, verified adapter profile and physical hardware; do not guess characteristic commands.
5. Complete real Supabase Auth/sync and notification/email deployment tests using owner-controlled secrets.
6. Update the capability matrix and release gates only when corresponding evidence exists.

**Completion status:** automated CI and Preview 508 publication are successful. Product Definition of Done remains **not complete**. PR #12 must remain unmerged until the owner authorizes merge and the branch-divergence risks are resolved.


## Follow-up verification after the checkpoint — notification pipeline hardening

**Latest feature head at this follow-up:** `69ec87ed4f83e0af9c8f484d491a094a5f0c12aa`. PR #12 remains open/unmerged. Current comparison is **478 commits ahead / 37 behind** `main`; the same 15 shared paths remain changed on both sides. No merge or history rewrite was performed.

### New CI evidence for the notification hardening

- Automotive AI quality gate #558: **success**. The Node suite ran 145 tests: 142 passed, 0 failed, 3 skipped. The reminder tests specifically passed the allowed-provider endpoint checks, rejection of arbitrary/private endpoints and subscription-owner conflict checks. The separate live NHTSA smoke tests passed 3/3.
- Android APK #721: **success**.
- Platform Preview #521: the common test job passed; platform packaging jobs were still running at the time of this follow-up. Preview 508 remains the latest published release until Preview 521 publication completes.

### Supabase production-project verification

Project `fnvqddktjvtsxfjfukmx` was verified `ACTIVE_HEALTHY`. Migration `012_sj_maintenance_notifications` is present. `sj-reminder-worker` is **ACTIVE, version 4**, with `verify_jwt=false` because the function performs its own Supabase-user or Vault cron-token authentication. The app's embedded URL and publishable key match this project and its active publishable key.

- The `sj-maintenance-reminder-worker` cron job is active at every five minutes.
- The cron history contained 307 successful runs at verification time. Recent pg_net responses were HTTP 200, not timed out.
- The worker response was `providersConfigured=false`, with zero enqueued, claimed and sent notifications.
- There are currently zero notification-preference rows, zero delivery rows and zero push-subscription rows.
- A rollback-safe live database integration test inserted a temporary confirmed user and due reminder, verified first scan = one email queue row and second scan = zero duplicates, then rolled back. A follow-up query confirmed zero temporary test users and zero notification rows remain.

**No real email or push notification has been sent.** `RESEND_API_KEY` and `SJ_EMAIL_FROM` are not active as a pair, and `VAPID_SUBJECT` is not active; this is why the worker reports no configured providers. Do not tell users that email/push delivery is ready until secrets are configured and a real opt-in test is verified.

### Security hardening deployed

- Push subscription URLs now accept only known browser push-provider hosts over HTTPS/default port; arbitrary HTTPS hosts and private/local targets are rejected.
- Subscription ownership is no longer changed with an upsert. Existing endpoints can only be refreshed by their current account; concurrent unique-key conflicts fail closed.
- The Node regression tests passed and the updated worker was deployed to Supabase as version 4.

### Remaining operational gate

Before enabling production delivery, review the worker's five-minute scheduling/request timeout and bounded batch behavior under a real provider load. Then configure the verified sender domain, VAPID contact and exact app origin, create a real test account, opt in, sync a due reminder and verify one provider-accepted email/push delivery without duplicate retries. The owner must supply a real verified sender domain and contact identity; never invent these or ask for secrets in chat.


## Latest notification-worker follow-up — 2027-01-01

**Latest feature head:** `ae8f3c00cd76685dedef1710f5a2816c80fc9d00`. PR #12 remains open and unmerged. The branch is **488 commits ahead / 37 behind** `main`, with the same 15 shared paths changed on both sides. No merge or rebase was performed.

### Latest code validation

- Automotive AI quality gate #568: **success**. Node regression suite: **147 tests, 144 passed, 0 failed, 3 skipped**; separate live NHTSA smoke tests: **3/3 passed**.
- Android APK #725: **success**.
- Platform Preview #531: common test job, Chromium E2E, UI visual QA and PWA packaging were passing/in progress; native platform packaging jobs had not all completed at the time of this note. Do not claim Preview 531 published until its publication job succeeds. [Workflow #531](https://github.com/sheri211/sj-maintenance/actions/runs/53132693130).

### Worker version 5 deployed

After the quality gate passed, the updated `sj-reminder-worker` was deployed to Supabase as **ACTIVE version 5** and its deployed source was re-read to verify the background-task and batch-limit code.

- The scheduled request now validates the Vault token, registers delivery with `EdgeRuntime.waitUntil`, and immediately acknowledges with HTTP 202. This prevents the existing 10-second `pg_net` request timeout from being mistaken for completion of a long-running send.
- Each background invocation claims at most five deliveries; browser push requests have an 8-second socket timeout and fan out concurrently to active subscriptions.
- Reminder email subjects now strip control characters and are length-bounded.
- Regression tests cover the background acknowledgement/batch limit and email subject CRLF handling.

The hosted function has been deployed, but a post-deployment cron invocation of version 5 has not yet been observed in logs at the time of this checkpoint. The previous worker version's cron runs were HTTP 200 with no timeout. Verify the next invocation and the background completion log before enabling providers.

**Delivery remains disabled by configuration:** the current worker reports `providersConfigured=false`; preference, delivery and push-subscription tables are empty. No real email or push has been sent. Do not enable production delivery until the verified sender and VAPID contact are configured and a real opt-in test passes.


## Consent-withdrawal and multi-device Push hardening — latest update

**Database migration 013 is applied** to Supabase project `fnvqddktjvtsxfjfukmx` and is present in migration history as `20270101155503 / 013_enforce_notification_opt_out`.

- A database trigger now cancels queued and processing email/Push deliveries in the same transaction when the user disables a channel or deletes notification preferences.
- A Push-subscription trigger cancels queued Push deliveries only after the user's **last active browser subscription** is revoked or deleted; revoking one of several devices does not cancel for the other active devices.
- Claiming also filters against current consent, verified current email and active Push subscriptions. A separate sweep RPC cancels ineligible backlog even when no delivery provider has yet been configured.
- The worker rechecks eligibility immediately before calling Resend/Web Push and skips/cancels rows that are no longer eligible.
- `sj-reminder-worker` is deployed as **ACTIVE version 6** with the sweep and pre-dispatch recheck.

### Live database evidence

The updated rollback-safe integration script was executed against the actual Supabase database after migration 013. It verified: five due events are inserted once; the second scan is idempotent; pre-claim email opt-out cancels the queued event; post-claim opt-out cancels the processing event; re-consent does not revive cancelled rows; revoking one of two Push subscriptions leaves the delivery queued; revoking the last subscription cancels it; claim limits, completion idempotency, retry eligibility and terminal failure work. The transaction rolled back successfully. A follow-up query confirmed **zero test users, preferences, deliveries or Push subscriptions** remain, and the production notification tables remain empty.

The hosted Worker v6 deployment has been verified ACTIVE and its deployed source includes both opt-out RPCs and the background cancellation log field. The next scheduled invocation must still be checked in function logs after this deployment. Provider credentials remain intentionally absent; no real email or Push was sent.

The exact-head GitHub quality/backend/platform runs for the newest source commits are not yet all complete at the time of this checkpoint; do not infer green CI from the preceding head. PR #12 remains open/unmerged.


## In-flight consent reconciliation and Worker v7 — latest verified update

**Applied database migrations:** `013_enforce_notification_opt_out` (`20270101155503`) and `014_reconcile_inflight_notification_completion` (`20270101160058`). Both are present in the live Supabase migration history.

Migration 014 changes the completion RPC so that a provider-accepted request can be recorded as `sent` even when a preference-change trigger marked its processing row `cancelled` while the external request was already in flight. This does **not** re-enable future notifications: the opt-out triggers still cancel queued/processing work, and a failed request after opt-out is not re-queued. The worker now reports `unresolved` when it cannot confirm either a completion or a failure transition; it no longer increments `sent` without a confirmed database completion.

The live rollback-safe integration script was re-run after migration 014. It now covers:
- three due email reminders (date-only, odometer-only and combined) with duplicate-scan suppression;
- opt-out before claim, opt-out after claim and no revival after re-consent;
- two active Push subscriptions where revoking one preserves the queued event and revoking the last cancels it;
- provider acceptance racing with opt-out, which must reconcile to `sent`;
- claim limits, completion idempotency, retry scheduling and terminal failure.

The transaction returned without SQL error. A post-test query confirmed zero test Auth users, zero notification preference rows, zero delivery rows and zero Push subscriptions remain.

**Hosted worker:** `sj-reminder-worker` is ACTIVE **version 7**. Its deployed source was re-read and includes the opt-out sweep, immediate eligibility check, in-flight completion handling, and `unresolved` reporting. The Cron job remains active every five minutes. The last observed 16:00 UTC invocation returned HTTP 202 without timeout and logged `enqueued=0, claimed=0, sent=0, failed=0, cancelled=0, providersConfigured=false`; that call occurred before version 7 was deployed, so verify the next invocation for the new `unresolved` log field.

### Exact-head automated checks

The application-code head `a6e057cce8664d94fd85d66a53c97944d13eb092` passed:
- Automotive AI quality gate #610: **success** — 154 Node tests, 151 passed, 0 failed, 3 skipped; live NHTSA smoke checks 3/3 passed; Python regression and asset preparation passed.
- Backend PostgreSQL integration #257: **success**.
- Android APK #746: **success**.
- Platform Preview #573: **pending** at the time of this update.

A documentation-only follow-up moved the PR head to `60d6451b90285a396aa01e098517ea0516fa858f`; its fresh quality gate #611 was in progress and Preview #574 pending at the time of this checkpoint. PR #12 remains open and unmerged.

**External delivery remains intentionally disabled:** `providersConfigured=false`, all notification tables are empty, and no real email or Push has been sent. Do not describe notification delivery as production-ready until a verified Resend sender, VAPID contact, exact HTTPS app origin and a real opt-in test are completed.


## Final v7 runtime and exact-head CI verification — 2027-01-01 16:07 UTC

The next scheduled invocation after Worker v7 deployment was observed at **16:05:00 UTC**:

- pg_net response: HTTP **202**, `timed_out=false`, body `{"ok":true,"accepted":true}`.
- Supabase function background log at 16:05:02 UTC: `enqueued=0, claimed=0, sent=0, failed=0, cancelled=0, unresolved=0, providersConfigured=false`.
- The Cron job is still active every five minutes. Historical Cron run status query reported 362 successful runs at the 16:04 UTC check.
- Worker is ACTIVE version 7. The latest post-test database query still shows zero notification preferences, deliveries, push subscriptions and temporary test users.

The exact current PR documentation head `802dd03a89f3ef291666703d0a7583db02ad1b2e` has Automotive AI quality gate #612 **success**. Its log confirms 154 Node tests, 151 passed, 0 failed, 3 skipped; the Python regression suite passed; the three live NHTSA smoke tests passed; notification state-machine and opt-out contract tests passed. Platform Preview #575 was still running its dataset/test stage at 16:07 UTC; no new Preview release is claimed.

The latest application-code head `a6e057cce8664d94fd85d66a53c97944d13eb092` also has Backend PostgreSQL integration #257 **success** and Android APK #746 **success**. The subsequent commits through `802dd03` are documentation/checkpoint-only; no additional application source changes were made after the tested application head.

PR #12 remains open and unmerged. The feature branch was 532 commits ahead and 37 behind `main` at this documentation head; no merge, rebase or history rewrite was performed.

**External provider gate remains closed:** no Resend/VAPID secrets or real app HTTPS origin are configured. The Worker is healthy and the scheduler/background task are operating, but no real notification was sent. The owner must choose a verified sending domain and support contact, configure the provider secrets in Supabase, host the PWA at an HTTPS origin, and complete a real opt-in delivery test before production notification delivery can be enabled.
