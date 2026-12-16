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

## Historical 1.4.4 build evidence

The repository's Android debug workflow for build #247 completed successfully. The downloaded artifact was inspected:
- Application ID: `com.sj.maintenance`.
- Version: `1.4.4`.
- Version code: `9`.
- APK SHA-256: `24e45db41eb4a777200f2372cf00e776cc64eed83e74c255e27f00d07a8ced61`.
- Signing: runner-generated Android debug certificate.
- `stable_owner_signing=false`.

This is a successful development build, not a production-signed release. Do not install it over an installation signed by another key. Owner-controlled keystore setup and signature verification are required before update-safe production distribution.


## Current 1.4.5 development build evidence

The Android debug workflow Build #281 completed successfully:
- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49903280531
- Artifact ID: `17049340441`.
- Application ID: `com.sj.maintenance`.
- Version: `1.4.5`.
- Version code: `10`.
- APK SHA-256: `cbaeb198bfde7fa5cfbc046eb70d560f060008a6c9c08b9c95e4f734626f7404`.
- Signing certificate SHA-256: `a118e0066427ad6e585d379ceed4e96e42a9de1725bc00b5419cb350c9e6d133`.
- `stable_owner_signing=false`; the APK is signed with a runner-generated Android Debug certificate.

The certificate is verified as an APK signature, but it is not the owner's persistent release identity. Do not treat this artifact as update-safe over an installation signed with another key. Owner-controlled keystore secrets and a release-signed build remain required.

## Current web PWA evidence

- Workflow #8: https://github.com/sheri211/sj-maintenance/actions/runs/49903595897
- Artifact ID: `17049085186`.
- Archive SHA-256: `1920b471c071da5e0b7dc58666f897a85c29f2720e765eadc59099b49e016a1c`.
- PWA manifest, app-shell Service Worker, JavaScript syntax, ZIP assembly and upload passed CI.
- This is a browser-local/offline app shell, not a production cloud app or native VCI client.

## Current backend schema evidence

- PostgreSQL workflow #24: https://github.com/sheri211/sj-maintenance/actions/runs/49903595910
- PostgreSQL 16 executed migrations 001 and 002, reapplied migration 002, ran static policy tests and passed two-user tenant isolation/billing-boundary/diagnostic-history tests.
- This is CI validation only. Production Supabase deployment, API routes, live user authentication, cloud sync and payment webhooks are not complete.


## Latest Android development build — 1.4.5 / Build #287

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49905069010
- Artifact ID: `17048079816`.
- SHA-256 of extracted APK: `ab73dfe8ceb350c279197b1c3338688fa906b728d2b6e03b210fda5337cbafd8`.
- Signing certificate SHA-256: `3f4bb36a131fd0f7f6511ffccf0dddd29dffce339845d5e90ed1cecc523055de`.
- `stable_owner_signing=false`; the build uses a runner-generated Debug signing certificate.
- The APK includes the current WebView hardening and Content Security Policy. The app source file SHAs in Build #287 match those on the current development branch.

## Latest PWA build — workflow #19

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49905862668
- Artifact ID: `17049211650`.
- GitHub artifact digest: `sha256:ab70010974730a7c23cfd02605a0b7de554bf6839240393e19d6c89c96cff7d4`.
- Extracted PWA ZIP SHA-256: `8519a8816def1577e79b8ad1988740e063ac5633b613d9e7e84fd5349616f69d`.

## Latest backend integration — workflow #32

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49905862620
- PostgreSQL 16 migration application/re-application and RLS/billing-boundary/diagnostic-history tests completed successfully.

## Security automation status

- CodeQL workflow configured for Java/Kotlin, JavaScript/TypeScript and Python. Latest run #20 is pending/in progress; earlier Java/Kotlin analysis failures were due to missing generated Android assets and are not represented as a successful scan.
- Dependabot weekly updates configured for Gradle and GitHub Actions.
- Dependency Review is skipped until GitHub Dependency Graph is enabled and repository variable `SJ_ENABLE_DEPENDENCY_REVIEW=true` is configured.


## Latest Android development build — 1.4.5 / Build #288

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49906440822
- Artifact ID: `17048473076`.
- SHA-256 of extracted APK: `e4b3b0feab1362e6d1aa20a0d9cca44b745209db460a4c55d6325ecdc382a1ec`.
- Signing certificate SHA-256: `afdf67b7e80c9b4c21fdde298e9d2fa27ef94a45e33f06d701cc2a49a522d9c8`.
- `stable_owner_signing=false`; runner-generated Debug signing is not a persistent owner release identity.
- This build includes WebView file-origin restrictions, mixed-content blocking, release debugging controls and the application Content Security Policy.

## Latest Web PWA — workflow #21

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49906449772
- Artifact ID: `17050051792`.
- GitHub artifact digest: `sha256:c6925995b2904b5b7a27b8a4f781a652bec6aff067c3b9356429d0ef4ee76ac7`.
- Extracted PWA ZIP SHA-256: `1374a80d924f6f3ae877a677c8de238fbef5683a28731cace8c2c480dd1668f2`.

## Latest backend and static security checks

- PostgreSQL workflow #34: https://github.com/sheri211/sj-maintenance/actions/runs/49906449827 — migrations, idempotency, RLS and billing boundaries passed.
- CodeQL #25: https://github.com/sheri211/sj-maintenance/actions/runs/49906449653 — Java/Kotlin, JavaScript/TypeScript and Python analysis completed successfully.
- Dependency Review #8 was skipped because the repository Dependency Graph feature is not enabled; enable Dependency Graph and set `SJ_ENABLE_DEPENDENCY_REVIEW=true` to activate it.
