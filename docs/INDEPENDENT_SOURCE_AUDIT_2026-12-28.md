# Independent source audit — 2026-12-28

**Reviewed branch:** `feature/automotive-ai-core`  
**Reviewed source HEAD:** `3a70c3cbbb9ce327f7ca237dcf1ff4027a6d2965`  
**Pull request:** #12 (open; not merged)

## Scope and workspace state

The owner-supplied source snapshot and its LOCAL-GIT-DIAGNOSTICS.txt were reviewed in an isolated copy. The diagnostics identify the expected SJ-Maintenance-Work checkout, branch and origin. At snapshot time, local and remote HEAD were both f89e723, the working tree was clean, and previous local changes remained in stash@{0}. The audit did not modify the owner's Windows working tree.

## Independent automated verification

After adding the atomic data-refresh regression tests in an isolated audit copy:

- Python unittest suite after the follow-up bundle-publication fix: **150 passed, 0 failed**.
- Node suites: **40 tests; 37 passed, 0 failed, 3 skipped**. The skipped tests are separately gated live NHTSA requests.
- Source registry validator: passed (20 sources; 5 approved-status entries).
- OEM coverage validator: passed (4 manufacturers; 6 technical domains; no OEM-completeness claim).
- DTC source policy validator: passed (one quarantined candidate; no unapproved OEM DTC bundle).
- Technical catalog validator: passed with **zero approved records**; this is not a complete repair database.
- JavaScript syntax checks for the app, desktop and AI gateway: passed.

Live NHTSA requests could not be independently confirmed from the isolated audit environment because outbound requests failed at the network layer. This is not evidence that the official NHTSA services are unavailable. Android/iOS builds, full desktop packaging and complete browser E2E were not executed as part of this source-only audit.

## Data-refresh safety defect and remediation

The data bundle builder previously deleted the current OBDex SQLite database before it had confirmed that all source files could be downloaded, parsed and validated. It could also replace the last-known-good vehicle taxonomy with a non-empty but invalid/truncated JSON response before the shape/count checks ran.

The remediation stages incoming OBDex sources and SQLite output, validates record shapes/counts and SQLite integrity before replacement, and stages/validates the vehicle taxonomy before replacement. The build manifest is also written through a same-directory temporary file and atomic replacement. Six regression tests cover failed downloads, invalid OBDex YAML, valid SQLite replacement, invalid vehicle taxonomy, valid vehicle taxonomy replacement and manifest serialization failure.

The success-path test explicitly closes its SQLite connection in a finally block. This addresses the Windows WinError 32 observed when TemporaryDirectory tried to remove a still-open database file. The isolated suite passed after that test correction; the owner should still rerun it on Windows after syncing the commit.

## Repository hygiene

Commit f89e723 included api-test-results.log and epa-build-test.log. The first is a ten-test synthetic mock-server report, not a live NHTSA run. The second contains a Windows filesystem path and an SSL certificate-chain traceback. They are generated local diagnostics, not application source; this commit removes them from the branch and ignores those exact filenames.

## Product capability boundaries

The code provides a meaningful cross-platform preview, but it does not establish production readiness. The local Ollama provider is implemented in the Electron desktop shell only. The Android OBD-II path is limited to generic read-only functions and has not been validated on physical ELM327 hardware or a real vehicle. NHTSA recalls and complaints are make/model/year aggregates, not VIN-specific eligibility determinations; complaints are not confirmed defects. The EPA dataset is U.S.-market fuel-economy information, not repair specifications. The technical-record catalog has no approved records. Supabase migrations and client foundations exist, but no owner production project is deployed and the OpenAPI document is a contract, not a live backend.

## Remaining owner-controlled / external gates

- Persistent Android signing key and protected CI secrets.
- Apple signing/provisioning and desktop signing/notarization.
- Production Supabase provisioning, reviewed RLS configuration and deployment.
- Physical ELM327/vehicle validation.
- Licensed OEM repair, wiring, torque, capacity and parts datasets.
- Production billing provider setup, legal review and independent security audit.
- Production backup/restore drill.

This audit is not a penetration test, legal opinion, OEM data certification, hardware test or production release approval.


## Follow-up consistency correction

A second pass identified a related multi-file consistency edge case: although the vehicle taxonomy and OBDex database were each individually staged safely, the previous `main()` orchestration could publish the new vehicle taxonomy before the OBDex build and manifest had completed. If the later step failed, the installed files could belong to different data generations while the previous manifest remained.

The builder now stages the vehicle taxonomy, OBDex SQLite database and manifest together under one unique directory on the destination filesystem. It verifies the staged hashes and installs the manifest last as a commit marker. The publish helper keeps previous copies during promotion and rolls back already-replaced files if a later replacement fails (including a simulated Windows file-lock failure). This is rollback-safe multi-file publication; it is not claimed to be a single atomic filesystem-wide swap, and readers could briefly observe promotion in progress.

The final isolated regression suite now reports **150 Python tests passed, zero failed**. The Node offline suite reports **40 tests: 37 passed, zero failed, three opt-in live NHTSA tests skipped**. Source/OEM/DTC/technical-catalog validators remain green.


## Follow-up AI diagnostic-history integration — 2026-12-28

The local Ollama provider and online AI gateway now receive a curated subset of the selected vehicle's persisted diagnostic sessions. The app forwards up to three recent sessions, standard DTC codes extracted from `dtc-read` events, the latest saved Freeze Frame summary and up to five timestamped PID samples per session. Raw serial responses and identifying fields are excluded from this session-history block. Local and online model boundaries apply their own allowlists; the online gateway validates session count, code syntax, timestamps, sample count, fixed PID keys and metric ranges.

The system prompt/UI distinguish historical records from current/live ECU state. This is important because completed-session RPM/speed/temperature values are not real-time telemetry, and a previously recorded DTC does not establish that the fault is currently active.

Commit: `3a70c3cbbb9ce327f7ca237dcf1ff4027a6d2965`.

Exact-head Actions on that commit:
- Automotive AI quality gate (push and PR): success.
- Backend PostgreSQL integration (push and PR): success.
- PWA build (push and PR): success.
- Android debug APK build: success; generated artifact is debug-signed, not stable owner-signed.
- CodeQL workflow: success, but an unresolved Android missing-certificate-pinning alert remains.
- Platform preview: queued at last poll; no completed E2E/preview result is claimed.

The PWA and Android debug artifacts were generated from this exact commit. These artifacts are for preview/testing only, not a production deployment or update-safe release.
