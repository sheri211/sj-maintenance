# SJ Maintenance reminder notifications

> **Current verified deployment — 2027-01-01:** Migration 012 and opt-out migration 013 are applied. `sj-reminder-worker` is ACTIVE at version 6; its five-minute cron job and background execution are operational. Notification consent is checked on database claim and again immediately before provider dispatch. Consent withdrawal triggers cancel unsent queued/processing deliveries. Revoking one Push device preserves delivery while another active subscription exists; revoking the last active device cancels queued Push. The rollback-safe live database integration test passed all these transitions and left no test data. **Real email and Push remain disabled because Resend/VAPID provider secrets are not configured.** See [Execution Checkpoint 2027-01-01](EXECUTION_CHECKPOINT_2027-01-01.md) for detailed evidence.

> **Verified deployment snapshot — 2027-01-01:** Migration 012 is applied; the five-minute cron job is active; `sj-reminder-worker` is ACTIVE at version 5. The scheduler has recorded successful HTTP 200 invocations, but the current worker response is `providersConfigured=false`. There are no user notification preferences, delivery rows or push subscriptions yet. A rollback-safe database test verified idempotent enqueueing and left no test rows. **No real email or push has been sent.** See [Execution Checkpoint 2027-01-01](EXECUTION_CHECKPOINT_2027-01-01.md) for exact verification details.


## Architecture

The current app syncs its core data as a per-user JSON backup in `public.sj_user_backups`. The notification scanner reads that same backup, so reminders created in the current UI are eligible without pretending that the separate normalized workshop tables are already synchronized.

Every five minutes, Supabase Cron invokes `sj-reminder-worker` through `pg_net`. The database:
- scans each account's latest synced backup;
- calculates current odometer as the maximum valid value from the vehicle, service records, inspections, and fuel records;
- considers a reminder due when its date OR its odometer threshold has been reached;
- inserts one delivery per user/reminder/due-schedule-version/channel, protected by a unique constraint;
- never queues email unless the user opted in and the Auth email is confirmed;
- never queues push unless the user opted in and has an active subscription.

The worker claims deliveries with `FOR UPDATE SKIP LOCKED`, uses a 10-minute lease, and retries failures with bounded exponential backoff. Five failed attempts move a delivery to `failed`. Resend requests use a delivery-specific idempotency key.
The scheduled Edge Function authenticates the Vault cron token, then returns an HTTP 202 acknowledgement and continues delivery through Supabase `EdgeRuntime.waitUntil`. It claims at most five deliveries per invocation. Push requests use an 8-second socket timeout and are sent concurrently to the user's active browser subscriptions. This keeps the cron HTTP request short and bounds each background batch below the Free-plan 150-second wall-clock ceiling for normal provider response times; the function still records failures for retry. The worker must be monitored for timeouts and queue backlog after real provider credentials are enabled.

## Client-side preference transaction and recovery

After a successful cloud sign-in, the app reloads the current account's notification preferences. Signing out clears the visible toggles; it does not silently disable server-side preferences for that account.

When enabling Push, the app validates browser support and permission, registers the endpoint for the signed-in account, then writes the preference row and verifies the returned row matches the requested values. If the preference write fails during first-time activation, the app attempts to revoke the just-prepared endpoint and remove a newly created browser subscription. An already-enabled Push subscription is not revoked when the user only changes another preference and that save fails.

When disabling Push, the app persists `push_enabled=false` first and only then revokes the endpoint and removes the local browser subscription. If device cleanup fails, the UI reports that cleanup is pending; server-side reminder scanning still sees Push disabled and will not queue new Push deliveries.

The coordinator has independent regression tests for first-time rollback, preservation of existing enabled subscriptions, disable ordering and cleanup failure. PWA packaging and service-worker cache checks cover the coordinator asset.

## User preferences

The user must:
1. sign in to the same Supabase project used for Cloud Sync;
2. complete email verification;
3. open Reminders and explicitly enable email and/or browser push;
4. keep Cloud Sync current. The worker can only evaluate the last backup successfully synced to Supabase.

No message is sent merely because an account exists. Preferences default to disabled.

## Deploy and configure

Project: `fnvqddktjvtsxfjfukmx`

Function: `sj-reminder-worker` (`verify_jwt=false` by design; the function authenticates user operations through Supabase Auth and scheduled operations through a dedicated Vault token).

Deploy the function from the `feature/automotive-ai-core` branch using the Supabase Dashboard or CLI. Configure these Edge Function secrets in **Project Settings → Edge Functions → Secrets**:

- `RESEND_API_KEY`: a Resend API key restricted to the verified sending domain.
- `SJ_EMAIL_FROM`: a sender identity on that verified domain, e.g. `SJ Maintenance <reminders@your-verified-domain>`.
- `VAPID_SUBJECT`: a real support contact such as `mailto:privacy@your-domain`, or an HTTPS contact URL. Do not use a made-up address.
- `SJ_APP_ORIGIN`: the exact HTTPS origin serving the app (scheme + host + optional port; no path). Use the app's actual production origin.

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not add these to the frontend, Git, screenshots, or chat. The dedicated cron credential is generated automatically in Supabase Vault by migration 012; it is not the Supabase service-role key.

VAPID public/private keys are generated on first public-config request. The private key is stored in `sj_notification_secrets`, a table with RLS enabled and no access for `anon` or `authenticated`; only `service_role` can access it. The public key is returned to the browser for Push API subscription.

## Push endpoint and account-ownership protections

The worker accepts push endpoints only from the explicit supported provider host list (FCM, Mozilla, Apple and Windows Push Service) over HTTPS on the default port. Local/private IP targets, arbitrary HTTPS hosts, URL credentials, fragments and non-default ports are rejected before storing a subscription. This prevents an authenticated client from turning the server-side push sender into an arbitrary outbound HTTP client.

A subscription endpoint is never reassigned through an upsert. Existing subscriptions can only be refreshed by the account that already owns the endpoint. A concurrent insert conflict is returned as a retryable conflict rather than overwriting another account's ownership.

## Consent withdrawal and queued deliveries

The database enforces opt-out at multiple points:
- Updating `email_enabled` or `push_enabled` from true to false cancels that channel's queued and processing deliveries in the same database transaction. Deleting the preference row cancels both channels.
- Revoking/deleting one browser Push subscription only cancels queued Push if no other active subscription for that account remains.
- The scheduled worker runs a cancellation sweep even when providers are not configured, before it returns its no-provider status.
- The queue-claim RPC rechecks the current consent state, confirmed matching email, and active Push subscription.
- Immediately before contacting Resend or a Push provider, the worker performs one more eligibility check. A delivery already accepted by an external provider cannot be recalled; the application prevents future queued sends and records terminal cancellation for unsent work.

These rules were verified against the live Supabase project using a transaction that rolls back all temporary users/subscriptions/deliveries. It covers multiple active Push devices, last-device revocation, opt-out before and after claim, re-consent without revival, retry and terminal failure.

## Browser support and limitations

Web Push works only in browsers/platforms that support the Push API and service workers, require HTTPS (except localhost), and grant notification permission. iOS/iPadOS Web Push requires an installed Home Screen web app on supported OS versions. A WebView-based Android APK is not automatically a Web Push client; native APK push requires a separate Firebase Cloud Messaging integration and owner-controlled Firebase credentials.

The app never claims that a notification was delivered until the provider accepts it. Browser delivery can still be suppressed by OS/browser settings, battery restrictions, expired subscriptions, or offline devices. Resend acceptance is not proof of inbox delivery.

## Verify

1. Confirm migration 012 exists in Supabase migration history.
2. Confirm `sj-reminder-worker` is ACTIVE and `verify_jwt=false`.
3. Confirm `cron.job` contains `sj-maintenance-reminder-worker` and inspect `cron.job_run_details`.
4. Enable email only after Resend domain verification and secret configuration.
5. Sign in, enable email, and sync a backup containing a due reminder.
6. Confirm exactly one email delivery row is created and provider accepts the request.
7. Re-run the scanner; the unique key must prevent a duplicate.
8. Enable browser push, accept the browser permission prompt, and verify an active row in `sj_push_subscriptions`.
9. Check `sj_notification_deliveries` status and provider logs without exposing recipient addresses or secrets.

Useful read-only SQL:

```sql
select jobname, schedule, active
from cron.job
where jobname = 'sj-maintenance-reminder-worker';

select status, channel, count(*)
from public.sj_notification_deliveries
group by status, channel
order by channel, status;

select count(*) as active_push_subscriptions
from public.sj_push_subscriptions
where revoked_at is null;
``

## Database integration test

A rollback-safe Supabase integration test is available at `backend/tests/sj_notification_pipeline_integration.sql`. Run it in the Supabase SQL Editor after migration 012. It creates a temporary confirmed test user and due reminder inside a transaction, checks that the first scan queues one email and the second scan queues none, then rolls back all test rows. It does not send an email.

## Explicitly not included

- Native Android FCM push: requires a separate Firebase project, Android package registration, and credentials.
- Guaranteed delivery while a phone is offline or notifications are disabled.
- Email sending before a verified Resend sender and API key are configured.
- Reminders based on unsynced local-only changes.
