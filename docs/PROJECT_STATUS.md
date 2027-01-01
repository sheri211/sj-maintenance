# SJ Maintenance — Project Status

> **Current verified checkpoint — 2027-01-02:** See [Execution Checkpoint 2027-01-02](EXECUTION_CHECKPOINT_2027-01-02.md). Preview 598 was published from feature head `a95d16c4619483a93bbfc6a456d12989a826485f`; Automotive AI quality gate #635, Android APK #759, Backend PostgreSQL #270 and all seven Platform Preview #598 jobs passed. Live Supabase migrations 015/016 are applied; 23/23 SJ tables retain RLS and Performance Advisor reports zero warnings. PR #12 remains open/unmerged; the branch is 555 commits ahead and 37 behind `main`. Signing, provider credentials and production gates remain outstanding.


**Last updated:** 2027-01-02  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Default branch:** `main`  
**Verified main commit:** `399698edd802b68b60deb69f361759083e87bb6c`  
**Working branch:** `feature/automotive-ai-core`  
**Latest published preview:** [Preview 598](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598), built from `a95d16c4619483a93bbfc6a456d12989a826485f`  
**Latest feature-branch documentation head:** `ae77dd100479a5e6641d64927a61db5cbe4b3bc7`  
**Promotion PR:** [#12 — open, not merged](https://github.com/sheri211/sj-maintenance/pull/12)  
**Latest downloadable build:** [SJ Maintenance 1.5.0 Preview 598](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598)

> Preview 157 is a published multi-platform **pre-release**. It is not a stable, commercially signed, OEM-certified or production-approved release. The feature branch remains separate from `main`; no merge has been performed.

## Historical feature-branch build — Preview 187 (superseded by Preview 598)

- Release source: `30d3df5f8fddf54599aa84d868d83d748f5dd3ec`.
- [Preview 187 release assets](https://github.com/sheri211/sj-maintenance/releases/tag/preview-187).
- [Platform Preview workflow #187](https://github.com/sheri211/sj-maintenance/actions/runs/52505513901) completed successfully. All seven jobs passed: common tests, Android, Linux desktop, iOS simulator/package, macOS desktop, Windows desktop and publication.
- [Automotive AI quality gate #224](https://github.com/sheri211/sj-maintenance/actions/runs/52505522042), [Web PWA #249](https://github.com/sheri211/sj-maintenance/actions/runs/52505522086), [Android APK #466](https://github.com/sheri211/sj-maintenance/actions/runs/52505513910), [PostgreSQL integration #170](https://github.com/sheri211/sj-maintenance/actions/runs/52505522038) and [CodeQL #188](https://github.com/sheri211/sj-maintenance/actions/runs/52505522070) passed. Dependency Review #153 was skipped.
- The published release contains Windows Setup and Portable executables, Android APK, unsigned iOS IPA, macOS DMG, Linux DEB/AppImage, Web PWA ZIP and SHA256SUMS.
- The deterministic diagnostic safety triage module is included in the offline app shell and PWA cache; regression tests cover selected oil-pressure, over-temperature, transmission and system-voltage DTC handling, historical-code provenance and unsupported-code behavior.
- The local AI diagnostic protocol now requires vehicle applicability, evidence/provenance, cautious hypotheses, safe next tests and stop-driving criteria. This is prompt/context and deterministic safety logic; it does not retrain model weights or prove diagnostic accuracy on real vehicles.
- User-entered vehicle profile specifications are explicitly treated as unverified unless independently sourced. They must not be presented as OEM-confirmed values.

### Release and validation limitations

- The release is a **pre-release**, not a stable or commercial production release.
- Android signing must be checked against the owner-controlled permanent release keystore before update-safe distribution; a temporary debug signature is not a production signing identity.
- Windows packages are not represented as commercially code-signed; macOS notarization and iOS distribution signing remain separate release requirements. The iOS IPA is explicitly unsigned.
- CI tests and simulator runs do not establish physical ELM327/vehicle compatibility. No physical adapter/vehicle validation is claimed.
- The CodeQL workflow has a known Android NHTSA HTTPS certificate-pinning warning; HTTPS-only transport, host allowlisting, redirect restrictions and response caps do not replace certificate pinning or an independent security review.
- OEM repair manuals, wiring diagrams, torque specifications, verified parts fitment and global VIN-specific configuration are not comprehensively licensed or present.
- Production Supabase deployment, end-to-end encryption of cloud backup payloads, and real two-device operational validation are not established.
- No production penetration test, legal/license sign-off or complete automotive diagnostic certification is claimed.

The current working source is ahead of `main`; it must not be represented as already merged or stable.

## Current verified build — Preview 598 (2027-01-02)

- Source: `a95d16c4619483a93bbfc6a456d12989a826485f`.
- [Preview 598 assets](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598).
- [Automotive AI quality gate #635](https://github.com/sheri211/sj-maintenance/actions/runs/53165332926): success — 212 Python tests; 154 Node tests (151 passed, 0 failed, 3 skipped); live NHTSA 3/3.
- [Android APK #759](https://github.com/sheri211/sj-maintenance/actions/runs/53165333077): success, Debug certificate (not owner-signed).
- [Platform Preview #598](https://github.com/sheri211/sj-maintenance/actions/runs/53165332901): all seven jobs passed and release published.
- [Backend PostgreSQL integration #270](https://github.com/sheri211/sj-maintenance/actions/runs/53165245830): success for migrations 015/016 and tenant/invitation/entitlement regression suite.
- Live Supabase: 23/23 SJ tables have RLS; direct per-row `auth.uid()` calls in public policies = 0; Performance Advisor warnings = 0; 11 authenticated SECURITY DEFINER warnings remain under documented review.
- Exact divergence from `main`: 555 ahead / 37 behind. PR #12 remains open/unmerged.
- Platform signing remains incomplete: Android Debug, Windows unsigned, macOS ad-hoc/not notarized, iOS unsigned; Linux encrypted-storage E2E is skipped without an OS keyring.
- Owner-side credentials and setup: [Owner Setup Required](OWNER_SETUP_REQUIRED.md).

## Downloadable artifacts

See [Preview 157 release assets](https://github.com/sheri211/sj-maintenance/releases/tag/preview-157) and [installation instructions](INSTALLATION.md). The release includes Windows Setup/Portable, Android APK, unsigned iOS IPA, macOS DMG, Linux DEB/AppImage, Web PWA ZIP and SHA256SUMS.

## Historical promotion and CI evidence — earlier baseline

PR #2 merged into `main` on 2026-12-28. The merged head contains the 1.5.0 cross-platform development snapshot.

Platform Preview workflow #7 ran against source commit `20edbcd009f6d7a70edca28f6a8cc14ae5719134` and completed successfully:
- Common tests and web end-to-end checks.
- Android package.
- Windows Electron package.
- macOS Electron package.
- Linux Electron package.
- iOS unsigned package and simulator smoke test.
- Preview release publication.

[Open the successful Platform Preview workflow](https://github.com/sheri211/sj-maintenance/actions/runs/50409726936).

CodeQL and PostgreSQL integration workflows also passed on that development source commit:
- [CodeQL #41](https://github.com/sheri211/sj-maintenance/actions/runs/50409726957)
- [Backend PostgreSQL integration #39](https://github.com/sheri211/sj-maintenance/actions/runs/50409726895)

The source commit is merged, but a successful CI build is not a production security audit, physical device test, or signed-store release.

## Downloadable artifacts

Preview 91 includes:
- Windows setup and portable executables.
- Android APK.
- iOS unsigned IPA.
- macOS DMG.
- Linux DEB and AppImage.
- Web PWA ZIP.
- SHA256 checksum manifest.

See [the release assets](https://github.com/sheri211/sj-maintenance/releases/tag/preview-91) and [installation instructions](INSTALLATION.md).

Signing restrictions:
- Android uses a temporary runner-generated debug signing key unless the owner configures the four protected Android signing secrets. Such an APK is not guaranteed to update an existing copy.
- The iOS IPA is unsigned and needs Apple signing/provisioning for normal installation.
- Desktop packages are not commercially code-signed/notarized in the current preview.


## Preview 91 release facts

- Android build is APK-signature verified but uses a temporary Debug certificate because owner-controlled signing secrets were not configured. It is not guaranteed to update any previously installed copy.
- Windows Setup and Portable executables were built successfully but have no code-signing certificate.
- macOS DMG was built successfully; notarization was skipped because credentials/options were not configured.
- iOS artifact is unsigned and is not an App Store/TestFlight-ready build.
- The Linux Electron package was built; its desktop launch/storage E2E step is skipped on Linux by the workflow.
- No physical ELM327/vehicle validation was performed. The E2E OBD test uses a mock protocol fixture to test persistence, not hardware compatibility.
- Local Ollama AI is implemented only for the desktop shell. The model weights are installed separately by the owner; the included Modelfile is prompt-specialization, not fine-tuning.
- The EPA data source returned HTTP 503 on this build. EPA records are deliberately not included in this release.

## Implemented in code / CI-tested

- Personal vehicle garage, service history, reminders, condition inspection records, fuel log and dashboard.
- Vehicle model/generation/engine catalogue data from pinned, attributed open sources, subject to their coverage and license terms.
- NHTSA vPIC VIN decoding and U.S.-scope recalls/complaints lookup, with stated source limitations.
- Generic OBD-II data dictionary and a restricted Android ELM327 Bluetooth Classic path.
- Eight generic Mode 01 live PIDs on the hardening branch: RPM, speed, coolant temperature, calculated load, intake manifold pressure, intake air temperature, throttle position and control-module voltage.
- Selected Mode 02 Freeze Frame fields and Mode 03 DTC read.
- Offline Persian automotive knowledge retrieval.
- Optional server-side OpenAI-compatible gateway implementation (not deployed).
- Technical document library for user-imported material with source/rights metadata.
- Local record backup/restore; Android record encryption with Android Keystore.
- Electron desktop shell, iOS Swift/WKWebView shell and Web PWA packaging.
- Supabase schema/auth client foundations and migrations with PostgreSQL CI/RLS tests.

## Not implemented or not production-ready

1. Production Supabase deployment, production REST APIs, conflict-aware cloud sync and verified multi-device data consistency.
2. Deployed AI gateway with owner-controlled OpenAI API credentials, account controls, privacy/retention policy and usage budgets.
3. Permanent owner-controlled Android release keystore and signed update-safe production package.
4. Apple-signed iOS package and tested distribution/install/upgrade path.
5. Physical validation of the ELM327 path against named adapters, vehicles and ECUs.
6. Broad multi-ECU diagnostics: ABS, SRS, TCM, BCM, UDS, CAN FD, DoIP, J2534, coding/programming and manufacturer security functions.
7. Complete global vehicle/engine/ECU catalogue and exact VIN-specific configuration/parts-fitment data.
8. Commercially licensed OEM manuals, wiring diagrams, parts data, torque tables, exploded views and verified step-by-step procedures for all requested brands/years/markets.
9. Production security/penetration review, license audit, privacy review, backup disaster recovery and operational monitoring.
10. Mojo implementation. Current code uses Java/WebView for Android, Swift/WKWebView for iOS, Electron for desktop, and shared web assets.

## Owner-controlled items needed for true production completion

These cannot safely be fabricated or supplied by repository code:
- Android permanent keystore and protected GitHub Actions secrets.
- Apple Developer signing/provisioning credentials for signed iOS distribution.
- Owner-controlled cloud backend project, DNS/hosting, secrets and authentication configuration.
- OpenAI API key and a deployed server endpoint, with separate API billing.
- Actual OBD adapters and representative vehicles for physical validation.
- Licensed OEM technical-data contracts or sources with redistribution rights.

Never put keystores, passwords, API keys, VINs, user records or personal backups into GitHub source control.

## Current release decision

**Preview 91 is available for evaluation and personal testing within its documented limitations. It is not the requested fully finished automotive super-app.** Do not advertise complete OEM repair coverage, full multi-module diagnostics, cross-device cloud sync, or signed production distribution until the relevant gates in `docs/RELEASE_GATES.md` and `ARCHITECTURE-DECISION.md` pass.

---

## Historical notes

Sections and reports below this point in earlier project snapshots described builds 1.4.x, the original development branch and the earlier Draft PR #1. They are retained for audit history only; the current branch, merged PR, preview artifact and release blockers are recorded above.


## Historical implementation branch — automatic cloud backup and diagnostic history

**Branch:** `feature/automatic-cloud-sync`  
**Latest implementation source at this update:** `1fa1557b8c593689596703c14e9879d75cd860c6`  
**State:** implementation and CI validation in progress; not yet merged into `main`.

Changes on this branch:
- Added a conflict-aware cloud backup core with 9 Node tests. It detects local-only and remote-only edits, uses compare-and-swap revision updates, and refuses to overwrite when both sides changed.
- Added Supabase client behavior for active-app auto-sync after local saves, network reconnect and app resume, with approximate 25-second polling while the app remains open and online.
- Added migration 003 to make the backup revision timestamp database-owned, plus a PostgreSQL integration test for revision advancement.
- Added a selected-vehicle OBD session record with exact timestamps, eight generic PID snapshots, generic DTC-read event and selected generic Mode 02 Freeze Frame event. The ELM responses are still awaiting physical adapter/vehicle validation.
- Added CI fixture tests for recording logic. These use mocked ELM responses and are not physical adapter or vehicle validation.
- Added the cloud-sync script to the shared asset packager and PWA service-worker shell; this is required for Android/Web/Electron/iOS builds to load the new module.

Limitations that remain:
- Sync requires an owner-controlled Supabase project, the public anon key, and migrations 001 + 003. No production project is provisioned by the repository. Active-app polling is not a guaranteed background daemon while the OS suspends the app.
- Core backup JSON in Supabase is protected by HTTPS and user-scoped RLS, but is not end-to-end encrypted by this app. Technical-library PDFs/images are not included in automatic sync.
- Simultaneous offline edits on both devices are surfaced as a conflict; they are not merged record-by-record automatically. An explicit user choice is required.
- The diagnostic code path remains generic ELM327 OBD-II on Android. It does not add ABS/SRS/TCM or UDS manufacturer-specific scanning.


## API data-source integration increment — 2026-12-29

Feature branch `feature/automotive-ai-core` now contains the API & Data Sources page, generic read-only REST connector, Android/Electron encrypted API credential stores, fail-closed PWA secret behavior, manual provider search and opt-in local/online AI context ingestion. The connector now accepts bounded JSON and supports per-provider restricted dot-path mapping into `sj-automotive-record-v1` records (up to 20 per response), preserving source provenance before opt-in AI transfer. Exact fitment matching and vendor-specific TecDoc/HaynesPro/Autodata/OEM adapters remain pending.

For feature head `e497234979ac6f67b4c337e26c55a18e39f2a038`, Automotive AI quality gate #207, Web PWA build #237 and Android APK build #462 passed. Platform Preview #179 Chromium E2E passed while packaging jobs were still running. Preview 157 remains the latest published pre-release; PR #12 remains open and unmerged.


## JSON-to-automotive record mapping — 2026-12-29

Added a per-provider mapping editor and bounded normalization step. The user maps the provider's record array and JSON fields into supported automotive fields; only primitive values are accepted, text lengths are bounded, model year is range-checked, and at most 20 records per response are passed to AI. The feature does not infer a provider schema, verify fitment or establish OEM authority. CI is running against the new commit; no new release is claimed.


Latest API mapping implementation commit: `9b5147e26a1468593c5641c8bb4e8280d49fb2c6`. Automotive AI quality gate #212, Web PWA build #241 and PostgreSQL integration #164 passed. Platform Preview #181 was cancelled before packaging/publication, so Preview 157 remains the latest published pre-release. CodeQL #182 was still running when checked.


Latest API hardening code commit: `dc3d14635ca909e734efeb80dddb7d544b46521d`. It adds prototype-safe JSON mapping, stricter auth validation and safer credential update/rollback behavior. Its quality, PWA and APK workflows were queued at the time of this update; prior successful CI does not certify this later commit.


## Autonomous completion audit — 2026-12-29 11:20 UTC

**Audited feature head:** `b22b316af860d341a94385adffb28bf74c5cbb44`  
**PR:** [#12 — open, not merged](https://github.com/sheri211/sj-maintenance/pull/12)  
**Latest published preview:** [Preview 187](https://github.com/sheri211/sj-maintenance/releases/tag/preview-187)

### Verified CI for the audited head

The following workflows completed successfully for `b22b316af860d341a94385adffb28bf74c5cbb44`:

- [Platform preview release #187](https://github.com/sheri211/sj-maintenance/actions/runs/52505513901) — successful; Preview 187 published with Windows Setup/Portable, Android APK, unsigned iOS IPA, macOS DMG, Linux DEB/AppImage, Web PWA ZIP and SHA256SUMS.
- [Android APK #466](https://github.com/sheri211/sj-maintenance/actions/runs/52505513910) — successful.
- [Automotive AI quality gate #224](https://github.com/sheri211/sj-maintenance/actions/runs/52505522042) — successful.
- [Web PWA #249](https://github.com/sheri211/sj-maintenance/actions/runs/52505522086) — successful.
- [Backend PostgreSQL integration #170](https://github.com/sheri211/sj-maintenance/actions/runs/52505522038) — successful.
- [CodeQL #188](https://github.com/sheri211/sj-maintenance/actions/runs/52505522070) — successful.
- Dependency Review #153 was skipped; it is not a passing dependency audit.

### Current implementation verified in PR #12

- Generic provider-profile UI and read-only HTTPS GET integration, with bounded response handling, auth-mode validation, redirect/same-origin checks and manual provider invocation.
- Android Keystore AES-GCM and Electron safeStorage credential vault paths; PWA persistent secret storage intentionally fails closed.
- Per-provider explicit opt-ins for local/online AI ingestion; provenance is retained and provider content remains marked unverified.
- Restricted dot-path JSON mapping into bounded `sj-automotive-record-v1` records; prototype-related path segments are rejected and own-property reads are enforced.
- Credential update validation/rollback protections and regression tests.

### Remaining gates — not representable as completed by code-only work

1. **Live commercial data providers:** TecDoc, HaynesPro, Autodata and OEM-specific adapters require official API documentation, customer credentials, contract/licensing review, CORS support where applicable, and live-account validation. Exact vehicle fitment remains unimplemented. Never label mapped provider records as OEM-verified by default.
2. **OEM technical library:** global VIN/configuration coverage, repair manuals, wiring diagrams, torque/fluid/parts data and OEM diagnostic definitions require licensed/redistributable source records with exact market, model-year and configuration applicability. Empty/unknown is safer than fabricated values.
3. **Advanced diagnostics:** ABS/SRS/TCM/BCM, UDS, CAN-FD, DoIP, J2534, bidirectional tests, coding/programming and manufacturer security functions are not supported. They require compatible VCIs, protocol implementations, manufacturer access/security credentials and vehicle-specific validation.
4. **Physical OBD validation:** generic Android ELM327 read-only operations still require tests with named physical adapters and representative vehicles/ECUs. CI fixtures are not hardware evidence.
5. **Production cloud sync:** owner must provision a Supabase project, configure URL/public anon key, apply migrations, configure auth/redirects and test two real devices. Cloud backup payloads are not end-to-end encrypted; do not describe the current service as production E2E-secure.
6. **Production AI gateway:** requires owner-controlled hosting, API key in server-side secret storage, authentication/rate limits/budgets, privacy/retention policy, monitoring and real deployment tests. Never embed a provider secret in a client app.
7. **Release identity:** configure and verify the owner's permanent Android keystore secrets; Apple signing/provisioning and macOS notarization credentials; Windows code-signing certificate. Current preview assets are not a fully signed commercial distribution.
8. **Security/compliance:** enable GitHub Dependency Graph and the repository's Dependency Review gate; resolve/review the Android NHTSA HTTPS certificate-pinning warning; complete independent penetration, privacy, license and backup-recovery reviews.

### Owner-safe next actions

- Configure secrets only in GitHub Settings → Secrets and variables → Actions; never paste keystore/API passwords into chat, issues, commits or logs.
- For commercial data, connect only providers for which the owner has an active license and explicit rights to process/store/redistribute each data class.
- Test the Preview 187 packages on actual target devices after exporting a backup. Confirm Android `stable_owner_signing` in the release artifact before attempting an update.
- Do not merge PR #12 or call this a production release solely because CI passes; the external gates above remain open.
