# SJ Maintenance — Capability Matrix

> **Current release checkpoint — 2027-01-02:** [Preview 598](https://github.com/sheri211/sj-maintenance/releases/tag/preview-598) is the latest verified pre-release for feature head `a95d16c4619483a93bbfc6a456d12989a826485f`. Automotive AI quality gate #635, Android APK #759, Backend PostgreSQL #270 and all seven Platform Preview #598 jobs passed. Live RLS performance warnings are zero; 11 authenticated SECURITY DEFINER warnings remain documented and under review. Android uses Debug signing; Windows is unsigned; macOS is ad-hoc/not notarized; iOS IPA is unsigned. Linux encrypted-storage E2E is skipped without an OS keyring. PR #12 remains open/unmerged; branch divergence is 555 ahead / 37 behind. See [Execution Checkpoint 2027-01-02](EXECUTION_CHECKPOINT_2027-01-02.md) and [Owner Setup Required](OWNER_SETUP_REQUIRED.md).


This file is the source of truth for what the current repository actually does. Update it only with code references and test evidence.

## Status definitions

- **Implemented (code):** code path exists; does not imply real-world validation.
- **CI-tested:** automated tests/build pass.
- **Hardware-tested:** tested on named physical hardware/vehicle combination.
- **Licensed:** commercial/legal rights verified for the relevant distribution.
- **Released:** passed product release gates and is shipped as a supported capability.
- **Planned / Not implemented:** target only.

## Historical release baseline — Preview 187 (superseded by Preview 598)

**Branch:** `feature/automotive-ai-core` · **PR:** [#12](https://github.com/sheri211/sj-maintenance/pull/12) (open, not merged) · **Latest release:** [preview-187](https://github.com/sheri211/sj-maintenance/releases/tag/preview-187) · **Latest audited feature head:** `b4149dac1f1d53687efd8c7db1ef5a6fb9904d1a`. Preview 187 packages source commit `b22b316af860d341a94385adffb28bf74c5cbb44`; later commits update project documentation only.

[Platform Preview workflow #187](https://github.com/sheri211/sj-maintenance/actions/runs/52505513901) completed successfully with all seven jobs and published Preview 187. For the same application source commit, [Automotive AI quality gate #224](https://github.com/sheri211/sj-maintenance/actions/runs/52505522042), [Web PWA build #249](https://github.com/sheri211/sj-maintenance/actions/runs/52505522086), [Android APK #466](https://github.com/sheri211/sj-maintenance/actions/runs/52505513910), [PostgreSQL integration #170](https://github.com/sheri211/sj-maintenance/actions/runs/52505522038) and [CodeQL #188](https://github.com/sheri211/sj-maintenance/actions/runs/52505522070) passed. Dependency Review #153 was skipped. This is CI/build evidence, not proof of production readiness or real-vehicle diagnostics.

| Preview artifact | Verified state | Distribution limitation |
|---|---|---|
| Android APK | Built and published | Confirm owner-controlled persistent signing before update-safe distribution |
| Windows Setup / Portable | Built and published | Commercial code signing is not established |
| macOS DMG | Built and published | Notarization is not established |
| Linux DEB / AppImage | Built and published | Package build success does not replace independent installation testing on target distributions |
| iOS IPA | Built and published | Explicitly unsigned; not App Store/TestFlight-ready |
| Web PWA ZIP | Built and published | Installable PWA behavior requires HTTPS hosting |
| SHA256SUMS | Published | Verify downloaded artifacts against the manifest |

**Current development baseline**

| Area | Current status | Important limitation |
|---|---|---|
| Android application | Implemented; Preview 91 APK built and signature-verified | Current APK is signed with temporary Android Debug key, not the owner's persistent release key |
| Web PWA app shell | Manifest, service worker, offline bundle and PWA ZIP passed Preview 91 CI/E2E | Static/browser-local capabilities; no deployed production API or native VCI |
| Owner-supplied launcher icon | Build pipeline uses shared WebP source | Verify final launcher appearance on multiple Android launchers |
| Vehicle records | Implemented | Current local model; not yet full global cloud domain |
| Service history | Implemented | Local-first |
| Reminders | Implemented | No verified OEM schedule engine |
| Vehicle inspections | Implemented | User-entered condition log, not OEM-certified inspection |
| Vehicle taxonomy | Integrated with pinned open datasets | Taxonomy is not full repair data or exact VIN fitment |
| Engine/generation catalog | SQLite integration implemented | Source/license scope applies; coverage is not universal |
| Generic OBD-II DTC/PID database | Offline data bundle implemented | Generic data, not full manufacturer-specific coverage |
| ELM327 Bluetooth Classic | Implemented; read-only bridge allowlist and prompt-complete response handling CI-tested | Physical adapter/vehicle validation remains pending; generic bridge rejects clear-code and unknown commands |
| Smart Vehicle Access source resolver | Implemented and unit-tested; ranks eligible ECU/OEM/manual/GPS sources by signal, freshness, consent and vehicle binding | Does not itself discover BLE/Wi-Fi devices or connect OEM APIs; native transport and physical hardware validation remain separate gates |
| OBD Mode 01 | Eight generic PIDs implemented (RPM, speed, coolant, load, absolute manifold pressure, intake air temperature, absolute throttle position, control-module supply voltage); one-shot and live monitor. New branch also records timestamped samples, generic DTC reads and selected Freeze Frame events per selected vehicle | Android only; physical adapter/vehicle test still pending; no manufacturer-specific or all-ECU coverage |
| Mode 02 Freeze Frame | Selected generic values implemented | Not universal/manufacturer-specific freeze frame |
| VIN | NHTSA vPIC integration implemented | U.S. market source scope and decoder limitations |
| Recalls/complaints | NHTSA data integration implemented | Complaints are not confirmed defects; eligibility is not inferred |
| EPA configuration data | Offline U.S.-market bundle implemented | Not global fuel economy data |
| Technical library | Local user-imported documents | Does not include a complete OEM manual corpus |
| Core backup/restore | Implemented with validation | Must continue to test upgrades and restore across versions |
| Android secure local storage | AES-GCM / Android Keystore path implemented | Requires ongoing threat review and recovery testing |
| Android WebView security | File-origin restrictions, no mixed content, no new windows, release debugging disabled, CSP; Build #287 passes | Requires continued threat review and device validation |
| Supabase core schema migration 002 | Executed in PostgreSQL 16 CI; static and two-user RLS tests pass | Not deployed to an owner-controlled Supabase project; no production API or payment backend |
| OBD bridge safety allowlist | CI-tested read-only command allowlist and ELM prompt completion | Physical ELM327/vehicle validation remains pending |
| Supabase client integration | Email/password auth client plus new conflict-aware backup synchronizer in `feature/automatic-cloud-sync` | Owner must provision Supabase and test two real devices; service-role key must never be embedded |
| OpenAPI v1 contract | Versioned contract and YAML structural tests exist | Explicitly planned-contract-only; no production REST routes implemented |
| Cloud account/backup | New branch adds automatic client-side sync for the core JSON backup, 25-second active-app polling, local-save debounce and compare-and-swap revision checks; Node tests added | Requires owner-created Supabase project and migrations 001/003; both-side edits surface a conflict instead of merging; not a deployed service or background daemon; payload is not end-to-end encrypted |
| VIP subscription | Not implemented as production service | No production billing/entitlement system |
| Payment gateway | Not integrated | Owner merchant onboarding required |
| Professional UDS | Planned / partial not supported | No complete tested implementation |
| CAN FD / DoIP / J2534 | Not supported as a released feature | Requires native adapters, compatible hardware and tests |
| ECU programming/coding | Not supported as universal feature | Requires licensed OEM flows, VCI and recovery safety |
| iOS / Desktop / Linux | Preview 91 successfully packaged Windows/macOS/Linux Electron and iOS Swift/WKWebView shells; Windows/macOS desktop E2E, iOS simulator smoke and packaging gates passed | Windows unsigned; macOS notarization skipped; iOS IPA unsigned; Linux desktop-launch test skipped; no Bluetooth/OBD on these platforms |
| Deterministic diagnostic safety triage | Implemented and CI-tested for selected DTCs P0217, P0218, P0524, P0700, P0562 and P0563; distinguishes historical saved-session codes from current/user-entered observations | Limited ruleset, not a complete DTC database or a confirmed diagnosis; no physical vehicle validation; exact OEM procedures/specifications still require authoritative vehicle-specific sources |
| AI diagnostic assistant | Deterministic offline guidance plus optional cloud gateway; desktop-local Ollama model discovery/chat, restricted Electron IPC, vehicle/service/generic-DTC evidence context and local-only model policy are CI-tested in Preview 91 | Ollama weights are user-installed; Modelfile is not fine-tuning; no streaming/cancellation/resource preflight; local mode only on desktop; generic DTC/editorial data are not OEM-complete; no physical validation or full independent automotive evaluation |
| Automotive AI knowledge pipeline | Existing pinned VehiclesDB, ODbL vehicle-makes-models, OBDex and US government bundles; new local retrieval passes selected vehicle context and exact generic DTC records to Ollama | No full global service manual, wiring/torque/parts corpus or universal VIN fitment; commercial/OEM sources require contracts; applicability coverage is not complete |
| UI/UX refresh | `feature/automotive-ai-core` adds flatter global surfaces and compact AI local-model controls | This is an initial visual cleanup, not yet a complete screen-by-screen redesign across every module/platform |
| Workshop/Fleet/Marketplace | Workshop basics implemented on device: customers, work orders, parts stock, payments, invoices, monthly report (e2e-tested) | Single device and user; not tax/accounting software; Fleet and Marketplace not implemented |
| Fuel log, consumption, dashboard insights | Implemented (e2e-tested) | Depends on user-entered odometer readings |
| Vehicle names and DTC/PID search without Android | VehiclesDB (CC BY 4.0) and OBDex (CC0) shipped as JSON; Iranian model names list (names only) | Names only for vehicles; generic codes only; Iranian list is unverified |
| Protected storage on desktop/iOS | OS keychain encryption on Windows/macOS/Linux keyring; iOS Data Protection file | Linux without a keyring and plain browsers use unencrypted localStorage; technical library (IndexedDB) is not app-encrypted |
| CodeQL static analysis | Workflow #96 passed for Java/Kotlin, JavaScript/TypeScript and Python on the Preview 91 code target | Static analysis only; not a penetration test or security certification |
| Dependency Review | Workflow #8 skipped by configuration | Enable GitHub Dependency Graph and set `SJ_ENABLE_DEPENDENCY_REVIEW=true` |
| Production security audit | Not completed | Independent review required |
| Stable Android release signing | Not configured (`stable_owner_signing=false` in Build #288) | Owner keystore and four protected GitHub Actions secrets required |

## Required capability record for future additions

For each protocol/function, record:
- Capability ID and version.
- Operation risk: read-only / state-changing / security-authenticated / programming.
- Platform and OS version.
- Adapter manufacturer, model and firmware.
- Transport and protocol version.
- Vehicle make/model/year/market.
- Engine, ECU hardware/software IDs.
- Procedure and prerequisites.
- Source and license.
- Test fixture and test date.
- Pass/fail evidence.
- Known limitations.
- Release channel and minimum app version.

Never replace a limitation with a generic statement such as “supports all vehicles”.


## API & external automotive data sources — feature branch

| Capability | Current state | Limitation |
|---|---|---|
| Multi-provider API settings | Implemented; provider profiles are local configuration | Provider profiles are not synced/backed up |
| Generic REST connector | Implemented; HTTPS GET, auth headers, manual search, bounded JSON | Requires provider CORS; no POST/write operations |
| API credential vault | Android Keystore AES-GCM and Electron safeStorage implemented | PWA does not persist API secrets |
| API data to AI | Local and online AI ingestion is opt-in per provider | Normalized mapped records only; no automatic fitment verification |
| Data normalization | User-configured restricted JSON dot-path mapping into `sj-automotive-record-v1`; up to 20 records | Mapping must match vendor response docs; not full JSONPath or fitment validation |
| Data provenance | Provider, URL, retrieval time, market, license note, schema version and unverified state attached | Provider identity, license and exact fitment are not independently verified |
| TecDoc / HaynesPro / Autodata / OEM adapters | Not implemented | Official API documentation, credentials and license review required |

CI evidence on feature head `e497234979ac6f67b4c337e26c55a18e39f2a038`: Automotive AI quality gate #207, Web PWA build #237 and Android APK build #462 passed. Platform Preview #179 Chromium E2E passed; packaging was still running when recorded. These are CI/build results, not commercial-data licensing or real-vehicle validation.


### API mapping implementation increment — 2026-12-29

The API source editor now includes a per-provider JSON mapping. Search results are normalized into a bounded automotive record schema before display and optional AI transfer. Supported fields include vehicle make/model/year/generation, engine/transmission codes, DTC, part number and technical specifications. Up to 20 records are retained per provider response. The mapping uses restricted dot paths and must be configured from each provider's documented JSON structure. Exact fitment matching and OEM verification remain out of scope.


### JSON mapping CI status

The implementation commit `9b5147e26a1468593c5641c8bb4e8280d49fb2c6` passed Automotive AI quality gate #212, Web PWA build #241 and PostgreSQL integration #164. Platform Preview #181 was cancelled; CodeQL #182 was still in progress at the time of this note. These results validate CI checks only; no new downloadable release or vendor API connection is claimed.


Latest hardening follow-up is commit `dc3d14635ca909e734efeb80dddb7d544b46521d`: prototype-safe JSON field traversal, stricter connection-test auth validation, and safer credential update/rollback behavior. CI was queued at documentation time.


## Provider API integration — CI verified, external sources not yet licensed

The current feature branch includes a provider-management screen and generic, read-only HTTPS GET connector. It supports bounded JSON responses, per-provider authentication profiles, explicit manual lookup, restricted dot-path mapping into `sj-automotive-record-v1`, provenance retention and separate per-provider opt-ins for local/online AI context. Android and Electron use native secure credential stores; browser/PWA persistent secret storage fails closed.

This is an integration framework, not a connected commercial catalog. No live TecDoc, HaynesPro, Autodata or OEM account is verified. Exact vehicle fitment matching is not implemented. Provider responses are unverified until their source, license, applicability and field semantics are independently established. The generic connector only issues read-only GET requests and depends on provider CORS behavior in browser contexts.

[Latest API hardening and mapping CI evidence](https://github.com/sheri211/sj-maintenance/actions/runs/52505522042) passed on the application source commit. The project documentation checkpoint commit does not change application code.
