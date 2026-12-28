# SJ Maintenance — Security Baseline

## Scope

Threat-model Android WebView/native bridge, future iOS/desktop/web clients, API, database, payment webhooks, data-ingestion automation, release pipeline, update packages and vehicle interfaces.

## Security principles

- Least privilege and default deny.
- Server-side authorization for every protected resource.
- Tenant isolation at API and database layers.
- No production secret in source, build artifact or client bundle.
- Minimize and redact personal/vehicle identifiers.
- Encrypt sensitive local data and network traffic.
- Signed, verifiable application and data packages.
- Reproducible release evidence.
- Audited state-changing diagnostic operations.
- Explicit user consent for data sharing and remote access.

## Immediate review of current Android baseline

Review and test:
1. WebView JavaScript interface exposure and callable bridge methods.
2. Allowed navigation origins and external URL handling.
3. WebView file access, content URI and chooser permissions.
4. Android exported components and manifest permissions.
5. Bluetooth runtime permission flow and paired-device handling.
6. Socket lifecycle, timeouts, frame parsing and executor cancellation.
7. Native-to-JavaScript callback origin and thread behavior.
8. Keystore key generation, encryption versioning and corruption recovery.
9. Backup export contents, file-size checks and sensitive-data exposure.
10. Release signing, keystore custody and update compatibility.

## Backend controls

- Authentication and MFA/passkey strategy.
- Authorization tests for every endpoint.
- Tenant-scoped queries and database policies.
- Input/schema validation.
- Rate limits and abuse monitoring.
- Secure session/token lifecycle.
- Secrets manager and key rotation.
- Database backups and restore drills.
- Audit events with redaction.
- Dependency pinning and patch policy.
- Security headers and TLS.
- Webhook signature and replay verification.

## Diagnostic safety controls

Classify every operation:
- READ_ONLY.
- STATE_CHANGING.
- SECURITY_AUTHENTICATED.
- PROGRAMMING.

For state-changing operations, require explicit confirmation, exact vehicle/ECU/VCI compatibility, prerequisites, audit log and a known recovery path. For programming, require OEM authorization where applicable, stable power requirements, exact file/target verification and interruption recovery. Disable any flow that does not meet these controls.

## CI/CD controls

- Protected main branch.
- Reviewed pull requests.
- SAST/SCA/secret scanning.
- Dependency and action version review.
- Minimal GitHub Actions permissions.
- Pinned third-party actions where practical.
- Signed release and data manifests.
- SBOM generation.
- Artifact checksum and provenance.
- No debug-key artifact presented as a production update.
- Owner-controlled signing key stored only as protected CI secrets or a dedicated signing service.

## Privacy controls

- Data inventory and lawful-purpose mapping.
- Minimize VIN, plate, location and user identity exposure.
- Encrypt sensitive identifiers where appropriate.
- Avoid raw VIN/plate in logs and analytics.
- Retention/deletion/export policy.
- Consent and revocation.
- Support access approval and audit.
- Tenant isolation tests with separate users and organizations.

## Required security evidence

- Threat model.
- Secure code review.
- Automated scan reports.
- Penetration test report.
- Tenant-isolation tests.
- Backup/restore test.
- Incident response runbook.
- Key rotation/recovery runbook.
- Signed release evidence.
- Vulnerability disclosure process.

Do not claim “unhackable” or “100% secure”. Report test scope, residual risk and remediation status.
