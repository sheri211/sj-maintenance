# SJ Maintenance â€” Autonomous Execution State

**Checkpoint date:** 2026-12-28  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Branch:** `feature/automotive-ai-core`  
**PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12) â€” open, not merged  
**Latest verified implementation HEAD before this checkpoint:** `fceed6a4dbf7cacc464b1738a50b27eabd3a1d8c`  
**Documentation-only branch head at the latest checkpoint:** `04104976018c575cc9d4719dc2b3c4b286d70b2f`

## Workspace and change-control status

The GitHub remote and PR were verified. The branch head matches PR #12. All changes in this execution were made on `feature/automotive-ai-core` using non-forced fast-forward updates. `main` was not changed. The PR was not merged and no public production release or paid action was performed.

The current Codex screen supplied by the owner showed `~\Desktop\SJ-Codex-Lab`, which is not the SJ Maintenance repository. Do not run SJ Maintenance instructions from that window. The correct local Windows path remains `C:\Users\sj\Desktop\SJ-Maintenance-Work`. The Windows create/read/delete write test passed previously; the sandbox's earlier write error is not an owner-controlled filesystem blocker.

## Work completed since baseline 3bbf896

### Test fixture and integration test corrections

- Replaced the prior mock server with a factory-based test fixture. Importing the module does not open a port; tests use an ephemeral loopback port and close the listener.
- Marked every response as synthetic and removed real-looking BMW identity and invented MPG values.
- Added validation and explicit HTTP responses for malformed input, unsupported methods and unknown routes.
- Replaced callback-style logging with awaited `node:test` cases that assert status, headers and JSON bodies. Test failures return a non-zero process exit.
- Added live NHTSA smoke-test cases for vPIC, recalls-by-vehicle and complaints-by-vehicle.
- Added those tests to the Automotive AI quality workflow and added an advisory live-test step. The advisory step does not block offline quality gates, but its failure is surfaced as a workflow warning.
- Added one retry for transient server statuses and network errors in the live test helper.

### Native Android NHTSA transport hardening

The existing Android adapter already called the official NHTSA vPIC extended VIN decoder, recalls-by-vehicle and ODI complaints-by-vehicle endpoints. This checkpoint improved the shared HTTP helper to:
- accept HTTPS only and allow only `vpic.nhtsa.dot.gov` and `api.nhtsa.gov`;
- disable automatic redirects and HTTP caching;
- retain 12-second connect and 20-second read timeouts;
- cap response bodies at 4 MiB;
- retry one time for transient HTTP 408/500/502/503/504 responses or an I/O failure;
- use `getContentLength()` for compatibility with the app's minSdk 23.

The recall and complaints endpoints use make/model/model-year aggregation. They do **not** confirm individual VIN recall applicability; complaints are owner-submitted reports, not verified defects.

### Documentation and provider separation

- Phase 2 documentation describes the real Android NHTSA calls and the official FuelEconomy.gov bulk-data builder.
- The mock HTTP server is documented as test-only and must not be used as a production provider.
- The generic OpenAPI contract remains `planned-contract-only`; it is not evidence of a deployed production REST backend.
- This checkpoint and `docs/EXECUTION_BLOCKERS.md` track owner-owned requirements separately from engineering work.

## Verification evidence

### Latest exact commit at checkpoint: `4c866944ce6159a323f29df7d0ed3a0fa54c362f`

The following GitHub Actions state was observed while the run was still active:
- Backend PostgreSQL integration (PR run `52342618775`): **success**.
- Automotive AI quality gate (push run `52342612665`): source-policy validation, Python regression suite, JavaScript syntax and offline Node tests had completed successfully; live NHTSA smoke tests and final asset preparation were still in progress.
- Build SJ Maintenance Web PWA (PR run `52342618651`): in progress.
- CodeQL (PR run `52342618647`): in progress.
- Build SJ Maintenance APK (push run `52342612506`): in progress.
- Platform Preview (push run `52342612455`): in progress.
- Dependency Review was skipped by repository workflow configuration.

### Earlier live NHTSA result (commit 33e3db9)

The first advisory live run tested the endpoints from a GitHub runner. vPIC passed; the recalls endpoint returned HTTP 504 and the complaints request timed out. The step was configured as non-blocking, so those failures did not fail the overall offline quality job. The workflow was subsequently changed to display an explicit warning, and the live helper gained one retry. Do not describe the earlier run as a 3/3 live pass.

A direct public recalls request for Acura RDX model year 2012 returned two matching model-year records. This is a make/model/year result, not VIN-specific verification.

### Live NHTSA validation after retry (commit 4c866)

The advisory live-test step was executed on a GitHub Actions runner with `SJ_LIVE_API_TESTS=1`. Result:

- vPIC partial-VIN decode: **passed**.
- Recalls-by-vehicle: **failed after one retry** because both requests timed out.
- Complaints-by-vehicle: **failed after one retry** with HTTP 504.

The warning step made this outcome visible while allowing offline quality tests to complete. These two endpoint failures indicate transient/endpoint-side availability problems during the run; they do not prove the services are permanently unavailable. A direct public recalls query in a separate check returned two records for an Acura RDX 2012 make/model/year query. The Android app keeps VIN decode independent and records recall/complaint lookup errors separately, so a failed auxiliary lookup does not erase the VIN decode result.

The offline Node run on commit `4c866` reported **40 tests, 37 passed, 0 failed, 3 skipped**; the three skips are the separately-run live tests in the offline test command. The live run above is the separate network-dependent result.

The Android APK workflow on commit `4c866` completed successfully. The APK uses a runner-generated debug signing key unless the owner-provided release keystore secrets are configured; it is not an update-safe production package without that keystore.

### Current exact-head workflow status (documentation head `041049`)

- The exact implementation commit `4c866` passed the Automotive AI quality job and Android APK build.
- For the docs-only head `041049`, the Backend PostgreSQL PR run completed successfully. The Automotive AI quality and Platform Preview push runs were still in progress at the last verification; PWA and CodeQL PR checks had not all completed.
- The full platform preview is not considered complete while platform jobs remain pending/in progress or cancelled.

### Earlier test correction

An initial CI run caught an over-escaped JSON content-type regular expression in the new test file. It was replaced with a direct content-type substring assertion and the later offline Node test run passed. The test was not removed or weakened.

## Confirmed integration boundaries

- **NHTSA:** real public API calls exist in Android `MainActivity.java` for vPIC VIN decoding, recalls and ODI complaints.
- **EPA/FuelEconomy.gov:** `scripts/build_epa_bundle.py` downloads the official public dataset and creates the local SQLite bundle. A prior build saw HTTP 503 and correctly treated the dataset as unavailable; a successful fresh download still needs verification.
- **OBD-II:** generic read-only ELM327 support exists, but physical adapter/vehicle coverage has not been validated.
- **Supabase:** schema/migration foundations and tests exist; production project deployment and operational validation are not complete.
- **Backend:** OpenAPI remains a planned contract, not a deployed backend service.
- **OEM data:** no complete, licensed global OEM repair/wiring/torque catalogue is present.

## Current stage

**In progress:** validate the exact `4c866944ce6159a323f29df7d0ed3a0fa54c362f` Actions run, inspect any failures, and continue the independently executable engineering work. Do not create a final completion report while CI, provider verification, platform validation and production blockers remain open.

## Remaining engineering work (not owner-only blockers)

1. Complete exact-head CI and resolve genuine failures.
2. Confirm one-retry live NHTSA tests and record endpoint-level results.
3. Re-run the EPA bulk-data builder successfully against the official source and verify the resulting SQLite integrity/manifest.
4. Continue implementing backend routes, authentication/authorization, tenant isolation and Supabase deployment automation without using production secrets in client code.
5. Review the NHTSA adapter's user-facing retry/error behaviour and rate limiting.
6. Continue Android, Windows, iOS and PWA verification, including platform launch and encrypted-storage checks.
7. Reassess fleet/marketplace and subscription implementation as engineering tasks; do not treat unfinished code as a request for the owner to supply credentials.

## Owner-controlled items

See `docs/EXECUTION_BLOCKERS.md`. These are limited to credentials/accounts, legal agreements, physical hardware, production environment provisioning and independent external sign-off. Never request passwords or private keys in chat and never commit secrets.

## Safe local resume commands

Run in a new PowerShell window; do not use the Codex session currently opened in `SJ-Codex-Lab`.

```powershell
Set-Location "C:\Users\sj\Desktop\SJ-Maintenance-Work"
Get-Location
git rev-parse --show-toplevel
git remote get-url origin
git branch --show-current
git status --short --branch
git fetch origin feature/automotive-ai-core
git rev-list --left-right --count HEAD...FETCH_HEAD
```

Only fast-forward the local branch after confirming the working tree is clean and the current branch is `feature/automotive-ai-core`:

```powershell
git merge --ff-only FETCH_HEAD
```

Never reset, clean, rebase destructively or overwrite uncommitted local work.


# Current session verification (2026-12-28)
The offline Node.js fixture tests and live API connectivity were verified in this execution session.

**JavaScript/Node.js test results:**  
- `tests/sj-api-integration.test.cjs`: 10 tests, 10 passed (mock server fixture validation)  
- `tests/cloud-sync.test.cjs`: 12 tests, 12 passed (cloud backup/sync scenario testing)  
- `tests/live/nhtsa-api.smoke.test.mjs`: 3 tests, 3 passed (live NHTSA API connectivity verified):  
  - vPIC partial-VIN decode: **passed**  
  - recalls-by-vehicle: **passed**  
  - complaints-by-vehicle: **passed**  
These results contradict earlier CI observations of timeouts and HTTP 504 errors.


## Follow-up verification — 2026-12-28 — commit fceed6a

### Data refresh safety

- The open-data builder now stages OBDex source downloads and the replacement SQLite database under unique temporary paths.
- The staged database must pass schema population, minimum record counts and SQLite integrity validation before replacing the installed database.
- Vehicle taxonomy is staged and checked as valid JSON with expected makes/models collections and conservative minimum counts before replacement.
- The source manifest is written through a same-directory temporary file and atomic replacement.
- Six regression tests cover download failure, malformed YAML, database integrity/success, vehicle-taxonomy validation and manifest write failure.
- The successful SQLite test closes its connection explicitly in a finally block. This addresses the Windows WinError 32 observed when TemporaryDirectory attempted to delete an open database file.
- The two machine-specific diagnostic logs were removed from the repository and their exact names are now ignored.

### Verification evidence for the isolated source snapshot

- Python unittest: **146 passed, 0 failed**.
- Node offline suite: **40 tests, 37 passed, 0 failed, 3 skipped**. The three skips are opt-in live NHTSA requests.
- Source registry: passed (20 sources; 5 approved-status entries).
- OEM coverage contract: passed (4 manufacturers; 6 domains; no completeness claim).
- DTC source policy: passed (one quarantined candidate; no unapproved OEM DTC bundle).
- Technical catalog contract: passed with zero approved technical records.
- Python compile checks and JavaScript syntax checks: passed.

These isolated checks are not a Windows hardware/runtime certification and do not replace the target checkout rerun.

### Exact-head GitHub Actions state observed

For commit `fceed6a4dbf7cacc464b1738a50b27eabd3a1d8c`:

- Backend PostgreSQL integration: **success**.
- Automotive AI quality gate: source-policy checks, Python tests, JavaScript syntax and Node tests completed successfully; live NHTSA advisory step was still running at the last poll.
- Platform preview: data preparation/test job was still running at the last poll.
- Android APK build: build job was still running at the last poll.
- Dependency Review: skipped by repository workflow configuration.

Do not infer a complete preview or release from in-progress jobs. Live NHTSA, Android packaging and desktop/iOS release evidence must be reported separately.

### Security and delivery notes

- The CodeQL review still contains an Android transport comment about certificate pinning. Host allowlisting and HTTPS are present, but no stable, verified SPKI pin set with a rotation process has been established; the alert has not been suppressed or falsely marked fixed.
- PR #12 remains open and unmerged. The main branch was not changed.
- Owner-controlled signing, production Supabase, physical ELM327/vehicle validation, licensed OEM datasets, payment provisioning and independent security/legal reviews remain release gates.
- This commit improves data-ingestion safety; it does not make SJ Maintenance production-complete.


# Superseding execution checkpoint — 2026-12-28 — `3a70c3c`

This checkpoint supersedes earlier "current stage" and exact-head status sections above. The exact branch HEAD for this checkpoint is `3a70c3cbbb9ce327f7ca237dcf1ff4027a6d2965`; PR #12 remains open and unmerged against `main`.

## Engineering changes on this branch

### Open-data bundle
- OBDex source files, generated SQLite database, vehicle taxonomy and manifest are staged together on the destination filesystem.
- The builder validates YAML/JSON shape, conservative record-count floors, SQLite integrity and manifest hashes before promotion.
- The manifest is installed last as the generation commit marker.
- If a later file replacement fails, already replaced files are rolled back from staged previous copies. This is rollback-safe multi-file promotion, not a single filesystem-wide atomic swap; readers could briefly observe promotion.
- Ten targeted regression tests cover download/parse failures, prior bundle preservation, success, hash consistency and simulated Windows file-lock rollback.
- The test explicitly closes SQLite handles, addressing the Windows `WinError 32` encountered on the earlier test version.

### Automotive AI diagnostic history
- The active vehicle's three most recent saved OBD diagnostic sessions are now supplied to both local Ollama and the online AI route.
- The context is curated from stored events only: DTC codes, one bounded Freeze Frame summary and up to five timestamped numerical samples per session.
- Raw serial/ELM responses and personal vehicle identifiers are excluded from this session-history payload.
- The online gateway validates at most three sessions, up to eight DTC codes per session, one Freeze Frame, five samples and fixed numeric PID ranges. Invalid shape, range or over-limit data is rejected.
- The AI system prompt and UI explicitly distinguish historical records from live ECU readings. A previous DTC is not evidence that the fault is active now, and a DTC is not a diagnosis.
- Regression tests cover schema bounds, invalid codes/ranges, model context separation and local-provider privacy filtering.

## Exact-head GitHub Actions evidence

All successful outcomes below are associated with exact HEAD `3a70c3cbbb9ce327f7ca237dcf1ff4027a6d2965`:

| Workflow | Run | Result |
|---|---:|---|
| Automotive AI quality gate — push | 52365064809 | success |
| Automotive AI quality gate — PR | 52365077520 | success |
| Backend PostgreSQL integration — push | 52365064807 | success |
| Backend PostgreSQL integration — PR | 52365077505 | success |
| Web PWA build — push | 52365064773 | success |
| Web PWA build — PR | 52365077490 | success |
| Android APK build — push | 52365064881 | success |
| CodeQL Security Analysis — PR | 52365077475 | success |
| Dependency Review — PR | 52365077536 | skipped by workflow configuration |
| Platform preview release — push | 52365064772 | queued at last verification; not complete |

The Automotive AI quality gate's Python regression suite, JavaScript syntax checks, gateway/cloud-sync/local-AI tests and advisory live NHTSA smoke-test step completed successfully at this HEAD. The report-advisory-failures step was skipped because the live smoke test had no reported failure in that run.

The Android artifact is a **debug-signed APK**. Its signing manifest explicitly says `stable_owner_signing=false`; it is not an update-safe production release and must not be installed over an existing production-signed package. The PWA artifact is a preview/install package, not a production hosting deployment.

## Security and production readiness — still open

- CodeQL workflow execution succeeded, but PR #12 still has an unresolved Android "missing certificate pinning" finding at `app/src/main/java/com/sj/maintenance/MainActivity.java` around line 572. HTTPS, host allowlisting, redirects disabled, timeouts and response caps exist; a stable SPKI pin set and rotation plan have not been independently established. Do not suppress or describe the finding as fixed.
- Dependency Review is skipped by repository workflow configuration.
- Technical OEM catalogue still has zero approved records.
- EPA bulk-data freshness/build on the owner's Windows environment remains unverified after the prior SSL certificate-chain failure.
- Physical ELM327/real-vehicle validation remains unperformed.
- Production Supabase is not provisioned/deployed; the OpenAPI definition remains a contract, not a live backend.
- Android reusable signing key, Apple signing, licensed OEM datasets, payment-provider onboarding, legal review, independent security audit and production restore drill remain release gates.

## Remaining executable engineering work

1. Complete the queued Platform Preview run and review the Chromium E2E results.
2. Resolve/mitigate the certificate-pinning finding through a deliberate, operationally supportable design and security review; do not guess pins.
3. Build/verify desktop packaging and test the actual Ollama workflow in an installed Electron build.
4. Continue implementing remaining Issue #11 acceptance criteria; the DTC session context is one incremental capability, not closure of the redesign/AI issue.
5. Establish a deterministic Windows test environment and rerun the ten data-bundle regressions on the owner's workstation after local synchronization.

Do not mark the application production-ready based on green CI or debug/preview artifacts.

# Current execution checkpoint — 2026-12-28 — `7c64325e1285a6fd5a25a07defa8edff9866a6ba`

This checkpoint supersedes the older exact-head status above. The verified branch ref at the time of this update was `feature/automotive-ai-core` at `7c64325e1285a6fd5a25a07defa8edff9866a6ba`. PR #12 remains open against `main`; it has not been merged.

## Changes verified on the branch after the `f89e723` checkpoint

- Open-data ingestion was extended from per-file staging to a coordinated bundle workflow. Vehicle taxonomy, generic OBDex SQLite data and the manifest are staged and validated before promotion; the manifest is written last. The publisher retains previous files and rolls back already-promoted files if a later replacement fails. This is rollback-safe multi-file promotion, not a single filesystem-wide atomic snapshot.
- EPA database/manifest publication is transactional, and duplicate EPA vehicle identifiers are rejected.
- The six initial data-bundle regressions were expanded to cover whole-bundle failure preservation, matching manifest publication and simulated replacement failure. The success-path SQLite test explicitly closes its connection before the temporary directory is removed.
- Local and online AI context now includes bounded historical diagnostic sessions and user-recorded inspection evidence. The context is allowlisted; personal identifiers, free-text inspection notes and raw ELM responses are excluded. Historical samples are not represented as current live ECU data.
- The latest AI test asserts that inspection evidence is returned with its provenance record.

## Exact-head CI evidence for `7c64325e`

| Check | Run / job | Result |
|---|---:|---|
| Automotive AI quality gate — PR | 52368196784 | success |
| Automotive AI quality gate — push | 52368191143 | success |
| Backend PostgreSQL integration — PR | 52368196798 | success; 8 PostgreSQL migration/RLS tests passed |
| PWA build — PR | 52368196919 | success |
| Android APK build — push | 52368191128 | success; debug-signed only |
| CodeQL Security Analysis — PR | 52368196895 | workflow jobs for Python, Java/Kotlin and JavaScript/TypeScript succeeded |
| Dependency Review — PR | 52368196822 | skipped by repository configuration |
| Platform preview — push | 52368191209 | still in progress at last poll; see platform results below |

The platform-preview test job completed successfully and reported **158 Python tests passed**. Its Chromium PWA E2E checks passed for vehicle save, Jalali date conversion, reminder status, fuel calculation, work orders/inventory/payment/invoice flows, offline assistant, diagnostic-session persistence, backup/restore, tampered-backup rejection, vehicle catalogue search, DTC/PID search, keyboard suggestions, 360px layout and both theme contrast/touch-target checks.

The Windows, macOS and Linux desktop packaging jobs completed successfully. Their Electron E2E runs exercised the trusted `sj://` origin, OS-protected token storage, encrypted records, restart persistence, logout cleanup, offline data and refusal to overwrite unreadable data. Android packaging completed successfully. The iOS unsigned device build and stored-vehicle simulator test completed successfully; an iOS preview artifact (artifact ID `18082330245`) was visible, but the platform-preview workflow/job had not yet reported a terminal success state at the last poll. Therefore this checkpoint does not label the full platform-preview workflow complete.

The Automotive AI quality-gate logs show that the three opt-in live NHTSA smoke tests (vPIC partial-VIN decode, model-year/make/model recalls and aggregate complaints) passed on this head. They are advisory external API checks; recalls/complaints remain aggregate model-year results, not VIN-specific eligibility determinations. The offline run skips these live checks by design.

## Data availability and artifact limitations

- The official EPA bulk endpoint returned HTTP 503 during the Android/preview data-preparation job. The builder correctly marked the EPA catalogue unavailable and did not substitute stale or fabricated data. EPA data freshness is therefore not verified for this build.
- The Android APK was signed with a temporary CI debug key because owner release-signing secrets are not configured. It is not an update-safe production release.
- The iOS artifact is unsigned and is not an App Store distribution build.
- Desktop and PWA artifacts are preview packages, not signed commercial releases or a production hosting deployment.

## Security findings and release gates

- The separate GitHub Advanced Security CodeQL check `161977811749` was failing at this head because of the current Android missing-certificate-pinning finding in `MainActivity.java` around line 572. The CodeQL Analysis workflow itself completed its language jobs successfully; that does not make the security finding resolved.
- HTTPS-only requests, host allowlisting, redirect disabling, timeouts and response-size limits are present. No stable SPKI pin set and documented rotation mechanism has been validated for the third-party NHTSA endpoints. Do not invent certificate pins or dismiss the finding as fixed.
- Dependency Review remains skipped by configuration.
- The technical OEM catalogue still contains zero approved records. This is an intentional provenance/licensing gate, not evidence of complete OEM coverage.
- Production Supabase is not provisioned/deployed; the OpenAPI definition is a contract, not a live production backend.
- Physical ELM327/real-vehicle validation remains unperformed.
- Owner-controlled Android/Apple signing, licensed OEM data, production cloud provisioning, payment onboarding, legal review, independent security audit and production restore drill remain open.

## Reconciliation with the owner workstation test

The owner workstation had run the first local patch against the older `f89e723` checkout and observed a Windows `WinError 32` during cleanup of the SQLite regression test. The branch now contains an explicit `db.close()` in a `finally` block, and the platform-preview test job at `7c64325e` passed the 158-test Python suite. This is evidence for the current remote branch only; it does not mean the owner's local modified checkout has been synchronized. Preserve the local uncommitted patch changes and stash until a reviewed synchronization plan is performed.

## Remaining executable engineering work

1. Review the terminal result of platform-preview run `52368191209` and confirm all artifacts.
2. Resolve the Android certificate-pinning finding only with an operationally supported pinning/rotation design; otherwise retain the finding as open and document the compensating controls.
3. Continue Issue #11 acceptance criteria: the current evidence-context additions do not complete the full UI redesign, searchable verified knowledge pipeline, fitment evaluation, AI diagnostic test-plan output or measured quality evaluation.
4. Continue technical data coverage using only sources with verified redistribution rights and exact vehicle applicability.
5. Establish a repeatable Windows/Python version matrix and rerun the latest branch tests after safely synchronizing the owner's local checkout.

Do not describe this branch as production-ready. Green CI, successful preview packaging and public API smoke tests do not establish signed release readiness, licensed OEM coverage, physical vehicle compatibility or production cloud operation.


## Superseding exact-head checkpoint — `e3113467d9210bf90f53b357725e43268d54cad6` — 2026-12-28

This checkpoint supersedes earlier statements in this file about the latest branch head and workflow state. It was captured from the GitHub branch and Actions runs for the exact head below.

- Repository: `sheri211/sj-maintenance`
- Branch: `feature/automotive-ai-core`
- Exact head: `e3113467d9210bf90f53b357725e43268d54cad6`
- PR #12: open, targets `main`, not merged.
- No changes were made to `main`; no force-push or PR merge was performed.

### Exact-head verification

| Verification | Run | Result |
|---|---:|---|
| Automotive AI quality gate — PR | 52377507034 | success |
| Backend PostgreSQL integration — PR | 52377507033 | success |
| CodeQL Security Analysis — PR | 52377507032 | success; language jobs completed successfully |
| PWA build — PR | 52377507010 | success |
| Automotive AI quality gate — push | 52377496941 | success |
| PWA build — push | 52377496836 | success |
| Android APK build — push | 52377497307 | success |
| Dependency Review — PR | 52377507018 | skipped by repository configuration |
| Platform preview — push | 52377496885 | in progress at last check |

The exact-head Automotive AI quality job reported **163 Python tests passed, zero failed**. Its Node offline command reported **61 tests: 58 passed, zero failed, three skipped**; those three are the opt-in live NHTSA cases. The separate advisory live NHTSA command reported **3/3 passed**: vPIC partial-VIN decode, model-year/make/model recalls, and aggregate complaints. The latter two remain aggregate lookups, not VIN-specific determinations.

The Python regression output explicitly closed SQLite connections in the successful data-builder test; the current branch therefore contains the Windows handle-close correction that the older local `f89e723` checkout did not contain. The later bundle-publication implementation also stages vehicle taxonomy, OBDex SQLite and manifest together, installs the manifest last, and attempts rollback when promotion fails. This is rollback-safe multi-file promotion, not a single filesystem-wide atomic swap.

The platform-preview run's test job passed. At the last job-level poll, Linux desktop packaging and Android had succeeded; iOS simulator verification and Windows/macOS desktop packaging were still in progress. Do not mark the entire preview workflow successful until it reaches a terminal success state.

The latest exact-head logs show the EPA catalogue being marked unavailable rather than populated with unverified/stale data. Fresh EPA dataset availability is not established. CI artifacts remain preview/debug outputs: the Android APK is not confirmed owner-signed, and the iOS build is unsigned.

### AI retrieval evaluation boundary

The current deterministic offline retriever fixture sets contain 27 Persian cases (25 in-domain, 2 abstentions) and 31 English cases (28 in-domain, 3 abstentions). The exact-head quality log matched 27/27 Persian routes and 31/31 English routes. These are fixture-routing regression results only; they are not LLM diagnostic accuracy, OEM fitment validation or evidence of safe repair outcomes.

### Remaining release and engineering gates

- The technical-record catalogue still contains zero approved OEM records; licensed, exact-fitment technical content remains unavailable.
- Physical ELM327 and real-vehicle validation has not been performed.
- Production Supabase is not provisioned/deployed; the OpenAPI definition remains a contract, not a live backend.
- Android/Apple/desktop commercial signing, production hosting, payment onboarding, legal review, independent security audit and production restore drill remain open.
- A previously documented Android certificate-pinning security finding must remain under review until a supported pinning/rotation design is verified; HTTPS and host allowlisting alone do not prove certificate pinning.
- Continue Issue #11 acceptance criteria; do not close it based solely on green deterministic regression checks.

Do not describe the project as production-ready. Green unit tests, preview packaging and public API smoke tests do not establish licensed OEM coverage, physical vehicle compatibility, production cloud operation or signed release readiness.
