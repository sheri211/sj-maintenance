# Cloud account and synchronization setup

The Android app is local-first. This repository now includes a Supabase/Postgres schema with Row Level Security so each authenticated account can access only its own backup row.

## Required external setup

1. Create a Supabase project in an account controlled by the product owner.
2. Apply `migrations/001_sj_user_backups.sql` to create the per-user backup table and RLS.
3. Apply `migrations/003_sj_backup_revision.sql` after migration 001. This database trigger maintains a server-owned revision timestamp used by compare-and-swap updates. Do not enable automatic sync without it.
4. Configure the app with the project's HTTPS URL and public anon/publishable key. Never use a service-role key in the client.
5. Enable the Supabase email/password auth flow and choose email confirmation and password policies appropriate to the account.
6. In the app's Cloud section, save the project URL/public key, create or sign in to the same account on every device, then run the first synchronization while online.
7. Test a new device with empty local records, a local-only edit, a remote-only edit, and two conflicting offline edits before relying on the service.

Do not place a service-role key in the mobile app. The service-role key bypasses Row Level Security and must remain server-side. The migration is not a hosted backend, and no Supabase project or credentials are provisioned by this repository.

## Data model

- `auth.users`: managed identity and password authentication.
- `public.sj_user_backups`: one JSON backup per authenticated user.
- RLS policies require `auth.uid() = user_id` for every read/write/delete.
- The mobile client must use the signed-in user's access token and the public anon key only.

## Release gate

Before enabling sync: verify sign-up, email confirmation settings, sign-in, token refresh, logout, RLS isolation using two test users, offline conflict handling, backup restore, and deletion. Never treat a successful HTTP response alone as proof that the correct account's data was synchronized.


## Core multi-tenant schema (migration 002)

`migrations/002_sj_core_platform.sql` adds the next-stage schema for profiles, organizations/memberships, vehicles, service records, reminders, inspections, diagnostic sessions/DTC events, technical-document metadata, devices and server-owned billing/entitlement records.

Important boundaries:
- This migration is not automatically deployed by GitHub and does not create a Supabase project.
- Run it only in an owner-controlled staging project after reviewing the SQL.
- Test with at least two users in separate organizations and verify RLS isolation before connecting production clients.
- Payment provider events, subscriptions, entitlements and audit data must be written by a trusted backend/service role; app clients cannot grant themselves VIP.
- VIN and plate values are represented as ciphertext plus an optional keyed HMAC lookup value. Never insert plaintext identifiers or use an unkeyed hash for VIN lookup.
- Technical-document metadata does not grant copyright or redistribution permission.
- The organization creation RPC creates the organization and its initial owner membership atomically.

The migration has static repository tests. Static tests are not a substitute for executing the migration against a real Supabase/PostgreSQL staging project.


### PostgreSQL integration test

The repository workflow `.github/workflows/backend-integration.yml` runs migrations 001 and 002 against the PostgreSQL 16 service preinstalled on the GitHub-hosted Ubuntu runner. It executes a two-user test that verifies organization/vehicle isolation, denial of client-side entitlement/payment-event writes, and retention of diagnostic-session history when a vehicle row is deleted.

A green workflow proves the migration and tested RLS behavior against PostgreSQL 16 in CI. It does not provision or deploy your Supabase project, configure production secrets, or replace a separate production-environment review.


### Versioned API contract

`openapi/sj-platform-v1.yaml` describes the planned v1 API domains for identity, organizations, vehicles, maintenance, diagnostic session metadata, documents, devices and billing. It is explicitly marked `planned-contract-only`: no production REST server routes should be assumed to exist. The contract test validates its structure and preserves the rule that diagnostic-session APIs store metadata/findings and never act as a remote ECU command channel.


## Automatic multi-device backup synchronization

The shared application code now contains an offline-first backup synchronizer in `app/sj-cloud-sync.js` and a Supabase client in `app/app.js`. It synchronizes the core vehicle records and histories (vehicles, service entries, reminders, inspections, fuel, workshop records and timestamped diagnostic sessions). It does not synchronize the IndexedDB technical-document library or its PDF/image attachments.

When the app is open, signed in and online, it schedules a sync shortly after a local save and polls for remote changes approximately every 25 seconds. The browser/app must be active for this polling; this is not a guaranteed background daemon while iOS/Android suspends the app or the computer sleeps. On resume and network reconnect it requests a sync again.

Conflict behavior is deliberately conservative:
- If only this device changed since its last common sync, it attempts an atomic compare-and-swap update using the old `updated_at` revision.
- If only the cloud changed, it downloads the cloud copy to the device.
- If both sides changed, the remote row vanished, or the compare-and-swap lost a race, the synchronizer reports a conflict and does not silently overwrite either side.
- The first device creates the initial row; a fresh device with no local records downloads the existing row. A new device with non-empty local records and an existing cloud row must be reconciled explicitly.

Migration 003 is required because the database, not the client clock, must advance the row's revision timestamp on every update. The client stores a per-account sync baseline locally and re-establishes it after a successful pull/push.

### Privacy and operational limitations

- This feature stores the JSON backup payload in the owner-controlled Supabase project. HTTPS protects transport and Supabase RLS limits row access to the authenticated user, but the current JSON payload is **not end-to-end encrypted by the app**. Do not place highly sensitive information in it until a separate encryption/key-recovery design is implemented and audited.
- A Supabase project is not provisioned by this repository. No sync operation can succeed until the owner creates/configures that service and applies migrations 001 and 003. CI schema tests do not deploy production infrastructure.
- The public anon key is designed for client use with RLS; the service-role key bypasses RLS and must never be embedded in the application, committed to Git or shared in chat.
- A successful response from PostgREST is not alone proof of a user's multi-device sync. Test with two physical devices and the same account, then deliberately create simultaneous offline changes and verify that the conflict is reported.
- Browser PWA storage is browser-local and is not protected by the same native storage layer as the Android/Electron/iOS shells.
- Diagnostic sessions are stored as sampled generic ELM327 data only. The sync feature does not expand the OBD protocol or make ABS/SRS/TCM diagnostics available.


### Workshop membership invitations (migration 008)

Migration 008 adds owner/admin-controlled team invitations for workshop organizations. Invitations are single-use, expire after a bounded period, store only a SHA-256 token digest, and can be accepted only by a signed-in account whose confirmed email matches the invited address. The owner may invite admins; admins may invite technicians, fleet managers and viewers but cannot grant admin access. Pending invitations can be listed or revoked by authorized administrators. Owners may promote or demote members; admins may change operational roles but cannot grant or alter admin privileges. Membership removals and role changes are written to the server-side audit log. Owners cannot be removed through the ordinary member-removal function; ownership transfer requires a separate audited workflow.

The migration intentionally does not send email. A trusted email-delivery integration must deliver the one-time token returned by the invitation RPC; do not log or persist the raw token. The invitation table has no direct client grants. All membership changes go through narrowly scoped security-definer RPCs and are covered by the PostgreSQL integration workflow.

The migration is code-only until applied to an owner-controlled Supabase project. CI verifies PostgreSQL behavior and idempotent re-application, but does not deploy this migration to production.


### Workshop team management UI (migration 009)

The `workshop-team` page uses the existing signed-in Supabase session and the migration 008 RPCs to create organizations, list the current user's organizations, create/revoke invitations, accept invitations, change member roles and remove members. Organization/member rows are always read through the authenticated PostgREST API; the client never receives a service-role key. Member email addresses are returned only by `sj_list_org_members` to an authenticated owner/admin. Ordinary technicians and viewers cannot enumerate the member directory.

Apply migrations in numeric order through 009. Migration 009 adds the admin-only member directory RPC. CI tests both invitation lifecycle and directory authorization, including denial for a technician. The UI displays the single-use invitation token once and provides a copy action. Automatic email delivery is not configured; an owner must deliver the token securely out-of-band. The app does not persist the raw invitation token.

The UI depends on the existing Account & Cloud configuration: enter the HTTPS Supabase project URL and public anon/publishable key, create or sign in to a confirmed account, then open Workshop & Business → Team & access. Never enter a service-role key. The app cannot connect to a real project until the owner applies migrations 001 through 009 and configures Supabase Auth email confirmation and allowed redirect/site URLs. This code has no production Supabase deployment credentials.
