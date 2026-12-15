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
