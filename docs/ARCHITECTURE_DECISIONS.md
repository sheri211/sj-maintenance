# SJ Maintenance — Architecture Decision Records

This document records decisions that constrain implementation. Revisit decisions only with evidence and migration plans.

## ADR-001 — Preserve the current app while building the platform

**Status:** Accepted.

The existing Android 1.4.4 app is a working local-first baseline built around a native Android shell and WebView UI. It contains vehicle/service/reminder/inspection data, generic OBD capabilities, VIN-related public data integrations, local technical documents and backup flows.

Do not discard it or replace it with an untested rewrite. Introduce modular packages and APIs incrementally. Every migration must retain import/export compatibility and prove that existing user data survives.

## ADR-002 — Modular monolith before microservices

**Status:** Accepted.

Start with clear bounded contexts in one deployable backend. Extract billing, data ingestion, search, notifications or AI only when isolation, scale or independent deployment justify it. This reduces operational complexity during early development.

## ADR-003 — Separate diagnostic protocol core from UI

**Status:** Accepted.

The diagnostic engine must not depend on React, WebView or screen state. It exposes typed operations and structured results. Native adapters manage hardware and OS permissions. The domain layer validates vehicle/ECU/VCI capability before any request.

## ADR-004 — Explicit capability matrix

**Status:** Accepted.

A protocol, vehicle system, special function or hardware interface is not supported merely because a menu exists. Record platform, VCI model/firmware, protocol, vehicle/ECU, market, test procedure, result and known limitations.

## ADR-005 — Evidence-based vehicle data

**Status:** Accepted.

Keep source datasets separated when their licenses differ. Preserve attribution, source revision, scope and record lineage. Quarantine incompatible licenses, uncertain source chains and unresolved conflicts. A taxonomy record does not imply a verified repair specification.

## ADR-006 — Server-authoritative billing

**Status:** Accepted.

The client requests checkout and displays entitlements. Only a verified provider event and server-side billing ledger can grant, change or revoke paid access. Client-side flags and local database edits must never grant VIP.

## ADR-007 — Offline-first user data

**Status:** Accepted.

User-owned vehicle records remain accessible offline. Cloud synchronization is asynchronous, conflict-aware and recoverable. Cloud failure must not erase or lock local data. Backups and migrations require explicit validation.

## ADR-008 — Cross-platform by shared contracts, not forced UI reuse

**Status:** Accepted.

Share schemas, domain rules, API contracts, design tokens and test fixtures. Use native platform code where Bluetooth, USB, J2534, file access, secure storage or background execution require it. A single WebView is not sufficient for professional hardware support across all OSs.

## ADR-009 — Safe diagnostics by capability and risk

**Status:** Accepted.

Classify operations as read-only, state-changing, security-authenticated or programming. Each operation has prerequisites, authorization, confirmation, audit and recovery expectations. ECU programming stays disabled unless the exact workflow is licensed and hardware/vehicle tested.

## ADR-010 — Signed application and data updates

**Status:** Accepted.

All distributed release packages and data packages require cryptographic authenticity and integrity validation. SHA-256 alone proves integrity only when its expected hash is trusted; use a signed manifest rooted in a protected signing key.

## ADR-011 — Privacy and least privilege

**Status:** Accepted.

Minimize collected data, encrypt identifiers where appropriate, redact logs, isolate tenants, provide export/deletion and audit support access. Secrets and signing material remain outside source control.

## ADR-012 — Public GitHub is not production hosting

**Status:** Accepted.

GitHub stores source, reviews, CI workflows, public docs and release artifacts. Production API, database, payment webhooks, customer data, object storage, secrets and monitoring require dedicated hosted infrastructure. Do not put customer or production secrets into a public repository.

## ADR-013 — Current technology direction is provisional

**Status:** Accepted with review.

Candidate stack:
- Web: React + TypeScript.
- Android: Kotlin.
- iOS: Swift.
- Desktop: Tauri with native adapters.
- Diagnostic core: Rust or isolated native libraries.
- Backend: typed modular API.
- Database: PostgreSQL server, SQLite local and IndexedDB web.

Before large-scale migration, create a small vertical slice and benchmark build complexity, Bluetooth/USB access, packaging, testing and maintenance. Do not rewrite everything before that evaluation.
