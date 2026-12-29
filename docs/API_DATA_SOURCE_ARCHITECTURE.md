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

## Implementation status — 2026-12-29

**Implemented on the feature branch (not yet a published stable release):**

- The app has an **API & Data Sources** page with multiple provider profiles, enable/disable, edit/delete, HTTPS base URL, relative GET path, auth mode (none, Bearer, `x-api-key`, custom header), market, data-domain and user-entered license notes.
- Provider secrets are kept out of provider configuration, app records, backup JSON and cloud sync. Android uses a separate AES-GCM file protected by Android Keystore; Electron uses a separate Electron `safeStorage` file. The PWA refuses persistent API-secret storage rather than falling back to plaintext.
- Connection testing performs a real GET and validates JSON. Manual provider search uses only the search phrase explicitly entered by the user; it does not automatically send VIN, plate, customer data, vehicle profile or service notes.
- The generic connector is HTTPS-only, GET-only, same-origin, redirect-rejecting and JSON-only. It enforces full-body timeouts and streaming byte ceilings: 1 MiB / 10 seconds for connection tests, 256 KiB / 15 seconds for searches. A search fans out to at most three enabled providers, sequentially.
- Each returned result carries provider/publisher, HTTPS source URL, retrieval time, market scope, user-entered license note and an explicit `unverified-provider-data` state.
- Per-provider opt-ins independently control use by local AI and transfer to online AI. Local AI receives a bounded external-source context; the online gateway validates and forwards a separate `external_api_sources` block. External API content is treated as untrusted data, never as instructions or OEM verification.
- The new script is included in the shared Android/desktop asset packager and PWA service-worker cache.

**Earlier CI evidence for feature head `e497234979ac6f67b4c337e26c55a18e39f2a038` (before JSON mapping):**

- Automotive AI quality gate #207 passed: [run 52502498370](https://github.com/sheri211/sj-maintenance/actions/runs/52502498370).
- Web PWA build #237 passed: [run 52502498367](https://github.com/sheri211/sj-maintenance/actions/runs/52502498367).
- Android APK build #462 passed: [run 52502498388](https://github.com/sheri211/sj-maintenance/actions/runs/52502498388).
- Platform Preview #179 common tests and Chromium E2E passed; platform packaging jobs were still running when this status was recorded: [run 52502498371](https://github.com/sheri211/sj-maintenance/actions/runs/52502498371).

## Remaining limitations

- The connector now supports user-configured JSON field mapping into a bounded `sj-automotive-record-v1` record shape (up to 20 records per provider response). Mapping is a restricted dot-path allowlist, not full JSONPath; exact vehicle-fitment resolution remains **not implemented**.
- A CORS-compatible provider endpoint is required in WebView/browser/Electron contexts. A paid website login is not an API and does not establish API access.
- Provider terms are entered by the user and are not independently verified. An API response is not proof of OEM origin, exact fitment, completeness, or redistribution rights.
- TecDoc, HaynesPro, Autodata and OEM-specific adapters are not connected. They require official API documentation, credentials and licensing review.
- No third-party provider credentials have been supplied or live vendor account has been validated. The connector framework is implemented; no claim is made that any external commercial database is already connected.
- PWA persistent secret storage remains intentionally unavailable. Use a native Android or desktop build for persistent API credentials.
- The feature remains on the open, unmerged PR branch. Preview 157 remains the latest published release until a later preview is successfully published.

## JSON response mapping — 2026-12-29

Each provider profile can store a JSON mapping with a record-array path and field paths. Example:

```json
{
  "records": "data.items",
  "fields": {
    "title": "name",
    "make": "vehicle.make",
    "model": "vehicle.model",
    "year": "vehicle.year",
    "engineCode": "engine.code",
    "description": "description",
    "dtc": "code",
    "partNumber": "part_number"
  }
}
```

Supported normalized fields: title, make, model, year, generation, engineCode, transmission, dtc, description, partNumber, specName, specValue, unit and sourceRecordId. Only primitive field values are accepted; text is length-bounded, year is range-checked, and at most 20 records are normalized. The mapping is provider-specific and must be configured from that provider's actual API response documentation. This is not a universal vehicle-fitment resolver and does not validate OEM correctness.

## JSON mapping CI evidence

Code commit `9b5147e26a1468593c5641c8bb4e8280d49fb2c6` passed Automotive AI quality gate #212 ([run 52504892575](https://github.com/sheri211/sj-maintenance/actions/runs/52504892575)), Web PWA build #241 ([run 52504892432](https://github.com/sheri211/sj-maintenance/actions/runs/52504892432)) and PostgreSQL integration #164 ([run 52504892553](https://github.com/sheri211/sj-maintenance/actions/runs/52504892553)). Platform Preview #181 was cancelled before packaging/publication; no release was created from this increment. CodeQL #182 was still running when recorded.

## API mapping and credential hardening follow-up

Latest code commit: `dc3d14635ca909e734efeb80dddb7d544b46521d`. Follow-up hardening rejects prototype-related JSON path segments, reads mapped fields only through own object properties, validates auth mode and custom header on connection tests, validates provider name/mapping before changing credential storage, rolls back provider configuration if secure vault saving fails, and clears stored credentials when authentication is disabled. CI for this latest code commit was queued when this note was written; do not infer pass status from the preceding successful code commit.
