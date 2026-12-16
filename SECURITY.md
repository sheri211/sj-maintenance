# Security Policy — SJ Maintenance

## Supported development line

Security reports should identify the exact app version, platform, branch/commit, and affected component.

The current development line is maintained in the public repository:
https://github.com/sheri211/sj-maintenance

The development APK and PWA artifacts are not production releases. Do not send customer records, VINs, license plates, access tokens, private keys or payment data in a vulnerability report.

## Reporting a vulnerability

Please do not publish exploitable details in a public GitHub issue.

Use GitHub's **Report a vulnerability / Private vulnerability reporting** feature on the repository's Security tab when it is enabled. If private reporting is unavailable, contact the repository owner through the GitHub profile and request a private disclosure channel before sending technical details.

A useful report includes:
- Affected version and commit.
- Platform, OS version and relevant hardware.
- Minimal reproduction steps.
- Impact and security boundary affected.
- Logs with secrets, VINs, plates and personal data removed.
- A suggested mitigation, if known.

## Scope and handling

- Do not access or modify another user's account, vehicle, data or payment.
- Do not run scans or tests against production systems without explicit authorization.
- Do not attempt ECU writes, programming, safety-system actuation or vehicle operation as part of vulnerability research.
- The project maintainers will triage reports, reproduce them in an authorized test environment and coordinate a fix and disclosure timeline.
- No response-time or remediation SLA is promised until a supported commercial service is established.

## Current limitations

The current project is a development product. It has not completed an independent penetration test or production security audit. An automated CodeQL or dependency-review result is not a security certification.
