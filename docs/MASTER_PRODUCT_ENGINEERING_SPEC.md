# SJ Maintenance — Master Product & Engineering Specification

**Product:** SJ Maintenance  
**Brand:** SJ  
**Positioning:** A Complete Automotive Intelligence Ecosystem  
**Document status:** Baseline specification — implementation is staged and capability claims require evidence.  
**Current code baseline:** Android 1.4.5 / versionCode 10 on `feature/deep-vehicle-systems`.

## 1. Product vision

Build a secure, offline-capable and globally extensible automotive platform for vehicle owners, technicians, diagnostic specialists, workshops, fleets, suppliers and enterprise customers.

The product combines four core pillars:

1. Diagnostic Intelligence.
2. Global Vehicle Knowledge.
3. Workshop and Fleet Management.
4. Cloud, VIP and AI Ecosystem.

The goal is not to imitate a diagnostic tool by adding screens. Professional capabilities must be supported by a tested protocol implementation, compatible vehicle interface, vehicle/ECU coverage evidence, appropriate technical data rights and safe operating procedures.

## 2. Non-negotiable product rules

- No fake API, simulated success, placeholder connector or invented vehicle support.
- Every capability has an explicit status: planned, in development, implemented, integration-tested, hardware-tested, commercially licensed, or released.
- A feature is not called supported until its acceptance tests pass for a defined platform, VCI, protocol, vehicle configuration and ECU.
- Every technical record carries provenance, revision, scope, market and license metadata.
- Unknown or conflicting technical data must remain visibly unknown or quarantined.
- Never infer OEM fitment or specifications from a make/model name alone.
- Preserve user data through migrations, upgrades and recovery.
- Keep secrets, signing keys, customer data and production credentials out of Git.
- Sensitive diagnostic write/programming operations require explicit authorization, safe preconditions, session logging and a documented recovery path.
- AI may explain and prioritize evidence; it must not fabricate specifications or autonomously issue safety-critical ECU writes.
- Offline features must remain useful without network access; cloud sync must be explicit, recoverable and conflict-aware.
- Public release requires all release gates in `RELEASE_GATES.md`.

## 3. Product roles and tenancy

### Roles
- Vehicle Owner.
- Technician / Mechanic.
- Diagnostic Specialist.
- Workshop Owner / Manager.
- Fleet Manager.
- Supplier / Marketplace Seller.
- Expert / Instructor.
- Organization Administrator.
- SJ Platform Administrator.
- Support Agent with restricted, audited access.

### Access principles
- Default-deny authorization.
- Role-based access plus resource ownership and organization membership checks.
- A technician may access a vehicle only through an explicit customer/work-order grant.
- Organization data is tenant-isolated.
- Support access is time-limited, purpose-bound and audited.
- Platform operators must not have routine access to unencrypted customer content.

## 4. Product modules

### M01 — SJ Smart Garage
Vehicle profiles, multiple vehicles, VIN identifiers, make/model/trim/generation/year/market, engine and transmission identification, mileage, ownership history, service and repair history, costs, consumables, warranty/insurance documents, reminders, user-entered incident records, photos, secure workshop sharing and multi-device synchronization.

A vehicle identity must be a versioned configuration, not simply a free-text make/model pair. Distinguish model year, production date, market, trim, engine, transmission and ECU applicability.

### M02 — SJ Diagnostic
Generic OBD-II and, as separately validated, manufacturer-specific diagnosis: DTC read/clear, status, freeze frame, supported PIDs, live graphs, recording/replay, readiness, ECU identification, communication state, multi-module scan, diagnostic session log and reports.

Vehicle systems to model include Engine, TCM, ABS/ESC, SRS, BCM, Gateway, HVAC, EPS, TPMS, EPB, ADAS, AWD/4WD, BMS, OBC, instrument cluster, parking, lighting, suspension, steering, body and electric powertrain. Listing a system does not imply support.

Special functions include oil service reset, EPB service, ABS bleed, steering angle calibration, TPMS, battery registration, injector coding, throttle/transmission adaptation, DPF service, actuator tests, basic settings and supported calibrations. Each function requires a vehicle/ECU/VCI compatibility record, prerequisites, risk level, authorization and test evidence.

Advanced work includes UDS services, secure gateway authorization, module configuration and ECU programming only where legal, licensed and technically validated. Programming requires stable power, correct target identification, signed/verified files where applicable, interruption handling and a proven recovery procedure.

### M03 — SJ Protocol Engine
A UI-independent protocol engine with:
- Protocol abstraction and capability negotiation.
- Transport and diagnostic service layers.
- ECU communication/session manager.
- Request/response parsing.
- Timeouts, retries and cancellation policy.
- Connection loss and recovery handling.
- Adapter/firmware capability profiles.
- Trace logging with sensitive-data controls.
- Protocol and schema versioning.

Target standards/technologies: OBD-II, CAN, CAN FD, ISO-TP/DoCAN, UDS/ISO 14229, KWP2000, ISO 9141, SAE J1850 where needed, DoIP/ISO 13400, J2534, LIN and FlexRay where feasible. Physical transports include Bluetooth Classic, BLE, Wi-Fi, USB and Ethernet.

### M04 — SJ Vehicle Database
Identity, manufacturer, brand, model, trim, generation, model year, production date, market, platform/chassis, body, engine, transmission, drivetrain, ECU/module IDs, software/hardware IDs, dimensions, suspension, brakes, electrical topology, EV components and VIN-decoded attributes.

Every configuration must be scoped to market and date range. A VIN decoder result is not automatically a complete build sheet or parts-fitment guarantee.

### M05 — SJ Technical Library
Licensed and provenance-preserving exploded views, diagrams, wiring, connector pinouts, fuse/relay information, ground points, torque specifications, fluids/capacities, timing references, service intervals, repair procedures, special tools, OEM parts/supersessions, TSBs and recall documents.

Interactive features: zoom, layer visibility, component selection, linked part numbers, 3D models and highlighted wiring. No copyrighted manual page, OEM image, logo or diagram may be redistributed without a compatible license or permission.

### M06 — SJ Intelligence
Evidence-grounded diagnostic assistant, DTC and PID interpretation, freeze-frame and multi-fault analysis, symptom-driven test plans, source-linked repair guidance, image-assisted component identification, wiring/exploded-view explanation, report drafting, service-history analysis and multilingual voice/text assistance.

AI responses must identify source scope, evidence age, configuration match and uncertainty. AI must not invent torque, fluids, pressure, pinouts, ECU coding or a confirmed defect. Any control operation remains behind deterministic safety and authorization controls.

### M07 — SJ VIP
Server-authorized professional entitlement for expanded diagnostics, manufacturer-specific data where licensed, supported multi-ECU scans, advanced graphs/logging, supported service functions, technical library access, professional reports, advanced AI and priority support.

VIP is an entitlement tier, not a bypass around hardware support, manufacturer authorization or data licensing.

### M08 — SJ VCI Hardware
Adapter profiles for ELM327-class devices, Bluetooth Classic/BLE, Wi-Fi, USB, CAN/CAN FD, DoIP and J2534 interfaces, plus a future SJ VCI. Maintain hardware revision, firmware, protocol capability, OS compatibility, certification evidence and tested vehicle/ECU combinations.

### M09 — SJ Workshop
Customer/vehicle reception, check-in photographs, odometer/fuel, customer concerns, inspections, estimates, work orders, mechanic assignment, labor, parts, quality control, delivery approval, invoices, taxes, payments, refunds, expenses, supplier accounts, inventory, purchase orders, warranty and branch-level reporting.

### M10 — SJ Fleet
Multi-vehicle/driver/branch management, mileage and availability, maintenance plans, fuel and operating costs, repair history, recurring failures, parts consumption, alerts and reporting. GPS requires appropriate hardware, permissions and privacy controls.

### M11 — SJ EV & Hybrid
BMS diagnostics, SOC/SOH where the source exposes valid values, cell/module voltage and temperature, imbalance, inverter, motor, OBC, thermal management, charging, energy recovery and service history. High-voltage work requires qualification, PPE, isolation and OEM procedures.

### M12 — SJ Recalls & Safety
Official recalls, safety campaigns, TSBs and investigations with authority, market, model-year and VIN-applicability distinctions. Complaints, investigations, service campaigns and confirmed recalls must never be conflated.

### M13 — SJ Marketplace
Licensed parts catalogs, tools, VCI, workshop equipment, services, appointments, suppliers, alternative parts and commission handling. Marketplace listings need seller identity, product provenance, availability, pricing, consumer terms and refund processes.

### M14 — SJ Expert Network
Verified professional profiles, skills, credentials, specialist categories, consultations, remote report review and referrals. Credentials must be verifiable; ratings are not proof of professional qualification.

### M15 — SJ Cloud
Authentication, sync, backup, restore, device/session control, secure sharing, access revocation, conflict resolution, data export/deletion and storage management. The local-first client must not lose local records when cloud access fails.

### M16 — SJ Reports & Analytics
Vehicle, diagnostic, ECU, DTC, workshop, cost, fleet and EV reports; PDF/CSV/XLSX exports; unique report IDs; timestamps; source references; configuration and software version; user/technician attribution; before/after comparison.

### M17 — SJ Academy
Technical courses, practical tutorials, quizzes, progress and certificates only where the credential issuer and assessment process are valid.

### M18 — SJ Control Center
Users, roles, organizations, entitlements, workshops, fleets, devices, vehicle data, technical library, sources/licenses, data imports, releases, payments, refunds, support, audit logs, security signals and business analytics.

### M19 — SJ Automation
Maintenance reminders, diagnostic session capture, work-order drafts, source monitoring, data validation, duplicate detection, signed data packages, release notifications, monitoring and human review for sensitive or conflicting data.

## 5. Global data platform

### Data families
Vehicle identity; engine; transmission; ECU; generic and manufacturer DTC; PID definitions/scaling; diagnostic procedures; repair; wiring; parts; torque; fluids; maintenance; recalls; TSB; EV; calibration.

### Manufacturer scope
Initial deep-coverage candidates: Mercedes-Benz, BMW, Audi and Porsche. Expand to other German, Japanese, American, Korean, European and Chinese manufacturers only as source quality and coverage are evidenced. Additional commercial vehicles, motorcycles, heavy equipment and marine engines are separate coverage programmes.

### Provenance contract
Each record must store:
- Stable SJ record ID and schema version.
- Source ID, original source identifier and source URL.
- License identifier, attribution and commercial redistribution status.
- Retrieval date, source revision and last review.
- Market and applicability range.
- Make/model/generation/year/engine/transmission/ECU scope as relevant.
- Verification status and validation evidence.
- Conflict/unknown fields and reviewer notes.

### Verification states
- OEM_VERIFIED.
- OFFICIAL_PUBLIC.
- LICENSED_PROVIDER.
- OPEN_DATA.
- COMMUNITY.
- UNVERIFIED.
- QUARANTINED.
- EXPIRED_OR_REVOKED.

No unverified record may be presented as confirmed OEM data.

### Ingestion pipeline
Register source → verify license → pin immutable revision → download → checksum/signature validation → schema validation → normalize → detect duplicates → map vehicle applicability → detect conflicts → technical/human review → generate offline package → integration tests → sign manifest → staged publication → monitor → rollback if needed.

## 6. Cross-platform delivery

Target Android, iOS/iPadOS, Windows, macOS, Linux and Web/PWA. Maintain shared API contracts, schemas, entitlement rules, design tokens and domain logic. Hardware integrations are platform-native adapters and must respect OS permissions and vendor certification constraints.

The current Android WebView application is a continuity baseline, not the final cross-platform architecture. Migrate incrementally; preserve data export/import compatibility and avoid a high-risk rewrite before replacement modules have feature parity.

## 7. Recommended system architecture

Start with a modular monolith and explicit bounded contexts. Extract services only when scale, security isolation or deployment independence justify it.

Suggested domains:
- Identity and Access.
- Accounts and Organizations.
- Vehicle Registry.
- Vehicle Data Catalog.
- Diagnostic Sessions.
- Device/VCI Registry.
- Technical Library.
- Data Ingestion and Provenance.
- AI Retrieval and Evaluation.
- Workshop and Fleet.
- Billing and Entitlements.
- Marketplace.
- Notifications.
- Update Distribution.
- Audit and Support.

Suggested technologies are candidates, not mandates:
- Web: React + TypeScript.
- Android: Kotlin.
- iOS: Swift.
- Desktop: Tauri with native adapters.
- Diagnostic core: Rust or a carefully isolated native implementation.
- Backend: typed modular API (evaluate TypeScript/NestJS or Python/FastAPI against team capability).
- Primary server DB: PostgreSQL.
- Local client DB: SQLite; IndexedDB for browser data.
- Cache/queue: Redis and a durable job queue when justified.
- Object storage for large licensed/user files.
- Search index for technical retrieval.
- RAG/vector retrieval for source-grounded AI.

Every platform uses versioned API contracts and migrations. Do not select technology solely for popularity.

## 8. Data model boundaries

Core entities include:
- User, Organization, Membership, Role, Permission.
- Device, Session, Entitlement.
- Vehicle, VehicleIdentifier, VehicleConfiguration, OwnershipGrant.
- ServiceRecord, Reminder, Inspection, WorkOrder, Invoice, PartUsage.
- DiagnosticSession, VCI, ECU, DTCEvent, PIDDefinition, PIDSample, DiagnosticReport.
- TechnicalDocument, TechnicalAsset, Source, License, ProvenanceRecord, Applicability.
- ProductPlan, Price, Subscription, Order, PaymentTransaction, Refund, WebhookEvent.
- AuditEvent, SupportCase, UpdateManifest, DataPackage.

Tenant-owned rows must include tenant/owner scope and enforce it in server authorization and database policies. VIN and personally identifying vehicle data require encryption and careful logging/redaction.

## 9. VIP payment and entitlement contract

The app never grants paid features based on a client flag. Backend creates order → provider checkout → signed webhook → transaction verification (amount, currency, order, provider reference, replay/idempotency) → immutable billing ledger → entitlement update → device sync.

Support regional providers only after legal/business onboarding. Keep provider secrets server-side. Do not store raw card number or CVV. Reconcile asynchronous events, refunds, chargebacks, expiry, cancellation and renewals. Store an audit trail for every entitlement transition.

## 10. Security and privacy

Threat-model the mobile clients, desktop clients, API, database, data pipeline, payment webhooks, CI/CD, VCI channel, diagnostic writes and update distribution.

Required controls:
- Secure authentication, MFA/passkeys where suitable, rate limits and secure recovery.
- Server-side authorization on every resource request.
- Tenant isolation and database row-level policies.
- TLS, encryption at rest, platform secure storage and key rotation.
- Secrets manager; no production secrets in repository or binary.
- Signed application/data updates, immutable release provenance and SBOM.
- SAST, SCA, secret/dependency scanning, DAST and independent penetration testing.
- Audit logs with sensitive-value redaction.
- Backup encryption and recovery drills.
- Privacy notices, consent, deletion/export, retention and regional data handling.
- Automotive read/write separation and operation-specific authorization.
- Incident response and vulnerability disclosure process.

Use OWASP MASVS/MASTG, NIST SSDF and relevant automotive cybersecurity requirements as assessment references. Security is measured by evidence; never claim absolute security.

## 11. Updates

Separate application updates, vehicle-data packages, technical-library packages, protocol/VCI firmware and model/AI retrieval indexes.

Each package needs version, schema compatibility, source manifest, checksum, cryptographic signature, release channel, minimum client version, staged rollout and rollback plan. Update data incrementally where feasible; deduplicate by stable source/record identity.

## 12. Commercial readiness

Commercial launch requires:
- Entity and regional payment onboarding.
- Terms, privacy policy, cancellation/refund policy and support operations.
- Data/IP licenses covering storage, display, modification and redistribution.
- Store-policy review for digital subscriptions.
- Tax/invoicing review.
- Customer support and security incident process.
- Product coverage transparency.
- Independent security assessment.
- Hardware testing programme.

## 13. Quality and release evidence

Tests include unit, integration, contract, migration, end-to-end, performance, accessibility, security, fuzz, hardware-in-loop, vehicle-in-loop, payment lifecycle, backup/restore and upgrade compatibility.

A capability only becomes RELEASED when its platform/hardware/vehicle coverage, data source, tests, known limitations and rollback path are documented.

## 14. Definition of done

A product module is done only when:
1. Requirements and acceptance tests exist.
2. UI, domain logic, API and persistence are implemented where applicable.
3. Authorization and failure paths are tested.
4. Offline and sync behavior are defined.
5. Data rights/provenance are documented.
6. Unit/integration/regression tests pass.
7. User documentation and release notes exist.
8. Monitoring and support behavior exist for production services.
9. No material known limitation is hidden from the user.

The complete platform is not declared commercially ready until all applicable gates in `RELEASE_GATES.md` pass.
