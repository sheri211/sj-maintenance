# SJ Garage Intelligence — Architecture Decision Record

**Date:** 2026-12-28  
**Status:** Architecture baseline; implementation and production verification are not yet complete.

## Product objective

Build a personal, offline-capable vehicle knowledge and maintenance system for Windows, Android, and iOS. It must keep a structured record for each owned vehicle and provide traceable, vehicle-specific maintenance guidance, repair procedures, checklists, service history, live OBD-II data where the vehicle and adapter support it, AI-assisted explanations, and secure synchronization between the owner's devices.

This is not a workshop-management demo and must not present placeholder data, simulated diagnostics, invented specifications, or unverified repair instructions as facts.

## Technology decision: Mojo is used, but not forced into unsupported clients

Mojo is part of the project, but it will not be the UI language or the only language in the whole product.

- **Flutter / Dart clients:** one application codebase for Windows, Android, and iOS, with native platform integrations for Bluetooth, camera, notifications, secure storage, and file access.
- **Mojo compute module:** isolated Linux-side engine for workloads where benchmarks prove a benefit, such as large-scale telemetry feature processing, diagnostic signal analysis, and deterministic data normalization. It must expose a versioned, testable interface and must not be the only implementation of safety-critical rules.
- **Backend/API:** Python (FastAPI) for account-scoped APIs, synchronization, data ingestion, source provenance, and OpenAI API orchestration.
- **Cloud database:** PostgreSQL with per-account authorization and migrations. Device-side SQLite is the offline source of truth until changes are synchronized.
- **Attachments:** object storage for user photos, receipts, and permitted technical media, with metadata and access control in PostgreSQL.

### Why this split is necessary

Mojo 1.0 was announced in August 2026, but Modular's own August 2026 announcement described native Windows support as still forthcoming. The current public platform material does not establish a supported, production-ready Mojo client toolchain for all three required targets (Windows, Android, and iOS). Android cross-compilation experiments are not the same as an officially supported app deployment target. The product must not depend on an unsupported Mojo toolchain for its Windows/iOS/Android UI.

References:
- https://www.modular.com/blog/modular-26-5-mojo-1-0-is-here
- https://www.modular.com/blog/modcon-announcements
- https://github.com/modular/modular/issues/7125

Flutter's official platform matrix supports Windows, Android, and iOS, making it the appropriate cross-platform application layer:
- https://docs.flutter.dev/reference/supported-platforms
- https://docs.flutter.dev/resources/faq

## Functional requirements

### 1. Personal garage and vehicle identity

Each vehicle record supports make, model, model year, market/country, trim, generation, engine code and displacement, fuel/induction, transmission, drivetrain, VIN, registration/plate (optional), odometer readings with exact timestamps, ownership dates, photos, documents, and free-form notes.

Vehicle lookup must narrow the exact variant before showing technical instructions. VIN decoding is an aid, not proof of every installed option. The user must be able to correct a decoded attribute and preserve its source.

### 2. Vehicle data catalogue and provenance

The catalogue must normalize makes, models, model years, generations, engine variants, transmissions, and market-specific variations. Every imported fact must preserve source name, source URL or identifier, license, retrieval timestamp, applicable market/year/trim, and verification state.

The existing vehicle-makes-models dataset is a taxonomy/engine-specification starting point under ODbL 1.0. It is not a repair manual, a VIN-specific fitment guarantee, or a complete OEM service database. Keep its attribution and share-alike obligations. Do not merge unrelated datasets without normalization and license review.

Sources to evaluate:
- https://github.com/gor3a/vehicle-makes-models
- https://vpic.nhtsa.dot.gov/ (primarily U.S.-market manufacturer-reported VIN data; not a universal source for every imported vehicle)
- Manufacturer/OEM information and separately licensed repair-data providers for procedures, torque values, wiring, parts fitment, and diagrams.

Never fill missing values by guessing. Show **Verified**, **Source-reported**, **Needs confirmation**, or **Unavailable** per item.

### 3. Repair and maintenance guide

A repair guide is generated only after confirming make + model + year + market + engine/trim, and VIN when relevant. Each procedure record should contain:

- Applicable vehicle variants and exclusions.
- Required tools, consumables, replacement parts, and safety equipment.
- Preparation, isolation, lifting/support, and hazard warnings.
- Numbered removal and installation steps.
- Fastener locations and tightening sequence when supported by a traceable source.
- Torque values with units, source, and applicability; no invented torque values.
- Reassembly checks, fluid quantities/specifications, reset/relearn requirements, and post-repair verification.
- Licensed diagrams/photos or direct source links with attribution.
- A per-vehicle, per-job checklist with completion state, notes, photos, skipped-step warning, and exact event timestamps.

The guide must distinguish owner-serviceable work from work requiring specialist equipment or competence. Brakes, steering, suspension, airbags, fuel systems, high-voltage systems, and vehicle lifting require prominent safety controls. The app must never imply that software can eliminate the need for a qualified workshop in every case.

### 4. Live diagnostics

Support standards-based OBD-II over tested Bluetooth Classic (Android only where platform permissions and adapter allow), Bluetooth Low Energy, and Wi-Fi adapters. Keep an adapter compatibility matrix based on real hardware tests.

Features:
- Adapter discovery, connection state, protocol and ECU identification.
- Live supported PIDs with units, sampling rate, timestamp, and quality/availability state.
- Read/clear DTC only after explaining consequences and asking for explicit confirmation.
- Freeze-frame data and readiness monitors when exposed by the vehicle.
- Exportable diagnostic session with raw response, decoded value, vehicle identity, adapter identity, and timestamps.
- Clear separation between generic powertrain OBD-II and manufacturer-specific ABS, SRS, transmission, body, and other module diagnostics.

A generic ELM327 adapter does not guarantee access to every ECU or PID. iOS requires a compatible BLE or Wi-Fi adapter for common generic OBD-II workflows; many Classic Bluetooth adapters are not iOS-compatible. No fake live values or fabricated "all systems healthy" status are permitted.

### 5. AI assistant and ChatGPT/OpenAI integration

The assistant must answer using the selected vehicle's verified data, applicable repair documents, OBD session, and the user's own service history. Responses must show source links and confidence/verification labels. It must ask for missing vehicle details rather than silently assuming an engine or trim.

All OpenAI requests run through the backend. API keys must never be embedded in the Windows/Android/iOS binaries or committed to Git. Support user-controlled data sharing, data minimization, retention controls, and a way to disable AI. ChatGPT subscription access is not the same as OpenAI API billing; API usage requires separate API access and billing configuration.

Reference: https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform

The app can provide an OpenAI-powered assistant, but must not claim it is directly linked to the user's ChatGPT chat history, personal memory, or subscription unless an official supported authorization mechanism is implemented.

### 6. Service log, reminders, and checklists

Every event stores UTC timestamp plus original device timezone, local display time, odometer, vehicle, operation category, parts, fluids, specifications, cost and currency, vendor (optional), notes, evidence photos, and source. Corrections must be auditable rather than silently overwriting historical records.

Support time-based and distance-based reminders, recurring schedules, overdue calculations, parts inventory, expense history, service timeline, and task checklists. Dates must display in the user's selected locale (Gregorian and Jalali display options); timestamps remain unambiguous in storage.

### 7. Offline-first synchronization and backups

- Local encrypted/appropriately protected SQLite database on every device.
- Durable outbound change queue, retries, idempotency keys, and conflict resolution.
- Account-scoped cloud synchronization across Windows, Android, and iOS.
- User-visible last-sync time, pending changes, and sync errors.
- Versioned encrypted backup and tested restore process.
- Attachments upload with retry and integrity checks.
- No personal vehicle data, VINs, credentials, API keys, or backups committed to this GitHub repository.

GitHub stores source code and release artifacts; it is not the application's user-data synchronization database.

## Design direction

Premium, minimal, automotive-focused visual system: graphite/black surfaces, restrained silver typography, subtle red accent only for warnings or critical states. No excessive neon/cyan, cluttered dashboards, or decorative gauges without useful information. Persian-first RTL and English LTR must both be fully supported, including dates, units, forms, charts, and navigation.

Primary navigation: Garage, Vehicle Record, Diagnose, Repair Guides, Maintenance, Parts & Expenses, AI Assistant, and Settings. Contextual actions should appear inside each selected vehicle rather than forcing the user through unrelated sections.

## Security and safety requirements

- Account isolation enforced server-side, not only in the UI.
- TLS in transit; encrypted database/storage and device secure storage.
- Secrets in OS secure stores or backend secret management; never in source control or logs.
- Least-privilege permissions; no unnecessary access to contacts, location, or media.
- Audit trail for destructive actions, DTC clearing, and edits to completed maintenance.
- Explicit user confirmation for destructive or vehicle-affecting actions.
- Threat modeling, dependency scanning, static analysis, and backup-restore tests in CI.

## Definition of done — no demo acceptance

A release is not complete unless:
1. Windows installer, Android release package, and signed iOS build are reproducibly produced by CI.
2. Install, upgrade, offline use, sync, conflict handling, backup, and restore are tested on real devices.
3. No placeholder records, simulated telemetry, hard-coded success messages, or fake AI answers exist in release paths.
4. Every technical specification and repair instruction carries traceable provenance and applicability.
5. OBD workflows are tested against named adapters and real vehicles; unsupported modules are reported as unsupported.
6. Unit, integration, API contract, migration, security, and UI tests pass.
7. App signing and release credentials are stored as protected GitHub Actions secrets; iOS signing is performed on macOS runners.
8. Known data gaps and hardware compatibility limits are visible to the user.

## Repository baseline discovered on 2026-12-28

The current main branch is an Android-first WebView shell with a small localStorage-based garage/service/reminder store and a vehicle catalogue search. Its README explicitly states that cloud synchronization, VIN integration, OBD-II, full technical specifications, licensed repair content, and production signing are not implemented. Existing work must be preserved and migrated deliberately; it must not be described as a completed cross-platform product.

This document is an architecture baseline, **not a claim that the product is implemented or production-ready**.
