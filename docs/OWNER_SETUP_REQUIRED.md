# SJ Maintenance — Owner Setup Required

This document lists the owner-controlled services and credentials that are still needed. It intentionally contains no secret values.

## A. Android permanent signing key

The current Preview APK is signed with a runner-generated Android Debug certificate. It can be installed for testing, but it is not a stable owner-controlled update identity.

### Create the keystore on Windows

Run this in PowerShell on a trusted Windows machine with JDK `keytool` available:

```powershell
$KeystorePath = Join-Path $env:USERPROFILE "sj-maintenance-owner.jks"

if (Test-Path $KeystorePath) {
    throw "Keystore already exists. Do not overwrite it; choose a new path or verify the existing key."
}

keytool -genkeypair -v -storetype JKS -keystore $KeystorePath -alias sj-maintenance -keyalg RSA -keysize 3072 -validity 10000

if ($LASTEXITCODE -ne 0) {
    throw "Keystore creation failed. Do not continue."
}

$KeystoreBase64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($KeystorePath))
Set-Clipboard -Value $KeystoreBase64
Write-Host "Keystore created at $KeystorePath"
Write-Host "Base64 value copied to clipboard. Add it directly to GitHub Actions secret ANDROID_KEYSTORE_BASE64."
```

During key generation, use a strong unique keystore password and key password. Record the alias `sj-maintenance`. Keep the original `.jks` file and both passwords in a secure offline backup. Loss of this key prevents update-compatible releases under the same Android signing identity.

### Add these GitHub Actions repository secrets

Open the repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 text copied by the PowerShell command |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | `sj-maintenance` |
| `ANDROID_KEY_PASSWORD` | Password for the key entry |

Do not place these values in Git, an issue/PR comment, a screenshot or this chat. The production tag workflow requires all four secrets and fails closed if any are missing.

**Existing installation warning:** a device copy signed with a different Debug certificate cannot be updated in place by the owner-signed APK. Export/backup its data and verify restore before any uninstall/reinstall. Do not uninstall the existing app merely to test signing.

## B. Real reminder email and browser Push

The Supabase project and worker exist, but real provider delivery is disabled until the owner supplies the following:

1. A domain owned by SJ Maintenance.
2. A verified Resend sending domain with its exact DKIM/SPF DNS records published.
3. A real support/privacy email address on that domain for the VAPID contact.
4. The actual HTTPS app origin where the PWA is hosted.

In **Supabase Dashboard → Project Settings → Edge Functions → Secrets**, configure:

| Secret | Required value |
|---|---|
| `RESEND_API_KEY` | Resend Sending API key restricted to the verified domain |
| `SJ_EMAIL_FROM` | Verified sender, e.g. `SJ Maintenance <reminders@your-domain>` |
| `SJ_APP_ORIGIN` | Exact HTTPS origin only; no path or trailing route |
| `VAPID_SUBJECT` | Real `mailto:` support/privacy contact or HTTPS contact URL |
| `SJ_APP_URL` | Canonical HTTPS app URL used by the organization invitation email function |

`SJ_APP_ORIGIN` is used by reminder links; `SJ_APP_URL` is used by organization invitation delivery. They are separate configuration names. Supabase supplies its own project URL and standard function keys; do not copy service-role credentials into the browser or chat.

After configuration, verify a real invitation email and a real opt-in reminder/Push on an owned test account and device. Provider acceptance must not be confused with inbox delivery or user receipt.

## C. Windows, macOS and iOS distribution

These are not ready for credential upload yet.

- **Windows:** a trusted Authenticode code-signing certificate (PFX) and its password are needed. The current workflow logs explicitly confirm that signing is skipped. The signing environment must be wired and verified before uploading the certificate.
- **macOS:** a Developer ID Application certificate, secure private-key export, Apple Team ID, Apple ID and app-specific password are required for signing and notarization. The current builder config uses ad-hoc identity (`identity: "-"`) and the CI log confirms notarization was skipped. The build configuration and entitlements must be updated before credentials are added.
- **iOS:** Apple Developer Program access, distribution certificate and provisioning profile are required. The current IPA is explicitly unsigned. A dedicated signed iOS workflow must be implemented and verified before uploading credentials.

Do not purchase certificates or paste certificate/password material into chat until the matching workflow and signing configuration have been reviewed.

## D. Physical vehicle and adapter validation

For real OBD/Bluetooth validation, provide the exact vehicle make, model, model year and the adapter manufacturer/model. A generic Bluetooth head unit is not proof of ECU diagnostic access. BLE transport must not be enabled by guessing UUIDs or writing undocumented adapter commands.

## What is already connected

- GitHub repository access is available for branch, workflow, artifact and PR work.
- The SJ Maintenance Supabase project is connected and its migrations are applied.
- No additional ChatGPT connector is needed for the next credential-setup stage.

The owner must add credentials directly to GitHub/Supabase settings. Never send private credentials, API keys, keystore bytes, PFX/P12 files or passwords in this conversation.
