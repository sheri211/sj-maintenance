# SJ Maintenance — Autonomous Execution Checkpoint

**Checkpoint date:** 2026-12-28  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Working branch:** `feature/automotive-ai-core`  
**Pull request:** #12 → `main` (open; not merged)  
**Product:** SJ Maintenance — Global Automotive Intelligence Platform  
**Current code baseline before this checkpoint file:** `b64b8dfef94a87ef456761b96982e685c9f75b74`

> This checkpoint records verified repository and CI facts. A passing build is not proof of physical vehicle compatibility, OEM data completeness, production readiness, or successful operation on the owner's Windows machine.

## 1. Repository audit

- Confirmed repository identity, default branch (`main`), working branch and PR #12 through GitHub.
- Inspected the recursive repository tree, PR #12 metadata/diff, parent product issue #11, README, local AI setup, automotive AI architecture, capability matrix, project status and release gates.
- The current implementation is a multi-platform hybrid: shared vanilla JavaScript/HTML/CSS web application; Android Java/WebView wrapper; Electron desktop shell; Swift/WKWebView iOS shell; PWA packaging. There is no root `package.json`; the desktop package has its own `desktop/package.json`.
- `AGENTS.md` and `docs/AUTONOMOUS_EXECUTION_STATUS.md` were absent on the audited feature-branch tree. This file establishes the required persistent checkpoint. No working tree or owner-local files were accessible in this execution environment; the remote GitHub branch was used as the source of truth.
- No changes were made to `main`; no merge, production publication, signing-secret change, paid API purchase or data deletion was performed.

## 2. Existing implementation confirmed in repository

- Personal vehicle garage, maintenance/service records, reminders, inspection records, fuel history, workshop basics and local backup/restore.
- Open-data ingestion/validation for vehicle taxonomy and generic OBD-II references with recorded source and license boundaries.
- NHTSA vPIC VIN decoding and U.S.-scope recall/complaint lookup; limitations are documented.
- Android paired Bluetooth Classic/SPP ELM327 path with read-only generic OBD-II operations, eight generic Mode 01 PIDs, selected Mode 02 Freeze Frame fields and Mode 03 DTC read. Physical adapter/vehicle verification remains outstanding.
- Optional local Ollama integration in the Electron desktop app. The bridge pins requests to loopback `127.0.0.1:11434`, validates installed models, bounds the payload and does not expose arbitrary host selection. Local mode excludes VIN, plate, customer identity, address and free-text service notes from the AI context. Model weights remain user-installed.
- Local AI falls back to deterministic offline SJ guidance when Ollama fails; it does not switch to the cloud provider in that local-enabled branch.
- The `sj-auto-expert` Modelfile is an instruction-specialized profile derived from `qwen3.5:4b`, not a fine-tune and not OEM-certified.
- The capability matrix and project status explicitly state where production deployment, hardware validation, licensed OEM content, platform signing and complete global vehicle coverage are not available.

## 3. Work performed in this execution

- Audited PR #12 and issue #11 against the master requirements.
- Investigated a failing Chromium E2E accessibility/design-quality gate. The workflow logs showed the app flows, mobile-width checks and assistant evaluation (27/27) ran before the contrast audit crashed.
- Root cause was in the E2E test helper's computed CSS color parser, not evidence of an application color defect: Chromium emitted modern `color(srgb ... / alpha)` values and transparent `rgba(..., 0)`; the test treated modern normalized sRGB channels as 0–255 and then had a malformed escaped fallback matcher.
- Updated `tests/e2e/smoke.mjs` to normalize modern sRGB channels and parse legacy RGB/RGBA numeric channels correctly. The final implementation commit for this correction is `b64b8dfef94a87ef456761b96982e685c9f75b74`.
- Ran a focused Node parser check for `color(srgb ...)`, `rgba(0, 0, 0, 0)`, `rgb(...)` and `rgba(..., alpha)`; all four forms parsed as expected.
- Earlier failed preview run #82 and #84 have been retained as evidence; neither is hidden or represented as a passing release.

## 4. CI evidence

### Previous verified commit: `433a000bee80aed42c6e7fbbf585201506362d82`

- Automotive AI quality gate: push run #23 and PR run #24 passed. These include source/capability policy validation, Python regression tests, JavaScript syntax checks, gateway/cloud-sync/local-AI Node tests and offline asset preparation.
- Web PWA workflow #108 passed.
- CodeQL workflow #91 passed for Python, JavaScript/TypeScript and Java/Kotlin.
- Android APK workflow #376 passed: JavaScript syntax, pinned open-data preparation, Gradle debug APK build, APK signature verification/build manifest and artifact upload all completed successfully.
- Platform preview workflow #84 failed during E2E because the E2E color parser still mishandled transparent RGBA after the first parser revision. The underlying application-flow checks before that parser error passed; the package/publish stages were skipped due to the failure.

### Current code baseline: `b64b8dfef94a87ef456761b96982e685c9f75b74`

The corrected parser triggered fresh workflow runs:
- Platform preview release #85: `52296238468` — in progress at last inspection.
- Android APK #377: `52296238406` — queued/in progress at last inspection.
- Automotive AI quality gate #25: `52296238388` — in progress at last inspection.
- Earlier PR PWA and CodeQL results apply to the immediately preceding code commit; reruns for the current SHA must be checked before being called current-head evidence.

No final result is recorded for these current-head runs until GitHub reports their completed conclusions.

## 5. Outstanding work and blockers

### Engineering work still required
- Re-run and pass full Chromium E2E after the CSS parser correction; verify package/publish jobs on the same head.
- Inspect current-head artifacts and manifests, verify package contents and calculate SHA-256 for each available deliverable.
- Continue reviewing local AI safety and request cancellation/streaming/resource management gaps; current implementation uses bounded non-streaming requests and a 45-second timeout.
- Verify that UI redesign acceptance criteria are met across all main screens and platforms; PR #12 includes a visual cleanup, not yet proof of the complete screen-by-screen redesign required by issue #11.
- Keep the capability matrix, release gates, project status and this checkpoint synchronized with actual code and test evidence.
- Validate data-source license obligations and technical-record applicability before distributing additional datasets.
- Review dependency alerts/dependency review configuration and security/privacy boundaries.

### Owner-controlled or physical prerequisites
- Real Windows/Ollama installation and inference on the owner's machine, including model revision, quantization, RAM/VRAM usage and offline network-observation evidence.
- Physical ELM327/VCI adapters and representative vehicle/ECU combinations for hardware-in-loop testing.
- Permanent owner-controlled Android signing keystore and protected GitHub Actions secrets for update-safe owner-signed releases.
- Apple Developer signing/provisioning for installable signed iOS distribution.
- Owner-controlled Supabase project, keys, deployment, account controls, operational monitoring and real multi-device sync/restore checks.
- Commercial/OEM data agreements or appropriately licensed sources for repair procedures, wiring, torque tables, parts fitment and broad manufacturer-specific diagnostic coverage.
- Independent production security, privacy, licensing and operational review.

These prerequisites must not be simulated or marked complete by code-only tests.

## 6. Git and release state

- Working branch: `feature/automotive-ai-core`.
- PR #12 remains open against `main`; it has not been merged.
- `main` was not modified by this execution.
- Stable work was committed to the designated feature branch through GitHub. No force-push was used.
- Current code SHA at this checkpoint: `b64b8dfef94a87ef456761b96982e685c9f75b74`. This checkpoint file itself is a separate documentation commit and will therefore advance the branch SHA.

## 7. Exact next actions

1. Inspect run #85 and run #377 to completion; fetch logs for any failed job and fix the root cause without weakening tests.
2. Confirm current-head Automotive AI, PWA and CodeQL results for the checkpoint commit.
3. Download each available CI artifact; inspect APK signing metadata, Windows installer/portable executables and PWA contents; calculate SHA-256 hashes.
4. Update `docs/PROJECT_STATUS.md`, `docs/CAPABILITY_MATRIX.md` and release notes only where the latest evidence supports a change.
5. Continue the remaining repository audit and integration/security checks. Do not mark physical or owner-controlled gates complete without the corresponding evidence.
6. Re-check PR #12 state and leave it unmerged; the owner explicitly retains main-branch merge authority.

## 8. Completion status

**Not complete. Not a production release.** Several automated gates have passed on earlier commits, but the latest full preview E2E gate is being re-run after the test-parser correction. Physical Windows/Ollama execution, physical OBD validation, owner signing, production cloud deployment, licensed OEM content and independent production review remain outstanding. Any final report must preserve these limitations.


## 9. Verified multi-platform preview release — 2026-12-28

**Preview:** `preview-91`  
**Release page:** https://github.com/sheri211/sj-maintenance/releases/tag/preview-91  
**Release target commit:** `0ae4941f603cad772a798073ea632e883cb22e6f`  
**Release ID:** `500881211`  
**CI workflow:** Platform preview release #91 (`52296594652`) — `success`.

All jobs in the release workflow completed successfully:
- Test job: source registries and open-data bundle, Python regression suite, JS syntax, gateway/cloud-sync/local-AI Node tests, Chromium end-to-end flows and accessibility/design-quality floor, PWA package — success.
- Android: APK build, signature verification and upload — success.
- iOS: unsigned IPA build and iOS simulator launch with a persisted vehicle record — success.
- Windows: Electron launch, storage/restart workflow checks and Windows Setup + Portable packaging — success.
- macOS: Electron launch/storage checks and DMG packaging — success.
- Linux: AppImage and DEB packaging — success. The Electron desktop launch/encrypted-storage runtime check is explicitly skipped on Linux in the workflow.
- Publish: all six release artifact groups were downloaded; SHA256SUMS generated; GitHub pre-release publication — success.

Release assets visible on the GitHub release page:
- `SJ-Maintenance-1.5.0-Android.apk`
- `SJ-Maintenance-1.5.0-Windows-Setup.exe`
- `SJ-Maintenance-1.5.0-Windows-Portable.exe`
- `SJ-Maintenance-1.5.0-Mac.dmg`
- `SJ-Maintenance-1.5.0-Linux-amd64.deb`
- `SJ-Maintenance-1.5.0-Linux-x86_64.AppImage`
- `SJ-Maintenance-1.5.0-iOS-unsigned.ipa`
- `SJ-Maintenance-1.5.0-Web-PWA.zip`
- `SHA256SUMS.txt`

### Release security / distribution qualifications

- Android build log explicitly states that no owner signing secrets were configured. The APK is signed with a temporary Android Debug certificate (SHA-256 certificate digest: `07f1559d41d2deed43a6ea8b099cc672bbe20d09087f64b96bf0a30103d33575`). It is installable for testing but cannot reliably update an existing app signed with another key.
- Windows build log states that no code-signing certificate was configured; Windows Setup and Portable executables are unsigned.
- macOS packaging succeeded but notarization was skipped because notarization credentials/options were unavailable. The DMG is not notarized.
- iOS artifact is explicitly unsigned. It is not a normal App Store/TestFlight install package.
- The release is marked as a GitHub **pre-release**, not a production/stable release.
- The EPA public bulk endpoint returned HTTP 503 during the build. The pipeline skipped EPA data, and the application is expected to label the EPA catalog unavailable rather than showing fabricated records.
- The source/capability policy, Python regressions, local AI/gateway/cloud sync test commands and CodeQL were green on the latest feature-branch head at the time checked. Dependency Review was intentionally skipped because the repository variable `SJ_ENABLE_DEPENDENCY_REVIEW` is not set to `true`.

### Latest Git state and next actions

- Release code target SHA: `0ae4941f603cad772a798073ea632e883cb22e6f`.
- Branch: `feature/automotive-ai-core`.
- PR #12 remains open against `main`; it was not merged.
- Issue #11 remains open.
- No production release was created.

The release workflow is now green and the preview deliverables are published. The overall product Definition of Done remains **not complete**. Outstanding work includes: actual Windows/Ollama validation on the owner's machine, robust model cancellation/streaming/resource management, completion of the full exact-fitment and provenance-backed AI knowledge pipeline, licensed OEM source coverage, physical ELM327/vehicle validation, real Supabase deployment/account isolation/multi-device sync verification, owner-controlled signing and notarization, deeper independent security/privacy review, full-screen before/after design evidence, and measured retrieval/fitment/unsupported-claim evaluation beyond the current 27/27 offline assistant evaluation. Do not equate green CI or the preview release with production readiness.


## 2026-12-29 continuation checkpoint — latest verified state

- Re-audited repository metadata, PR #12, the feature branch, project status and latest workflow runs.
- Current feature head at audit time: `b22b316af860d341a94385adffb28bf74c5cbb44`; PR #12 remains open/unmerged. No change was made to `main` and no merge was performed.
- Verified latest feature-head CI: Platform Preview #187, Android APK #466, Automotive AI quality gate #224, Web PWA #249, PostgreSQL integration #170 and CodeQL #188 all completed successfully. Dependency Review #153 was skipped and is not considered a pass.
- Confirmed Preview 187 is now published with Windows, Android, iOS unsigned, macOS, Linux and PWA assets: https://github.com/sheri211/sj-maintenance/releases/tag/preview-187
- Reviewed the provider integration PR description and diff: the generic read-only provider connector, secure native credential vaults, explicit AI opt-ins, bounded JSON mapping and credential rollback hardening are present. Exact fitment matching and vendor-specific licensed adapters are still absent.
- Updated `docs/PROJECT_STATUS.md` with this audit, exact CI evidence, latest preview and explicit remaining owner-controlled gates.
- No owner secrets, signing keys, paid API accounts, cloud tenants, physical adapters or vehicles are available in this repository session. These dependencies were not fabricated or bypassed.

### Remaining Definition-of-Done blockers

1. Official licensed provider integrations and exact vehicle fitment verification.
2. Rights-cleared OEM technical records with exact vehicle applicability.
3. Real VCI/vehicle validation and separately engineered ABS/SRS/TCM/UDS capability; not implemented by generic ELM327 tests.
4. Owner-provisioned Supabase deployment, migrations/configuration and real two-device sync tests; current cloud payloads are not end-to-end encrypted.
5. Owner-controlled AI gateway deployment and server-side API secret management.
6. Permanent Android signing key, Apple signing/provisioning, macOS notarization and Windows code-signing identity.
7. Dependency Review activation, certificate-pinning remediation and independent security/privacy/license/recovery reviews.

### Safety / release decision

Preview 187 is an evaluation pre-release, not a production-ready final release. Do not claim complete OEM coverage, advanced multi-module diagnostics, production cloud sync, signed commercial distribution or physical OBD compatibility until the corresponding gates are evidenced. Never add guessed torque, fluid, wiring, fitment or diagnostic records to make coverage appear complete.
