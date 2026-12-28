# SJ Maintenance — Implementation Roadmap

**Rule:** This is a dependency-ordered delivery plan, not a promise that all modules already exist. Work advances only when the previous gate has reproducible evidence.

## Workstream 0 — Repository and product control

Deliverables:
- Master product specification.
- Architecture decisions.
- Capability matrix.
- Security baseline.
- Data source/license register.
- Release gates.
- Branch protection and review strategy.
- Reproducible build and artifact checksums.

Exit criteria:
- The scope and current state are unambiguous.
- Main is protected from unreviewed changes.
- Every requirement maps to a module, test and owner.

## Workstream 1 — Existing Android baseline hardening

Tasks:
- Audit all Android bridge methods and JavaScript interfaces.
- Review WebView navigation origin restrictions and local asset loading.
- Review executor/thread ownership and callback safety.
- Review Bluetooth permission and pairing behavior on supported Android versions.
- Validate OBD command framing, adapter timeouts and malformed-response handling.
- Add integration tests for data migrations and old backups.
- Validate data export/restore and recovery.
- Verify icon resource and package metadata.
- Add signed release build using owner-controlled key.
- Document exact installation/update migration behavior.

Exit criteria:
- Debug and release builds are reproducible.
- Release signature is stable and owner-controlled.
- No unresolved critical/high security issue in the scoped review.
- Data backup and restore tests pass.
- Hardware tests explicitly state tested adapters and vehicles.

## Workstream 2 — Domain model and API contracts

Tasks:
- Define normalized vehicle identity/configuration model.
- Define vehicle ownership and organization tenancy.
- Define service, inspection, reminder and attachment entities.
- Define diagnostic session, ECU, DTC event and PID sample model.
- Define technical document, source, license and applicability model.
- Define payment, order, subscription and entitlement model.
- Version OpenAPI contracts and error envelope.
- Define idempotency, pagination, rate limits and audit events.

Exit criteria:
- Schema migrations are reviewed.
- Contract tests run in CI.
- Tenant isolation tests pass.
- Import/export migration path is proven.

## Workstream 3 — Production backend and cloud sync

Tasks:
- Provision owner-controlled staging and production infrastructure.
- Configure managed identity provider or secure authentication.
- Implement account, organization and device management.
- Implement owner-scoped data APIs.
- Implement conflict-aware synchronization.
- Implement encrypted object storage for attachments.
- Configure RLS/authorization and tenant-isolation tests.
- Implement backup, restore, retention and deletion.
- Add rate limiting, monitoring and audit events.

Exit criteria:
- Two-user and two-tenant isolation tests pass.
- Offline edits sync without silent overwrite.
- Backup restore is tested from a separate environment.
- No service-role credentials exist in client code.

## Workstream 4 — Global vehicle-data platform

Tasks:
- Build source registry and license policy.
- Normalize existing open datasets while preserving license boundaries.
- Add market and model-year applicability.
- Add data quality reports and coverage matrix.
- Implement source pin refresh and candidate PR automation.
- Add data package manifests, signature and rollback.
- Onboard commercial/OEM sources only after signed license review.

Exit criteria:
- Every distributed dataset has license and attribution.
- Data package is reproducible and integrity-checked.
- Coverage is measured at configuration-level, not brand-name-level.
- Unverified records are quarantined.

## Workstream 5 — Diagnostic engine and hardware

Tasks:
- Extract a UI-independent diagnostic domain model.
- Define adapter interface and transport abstraction.
- Stabilize generic OBD-II ELM327 support.
- Add protocol conformance fixtures.
- Build hardware compatibility registry.
- Add session recording/replay and trace redaction.
- Implement ISO-TP and UDS as independently tested layers.
- Evaluate CAN FD, DoIP and J2534 adapters.
- Add vehicle/ECU coverage tests and hardware-in-loop rig.
- Add special functions only after OEM procedure and recovery review.

Exit criteria:
- Each declared capability has a tested compatibility tuple.
- Connection loss, timeout and malformed frames are handled.
- State-changing and programming operations are separately authorized.
- No unsupported module is shown as supported.

## Workstream 6 — Technical library and AI

Tasks:
- Implement provenance-aware technical document catalog.
- Add license-aware document import and retention.
- Add source-scoped search and applicability filters.
- Build retrieval with citations and revision awareness.
- Create evaluation corpus for diagnostic explanations.
- Test hallucination, configuration mismatch and conflicting sources.
- Separate recommendation from command execution.

Exit criteria:
- All technical claims link to source evidence or are clearly marked unknown.
- AI evaluation thresholds are defined and measured.
- No autonomous safety-critical ECU write path exists.

## Workstream 7 — Workshop, fleet and marketplace

Tasks:
- Customer, vehicle and work-order workflows.
- Estimates, labor, parts and invoices.
- Inventory and supplier records.
- Workshop roles and branch tenancy.
- Fleet/driver/maintenance workflows.
- Marketplace seller/product/availability model.
- Consumer, refund and dispute handling.

Exit criteria:
- Financial calculations and invoices are tested.
- Tenant separation and audit history work.
- Marketplace legal and payment responsibilities are documented.

## Workstream 8 — VIP billing and enterprise

Tasks:
- Plan/product/price catalog.
- Provider onboarding and hosted checkout.
- Signed webhook verification.
- Billing ledger and reconciliation.
- Entitlement state machine.
- Trial, renewal, expiry, cancellation and refund.
- Device/session limits and transfer rules.
- Admin console and support workflow.
- Regional tax/store policy review.

Exit criteria:
- Payment lifecycle tests pass against provider sandbox.
- Duplicate/replayed webhook cannot duplicate entitlement.
- Refund and chargeback revoke or adjust access correctly.
- Client cannot grant VIP by local modification.

## Workstream 9 — Cross-platform clients

Tasks:
- Prototype shared contracts and domain package.
- Build Android vertical slice.
- Build iOS vehicle/account slice.
- Build Windows hardware/diagnostic slice.
- Build macOS/Linux application shell.
- Build responsive web/PWA.
- Implement per-platform permissions, secure storage and update strategy.
- Run automated UI and device test matrix.

Exit criteria:
- Feature coverage per platform is published.
- Hardware limitations are transparent.
- Data sync and account permissions are consistent.
- Installation and updates work on supported OS versions.

## Workstream 10 — Production readiness and launch

Tasks:
- External penetration test.
- Privacy and legal review.
- Data licensing audit.
- Hardware test report.
- Disaster recovery drill.
- Store review and signed builds.
- Monitoring/alert runbooks.
- Support and incident response.
- Release candidate and staged rollout.

Exit criteria:
- All gates in RELEASE_GATES.md pass.
- No critical/high issue remains without accepted mitigation.
- Release notes and support documentation are published.
- Rollback and customer communications are tested.

## Priority order

P0: protect user data, signing, repository, CI and capability truthfulness.  
P1: domain contracts, secure backend, source/licensing pipeline and stable generic diagnostics.  
P2: UDS/VCI and licensed technical data.  
P3: AI, workshop/fleet, VIP billing and cross-platform rollout.  
P4: marketplace, expert network, academy and broader global expansion.

## External dependencies

The following cannot be responsibly completed by code changes alone:
- Owner-controlled payment provider accounts and merchant onboarding.
- Production hosting account, DNS and billing.
- Apple/Google developer accounts and store enrollment.
- Private signing keystore and recovery custody.
- OEM/licensed technical-data contracts.
- Physical vehicles and supported diagnostic hardware for validation.
- Independent security and legal reviews.
