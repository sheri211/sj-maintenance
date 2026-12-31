# SJ Maintenance — Global Commercialization Plan

**Status:** Approved product direction; engineering execution plan  
**Decision date:** 2026-12-31  
**Target market:** Global  
**Revenue model:** Subscription (monthly/yearly) plus a separately defined lifetime-purchase offer  
**Deployment model:** Offline-first clients with optional secure cloud synchronization  
**Initial customer segments:** Vehicle owners and workshops  
**Repository baseline:** `feature/automotive-ai-core`; Preview 299 is the current published preview baseline.

This document records the owner's decisions and turns them into staged engineering gates. It does not claim that planned services, licenses, hardware validation, or production infrastructure already exist.

## 1. Product decisions

| Decision | Approved direction | Engineering consequence |
|---|---|---|
| Market | Global | Market-aware vehicle identity, localization, units, privacy, tax/payment and data-source boundaries. Do not treat U.S.-only public data as global coverage. |
| Revenue | Monthly/yearly subscription and lifetime purchase | Server-authoritative entitlements; clear feature/term definitions; payment reconciliation; lifetime access must define exactly which features and updates are included. |
| Infrastructure | Offline-first plus cloud | Local app remains useful without network; sync is optional, conflict-aware, recoverable and protected; no service-role secrets in clients. |
| Customers | Owners and workshops | Separate personal garage and organization/workshop domains, roles, permissions, tenant isolation and workflows. Deliver in vertical slices rather than one large launch. |

## 2. Commercial product boundaries

### Owner product
- Local vehicle garage, service history, reminders, inspections, fuel and expense records, export/restore.
- Clearly scoped VIN/public-source information and generic OBD capabilities.
- Optional account and multi-device sync after production security and recovery gates pass.
- Consumer subscription/lifetime entitlements only after server-side billing is implemented.

### Workshop product
- Organization/workshop tenancy, customer and vehicle records, work orders, estimates, labor/parts, invoices and reporting.
- Explicit customer authorization and auditable access to customer vehicles.
- Multi-user collaboration only after tenant isolation, role tests, audit history and conflict behavior are proven.
- Accounting, tax and invoice compliance must be localized and reviewed for each launch market; do not market the app as certified accounting software without that work.

### Diagnostic and AI boundary
- Generic OBD-II remains distinct from manufacturer-specific diagnostics.
- Every advertised protocol requires a compatibility record for platform, adapter/firmware, vehicle, model year/market and ECU, with test evidence.
- AI output must preserve provenance, applicability and uncertainty. It must not invent OEM specifications or initiate safety-critical ECU writes.
- No universal ABS/SRS/TCM, UDS, CAN-FD, DoIP, J2534, coding or programming claim without implementation, licensing and validation evidence.

## 3. Delivery sequence and exit gates

### Gate A — Repository truth and release baseline
1. Reconcile stale project documentation with Preview 299 and current feature head.
2. Review PR #12 divergence and changed-file conflicts without merging, rebasing or force-pushing.
3. Run the current full CI matrix and inspect the latest test, security and visual QA artifacts.
4. Maintain a capability register separating implemented, CI-tested, hardware-tested, licensed and released states.

**Exit:** current branch/head, release assets, test evidence, open risks and main-branch divergence are documented accurately.

### Gate B — Core product quality
1. Audit owner garage, service records, reminders, inspections, backup/restore and migrations.
2. Audit workshop customers, work orders, inventory, estimates, invoices and financial calculations.
3. Add regression tests for data integrity, offline behavior, import/export, authorization and accessibility.
4. Complete responsive UI review for supported screen sizes and RTL/LTR locales.

**Exit:** critical workflows have repeatable automated tests and documented manual acceptance steps; no silent data loss or false success states.

### Gate C — Production identity, cloud and privacy
1. Choose and provision owner-controlled staging and production services.
2. Review authentication, session/device revocation, tenant isolation and least privilege.
3. Design and implement end-to-end encryption for cloud backup payloads, including key recovery and device enrollment; do not describe transport encryption/RLS as E2EE.
4. Test offline edits, single-sided changes, simultaneous conflicts, account deletion, export, backup restoration and disaster recovery on real devices.
5. Add monitoring, rate limits, abuse controls, retention and incident procedures.

**Exit:** two-user/two-tenant isolation and two-device sync tests pass in staging; restore and deletion are independently verified; no privileged server secret is shipped to clients.

### Gate D — Global data and legal rights
1. Inventory every bundled dataset, source URL, license, attribution and commercial redistribution permission.
2. Separate public/official, open, community, licensed-provider and unverified records.
3. Build market/configuration coverage reporting; do not equate make/model lookup with VIN-specific fitment.
4. Evaluate TecDoc, HaynesPro, Autodata and OEM portals only through official documentation, commercial terms and approved credentials.
5. Review privacy notices, terms, consumer cancellation/refund, workshop data processing, intellectual property, app-store rules and regional tax obligations with qualified advisers for target markets.

**Exit:** every distributed dataset has documented commercial rights and provenance; launch markets and excluded coverage are explicit; legal review is recorded.

### Gate E — Hardware and diagnostic validation
1. Obtain representative ELM327-compatible adapter(s) and named test vehicles.
2. Validate Android pairing, supported generic PIDs, DTC reads, freeze-frame handling, timeouts, disconnects and malformed responses.
3. Record exact adapter model/firmware, phone/OS, vehicle/market/year/engine and pass/fail evidence.
4. Keep unsupported commands read-only/blocked; do not add write functions until a separate safety, authorization and recovery programme exists.

**Exit:** published support matrix is backed by physical test records. Mock tests and CI builds alone do not satisfy this gate.

### Gate F — Billing and entitlements
1. Select payment providers and merchant account(s) appropriate to the approved launch markets.
2. Define monthly, yearly and lifetime SKU terms, included features, renewal, cancellation, refunds, chargebacks, taxes and support obligations.
3. Implement hosted checkout/provider SDK, signed webhook verification, idempotency, billing ledger and reconciliation.
4. Enforce entitlements on trusted server paths; client-side flags cannot grant paid access.
5. Test duplicate/replayed webhooks, failed renewals, refunds, cancellation, expiry and account/device changes.

**Exit:** provider sandbox lifecycle tests pass and production merchant onboarding/legal review is complete.

### Gate G — Signing, release and operations
1. Establish persistent owner-controlled Android signing and protected CI secrets.
2. Establish Windows code-signing, Apple signing/notarization and platform store accounts as applicable.
3. Verify artifact signatures, checksums, upgrade paths and backup-before-migration instructions.
4. Complete independent security/privacy review, dependency review, accessibility/localization checks and release rollback plan.
5. Publish a stable release only after all applicable gates are signed off.

**Exit:** stable artifacts are signed by the correct owner identity, reproducibly built, upgrade-tested and supported by release notes and operational contacts.

## 4. Owner-supplied dependencies

The owner is responsible for decisions, accounts, contracts, payments and physical access that cannot be created legitimately by engineering:

- Permanent Android signing keystore and secure offline backup.
- Windows code-signing certificate and Apple Developer account/certificates if those platforms are to be distributed under the SJ identity.
- Owner-controlled cloud project, domain and production billing account.
- Commercial data-provider/OEM contracts and permission to redistribute or display the licensed content.
- Physical OBD adapter(s), test vehicle access and consent for testing.
- Business identity, target launch countries, customer-support contact and legal/accounting review.
- Final approval of public prices, lifetime terms, privacy/terms, refunds and launch.

Secrets, signing keys and provider credentials must be entered directly into the relevant provider or protected GitHub secret settings; never paste them into source code, issues or chat.

## 5. Engineering-owned work

Engineering owns repository audit, architecture and schema design, application code, automated tests, CI, security hardening, data provenance controls, UI/UX implementation, documentation, release automation and technical integration of owner-provisioned services. Engineering must report blockers rather than simulate unavailable external services or claim unverified capability.

## 6. Current known blockers at Preview 299

- Android preview APK uses a temporary debug signing identity; stable owner signing is not configured.
- iOS IPA is unsigned; Windows signing and macOS notarization are not established.
- No production cloud deployment or end-to-end encrypted cloud backup has been verified.
- Workshop functionality is currently device/local scope; production multi-user collaboration and tenant service are not established.
- No production payment/entitlement service is implemented.
- No commercial OEM repair-data license or complete global repair corpus is verified.
- Physical ELM327/vehicle validation is pending; advanced manufacturer-specific protocols and service functions are not released.
- Independent security, privacy, legal and license reviews remain required.
- PR #12 is open, unmerged and divergent from `main`; it must be reconciled deliberately before promotion.

## 7. Operating rules

- Do not merge PR #12, rebase, force-push, publish a Stable release, incur paid services, accept provider terms or create paid subscriptions without explicit owner approval.
- Use feature branches and normal fast-forward commits; preserve existing owner work.
- Every engineering increment must include changed paths, commit SHA, tests actually run, test results, known failures and owner actions required.
- Never claim production-ready, globally compatible, OEM-verified, E2E-encrypted, signed or commercially licensed without the corresponding evidence.
