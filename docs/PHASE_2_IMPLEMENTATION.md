# Phase 2 — Public automotive data integration

**Checkpoint date:** 2026-12-28  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Branch:** `feature/automotive-ai-core`  
**PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12)

## Verified implementation already present

### NHTSA

The Android native layer in `app/src/main/java/com/sj/maintenance/MainActivity.java` contains live HTTPS requests to the official public services:

- vPIC extended VIN decoder: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/{VIN}?format=json`.
- Safety recalls by make, model and model year: `https://api.nhtsa.gov/recalls/recallsByVehicle`.
- ODI consumer complaints by make, model and model year: `https://api.nhtsa.gov/complaints/complaintsByVehicle`.

The recall and complaint lookups are **model-year/make/model aggregate queries**, not individual-VIN applicability confirmation. Complaint records are consumer reports/allegations, not confirmed defects. The UI and returned metadata must preserve these distinctions. Complaint rows are capped and field-filtered. Requests use explicit connection and read timeouts.

NHTSA vPIC is a U.S.-scope manufacturer-reported catalog and is not a universal global VIN or trim database. For vehicles not intended for sale/import into the United States, results can be limited.

### EPA / FuelEconomy.gov

`scripts/build_epa_bundle.py` downloads the official FuelEconomy.gov all-year vehicle dataset from the published ZIP/CSV endpoints, retries transient failures, validates required columns, bounds download/expanded sizes, builds an SQLite index, checks database integrity and writes a source/hash manifest.

This catalog is U.S.-market fuel-economy/configuration reference data, not repair specifications, OEM fitment or guaranteed real-world consumption. The build may explicitly mark the catalog unavailable if the official source is down; it must not substitute stale third-party data or fabricated rows.

### Backend contract boundary

`backend/openapi/sj-platform-v1.yaml` is still marked `planned-contract-only`. It is not evidence that a production REST backend has been implemented or deployed. Supabase migrations and the PostgreSQL integration workflow provide database foundations; production Supabase provisioning, secrets, deployment and operational validation remain separate.

## Isolated mock fixture

`backend/sj-api-integration-scaffolding/mock-server.js` is a test fixture only. It must not be used by production application code and must never be described as a real NHTSA or EPA connector.

The fixture exports `createMockServer()` and pure fixture functions. Importing it does not bind a port. Tests allocate an ephemeral loopback port, await each HTTP response, validate status/headers/JSON and close the server. Fixture payloads include explicit synthetic provenance and contain no invented fuel-economy measurements.

Run offline fixture tests:

```powershell
node --test tests/sj-api-integration.test.cjs
```

Run the opt-in live NHTSA smoke tests (uses public endpoints; network access is required):

```powershell
$env:SJ_LIVE_API_TESTS = "1"
node --test tests/live/nhtsa-api.smoke.test.mjs
Remove-Item Env:SJ_LIVE_API_TESTS
```

The live smoke tests are skipped by default and do not make public API calls in routine offline CI. A skipped live test is not a passing live connectivity test.

## Validation added in this phase

- `node:test` based unit and HTTP tests for the synthetic fixture.
- Explicit verification that importing the fixture does not start a server.
- Assertions for HTTP 400, 404 and 405 paths, JSON content type, fixture provenance and clean server shutdown.
- Python regression assertions for the official NHTSA vPIC and recall routes and bounded HTTP timeouts.
- Automotive AI quality and platform-preview workflows execute the fixture tests and the opt-in live-test file (the live tests remain skipped unless explicitly enabled).

## Not completed / remaining engineering work

- Execute the opt-in live API smoke test from a network environment and record actual HTTP results.
- Add a dedicated API adapter/service boundary if the application needs server-side provider orchestration; do not duplicate the already existing Android native requests without an architecture reason.
- Review API rate handling, response-size limits and user-facing retry behavior in the Android network client.
- Verify EPA bulk data retrieval on a successful run; a previous build recorded HTTP 503 and correctly packaged the catalog as unavailable.
- Implement/deploy the production backend only after route handlers, authentication, authorization, tenant isolation, tests and owner-controlled infrastructure are ready.
- Complete vehicle-specific global data only with suitable source rights and applicability evidence.

**Status:** Phase 2's synthetic test fixture and automated test integration are addressed in this checkpoint. The full SJ Maintenance product and production backend are not complete.
