# Cloud account and synchronization setup

The Android app is local-first. This repository now includes a Supabase/Postgres schema with Row Level Security so each authenticated account can access only its own backup row.

## Required external setup

1. Create a Supabase project in an account controlled by the product owner.
2. Run `migrations/001_sj_user_backups.sql` in the Supabase SQL editor.
3. Configure the Android app with that project's HTTPS URL and public anon/publishable key.
4. Implement and verify the client auth/session flow before enabling sync in a production build.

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
