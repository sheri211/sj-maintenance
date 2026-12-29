# Automotive API & Data Sources — Architecture

**Status: architecture approved for implementation; runtime feature is not implemented yet.**

This document defines the first production-safe integration layer for third-party automotive data providers in SJ Maintenance. It is intentionally not a claim that TecDoc, HaynesPro, Autodata, or any OEM portal is already connected.

## Product behavior

Add a dedicated **API & Data Sources** page under Technical Data & Sources. It must support multiple independent provider profiles, not one global API-key field.

Each provider profile contains:
- Display name and provider type (built-in, generic REST, or future dedicated adapter).
- HTTPS base URL and a relative, read-only GET path.
- Authentication mode: none, Bearer token, API-key header, or custom header.
- Search parameter mapping and response-field mapping.
- Data domains enabled: vehicle identity, engine, transmission, service intervals, DTC, PID, repair procedures, wiring, parts/fitment, recalls, and technical bulletins.
- Market and vehicle-fitment scope, license/usage notes, and whether results may be used by local AI or sent to the configured online AI.
- Enabled/disabled state and last actual connection-test result.

The page must support add, edit, remove, enable/disable, test connection, and a visible source list. A successful test means an actual HTTPS request returned an acceptable response; never display a simulated success.

## Connector contract

The first connector is a generic, read-only REST adapter. Provider-specific adapters can later implement the same contract.

- HTTPS only; reject credentials embedded in URLs, unsupported schemes, malformed hosts, and absolute request paths.
- GET only in the first release. No arbitrary POST, PUT, PATCH, DELETE, script execution, or user-supplied JavaScript.
- Substitute only allowlisted placeholders: `{{query}}`, `{{make}}`, `{{model}}`, `{{year}}`, `{{engine}}`, and `{{market}}`. Encode values as URL query/path components; never concatenate untrusted input into raw headers.
- Auth secrets are supplied through a platform bridge, never stored in the provider profile.
- Reject redirects, enforce a short timeout, cap response bytes, require JSON content type, and surface HTTP/provider errors without printing secrets.
- Response mapping uses a bounded, documented selector syntax; do not evaluate JSONPath expressions as code.
- Enforce a small concurrency limit and avoid automatic repeated calls on every keystroke.

## Secret storage and platform behavior

Provider credentials must be stored separately from app records and configuration:
- Android: a dedicated encrypted file using the existing Android Keystore AES-GCM key. Do not reuse the AI-gateway token file.
- Electron desktop: a dedicated encrypted file using Electron safeStorage/OS keychain integration. Do not put credentials in the app JSON, backups, cloud sync, logs, or renderer localStorage.
- Browser/PWA: do not persist API secrets in localStorage, IndexedDB, or service-worker caches. Until a secure server-side proxy exists, PWA must clearly explain that persistent secret storage is unavailable. A CORS-enabled, public/no-secret API may be tested only for the current session.

If the platform secure-storage bridge is unavailable, saving a secret must fail closed. Never silently downgrade to plaintext storage.

## Data provenance and AI use

Every normalized result must carry:
- provider and publisher name;
- source record ID and source URL when provided;
- retrieval timestamp;
- market and vehicle-fitment match (or explicit unknown);
- document revision/date when available;
- license/usage status;
- verification state: OEM-verified, licensed-commercial, public-dataset, provider-claimed, or unverified.

The UI and assistant must distinguish provider claims from OEM-verified information. Unknown fitment is not an exact match. A record without a traceable source must not be presented as verified technical evidence.

The assistant may receive only bounded, sanitized `externalSources` records. Online AI transfer is opt-in per provider. Do not send VIN, registration plate, customer identity, service notes, or workshop records by default. Local AI and online AI use must be independently configurable.

## Built-in and future adapters

- NHTSA vPIC / recalls: existing built-in integration; primarily US-market coverage and must retain its source limitations.
- EPA FuelEconomy: existing built-in dataset/integration; US-market coverage.
- Generic REST: first new adapter target.
- TecDoc, HaynesPro, Autodata and OEM portals: future dedicated adapters only after their official API documentation, authentication method, commercial terms, permitted caching/display, and redistribution rights have been reviewed. A website login or paid subscription is not proof of API access or redistribution rights.

## Required tests before release

1. URL and path validation, HTTPS-only policy, redirect rejection.
2. Placeholder encoding and query mapping.
3. Auth header construction and proof secrets never enter logs, app records, backups, cloud sync, or AI payloads.
4. Secure secret save/load/delete on Android and Electron; fail-closed behavior on unsupported platforms.
5. Timeout, response-size cap, malformed JSON, non-JSON content type, HTTP errors, and concurrency limit.
6. Response mapping, empty/missing fields, provenance completeness, and unknown-fitment labeling.
7. AI payload opt-in/opt-out, source attribution, and exclusion of VIN/plate/customer/private notes.
8. Regression tests for existing NHTSA, EPA, offline mode, PWA cache, and app navigation.

## Delivery sequence

1. Add API & Data Sources UI and provider-profile validation.
2. Add separate encrypted credential stores to Android and Electron; keep PWA fail-closed for persistent secrets.
3. Implement bounded GET transport and real connection testing on native platforms.
4. Normalize responses and attach provenance.
5. Feed opt-in external records into local and online AI with explicit source labels.
6. Add provider-specific adapters only when vendor documentation and legal access are available.
7. Run CI, Android build, desktop build, security checks, and update the capability matrix with actual results.

## Current limitations

At the time this document is added, the app does **not** yet have the API configuration UI, generic REST runtime connector, provider credential vault, or external-source AI ingestion. Existing OEM portal links are informational links only. Existing API scaffolding is a synthetic test fixture, not a production provider integration.
