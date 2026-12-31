# Secure workshop invitation email delivery

SJ Maintenance sends organization invitations from the Supabase Edge Function
sj-send-org-invitation. The first provider adapter uses Resend. The browser
never receives the invitation token: the Edge Function creates the invitation
using the signed-in user's JWT, sends the email, and returns only a delivery
receipt. If Resending fails, it attempts to revoke the just-created invitation.

## Required owner-controlled setup

You need:
- A Supabase project that belongs to the SJ Maintenance owner.
- A verified sending domain in Resend.
- A Resend API key with Sending access, restricted to the verified sender domain.
- An HTTPS deployment URL for the SJ Maintenance web app/PWA. Use the same
  canonical URL users should open when accepting invitations.

Do not put provider keys, database passwords, or a Supabase service-role key in
the app, GitHub source, browser storage, or a public CI variable.

### 1. Verify the sending domain in Resend

1. Add the domain in the Resend dashboard.
2. Publish the exact DKIM and SPF/DNS records Resend displays.
3. If the domain already has an SPF record, merge the provider include into the
   existing SPF policy; do not publish multiple SPF records.
4. Configure DMARC for the domain. Start with monitoring (p=none) and move
   to a stricter policy only after reviewing legitimate mail sources.
5. Create a Sending access API key and restrict it to the verified sending domain.
6. Wait until Resend reports the domain as verified.
7. Choose a sender address on that verified domain, for example
   SJ Maintenance <invites@mail.example.com>. Replace the example domain.

### 2. Link the Supabase project

Install the official Supabase CLI, then open PowerShell in the repository root
(SJ-Maintenance) and run:

```powershell
supabase --workdir backend login
supabase --workdir backend link
```

The migration files live in backend/supabase/migrations; the project
configuration is backend/supabase/config.toml.

Before applying migrations, make a Supabase database backup and review the
migration history. Then apply the repository migrations:

```powershell
supabase --workdir backend db push --dry-run --remote

# After checking the target project and migration list:
supabase --workdir backend db push --remote
```

The migration set is numbered 001–010. Do not manually paste a subset or
reorder them. If the project already contains manually applied migrations,
stop and reconcile the migration history before running db push.

### 3. Add Edge Function secrets

In PowerShell, replace the example values with the real values from the owner's
Resend account and production app deployment:

```powershell
supabase --workdir backend secrets set RESEND_API_KEY="re_REPLACE_WITH_REAL_SECRET" SJ_EMAIL_FROM="SJ Maintenance <invites@mail.example.com>" SJ_APP_URL="https://app.example.com/"
```

Supabase supplies SUPABASE_URL and SUPABASE_ANON_KEY to Edge Functions
for the linked project. The function uses the public anon key only together
with the caller's verified user JWT. It does not need or use
SUPABASE_SERVICE_ROLE_KEY.

Never commit the actual values. If a key has ever been pasted into a chat,
issue, source file, screenshot or repository, rotate it before deployment.

### 4. Deploy the function

```powershell
supabase --workdir backend functions deploy sj-send-org-invitation
```

Keep JWT verification enabled. Do not deploy this function with
--no-verify-jwt. The function also resolves the caller through Supabase Auth
and uses the same user JWT for the invitation RPC; it does not elevate the
caller to service-role access.

### 5. Verify the flow

1. Sign in to the deployed app with an owner account whose email is confirmed.
2. Open Workshop → Team & access.
3. Create or select a workshop, then invite an address you control.
4. Confirm the recipient receives the message from the verified sender.
5. Open the invitation link. The token is placed in the URL fragment (not the
   HTTP query string), read by the app, and immediately removed from browser
   history before the acceptance form is shown.
6. Sign in as the exact invited address, confirm that address, and accept.
7. Confirm the member appears with the invited role.
8. Test a revoked/expired invitation and a non-matching account; both must fail.

The database migration 010 also enforces persistent quotas: at most 10
invitations per owner/admin per hour and 50 per organization per hour. The
counters are private to the database and clients cannot modify them.

## Delivery and privacy behavior

- The invitation token is random, single-use, expires according to the existing
  invitation policy, and only its SHA-256 digest is stored in PostgreSQL.
- The raw token exists only in Edge Function memory and in the emailed
  invitation URL fragment. It is not returned in the API response or logged.
- If Resend rejects or times out, the function attempts to revoke the new
  invitation and returns a generic delivery error. Check the invitation list
  before retrying if revocation itself fails.
- Delivery acceptance by Resend means the provider accepted the message; it
  does not guarantee inbox placement or that the recipient opened it.
- Email address, invitation role and delivery metadata are personal data.
  Publish an appropriate privacy notice, configure the required data
  processing terms with the provider, and review applicable GDPR obligations
  before production use.

## Current implementation boundary

This repository includes the Resend adapter, validation, rollback behavior,
database rate limiting, and mocked automated tests. No real email has been
sent by CI. Production delivery is not active until the owner completes the
verified-domain setup, adds secrets, applies migrations and deploys the
function in the owner's Supabase project.
