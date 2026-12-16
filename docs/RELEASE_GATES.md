# SJ Maintenance — Release Gates

A release must not be called production-ready until every applicable gate passes.

## Gate A — Source and licensing
- Every shipped dataset has a reviewed license and attribution.
- Commercial storage/display/redistribution rights are confirmed.
- OEM documents/media are not bundled without permission.
- Provenance and vehicle applicability are retained.
- Unverified/conflicting records are quarantined.

## Gate B — Build integrity
- Clean checkout builds reproducibly.
- Version name/code and package ID are consistent.
- Application packages are signed with owner-controlled production key.
- Signing certificate fingerprint matches the documented owner key.
- SHA-256 and signed release manifest are published.
- SBOM and dependency scan are retained.
- No production secrets are embedded.

## Gate C — Data safety
- Upgrade migrations pass.
- Existing records survive update.
- Backup and restore work on a separate device/environment.
- Encrypted storage recovery behavior is tested.
- Malformed and oversized backup files are rejected safely.

## Gate D — Diagnostic capability
- Capability matrix identifies exact tested VCI/firmware/platform/vehicle/ECU.
- Protocol tests pass.
- Timeout, malformed response and disconnect tests pass.
- Hardware-in-loop and vehicle-in-loop tests are retained.
- State-changing operations require preconditions and user authorization.
- Programming workflows have a verified recovery procedure.
- Unsupported features are hidden or clearly unavailable.

## Gate E — Backend and tenancy
- Production infrastructure is owner-controlled.
- Authentication and recovery flows are tested.
- Authorization and tenant-isolation tests pass.
- RLS/database policies are verified with multiple users and tenants.
- Sync conflict behavior is documented and tested.
- Backups, restore and deletion are tested.
- Monitoring and incident response are enabled.

## Gate F — Billing and VIP
- Merchant/provider onboarding is complete.
- Hosted checkout or equivalent secure flow is used.
- Signed webhooks are verified server-side.
- Idempotency and replay protection pass tests.
- Amount, currency, order and provider reference are validated.
- Renewal, expiry, cancellation, refund and chargeback are tested.
- Client-side modification cannot grant VIP.
- Regional legal, tax and app-store rules are reviewed.

## Gate G — Security and privacy
- Threat model is reviewed.
- No unresolved critical/high issue without formally accepted mitigation.
- External penetration test is completed for production scope.
- Privacy notice, terms, retention and deletion processes exist.
- Key custody and rotation are documented.
- Audit logs and security monitoring are active.

## Gate H — Platform support
- Each claimed OS version is installed and tested.
- Hardware-specific features are verified on each supported platform.
- Accessibility, localization and RTL/LTR are tested.
- App update and rollback behavior is verified.
- Platform-specific distribution requirements are met.

## Gate I — Operations
- Support process and escalation ownership exist.
- Status monitoring and alerting are active.
- RTO/RPO are defined and recovery drill passed.
- Release notes and known issues are published.
- Staged rollout and rollback are ready.

## Current 1.4.4 build evidence

The repository's Android debug workflow for build #247 completed successfully. The downloaded artifact was inspected:
- Application ID: `com.sj.maintenance`.
- Version: `1.4.4`.
- Version code: `9`.
- APK SHA-256: `24e45db41eb4a777200f2372cf00e776cc64eed83e74c255e27f00d07a8ced61`.
- Signing: runner-generated Android debug certificate.
- `stable_owner_signing=false`.

This is a successful development build, not a production-signed release. Do not install it over an installation signed by another key. Owner-controlled keystore setup and signature verification are required before update-safe production distribution.
