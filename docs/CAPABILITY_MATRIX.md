# SJ Maintenance — Capability Matrix

This file is the source of truth for what the current repository actually does. Update it only with code references and test evidence.

## Status definitions

- **Implemented (code):** code path exists; does not imply real-world validation.
- **CI-tested:** automated tests/build pass.
- **Hardware-tested:** tested on named physical hardware/vehicle combination.
- **Licensed:** commercial/legal rights verified for the relevant distribution.
- **Released:** passed product release gates and is shipped as a supported capability.
- **Planned / Not implemented:** target only.

## Current development baseline

| Area | Current status | Important limitation |
|---|---|---|
| Android application | Implemented; CI build #288 tested | Not a cross-platform release; current APK is Debug-signed, not owner-release-signed |
| Web PWA app shell | Manifest, service worker and ZIP build workflow CI-tested (Build #19) | Static app shell and browser-local features only; no production API, native VCI or global cloud sync |
| Owner-supplied launcher icon | Build pipeline uses shared WebP source | Verify final launcher appearance on multiple Android launchers |
| Vehicle records | Implemented | Current local model; not yet full global cloud domain |
| Service history | Implemented | Local-first |
| Reminders | Implemented | No verified OEM schedule engine |
| Vehicle inspections | Implemented | User-entered condition log, not OEM-certified inspection |
| Vehicle taxonomy | Integrated with pinned open datasets | Taxonomy is not full repair data or exact VIN fitment |
| Engine/generation catalog | SQLite integration implemented | Source/license scope applies; coverage is not universal |
| Generic OBD-II DTC/PID database | Offline data bundle implemented | Generic data, not full manufacturer-specific coverage |
| ELM327 Bluetooth Classic | Implemented; read-only bridge allowlist and prompt-complete response handling CI-tested | Physical adapter/vehicle validation remains pending; generic bridge rejects clear-code and unknown commands |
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
| iOS / Desktop / Linux | 1.5.0 preview shells: Electron (Windows, macOS, Linux) and Swift WKWebView (iOS) sharing the web UI; built by `platform-preview.yml`; Electron flow checked by `tests/e2e/desktop.mjs` | Not store-signed (macOS ad-hoc, IPA unsigned); no Bluetooth/OBD on these platforms; not tested on physical Apple or Windows devices |
| AI diagnostic assistant | Existing deterministic offline guidance plus optional owner gateway; `feature/automotive-ai-core` adds Ollama loopback model discovery/chat, Electron IPC allowlist, local vehicle/service/DTC evidence context, a prompt-specialized `sj-auto-expert` Modelfile and local provider tests | The Modelfile is not fine-tuning; weights are user-installed; only the desktop local bridge is supported; generic DTC and editorial symptom data are not OEM-complete; no independent automotive accuracy evaluation or physical vehicle validation yet |
| Automotive AI knowledge pipeline | Existing pinned VehiclesDB, ODbL vehicle-makes-models, OBDex and US government bundles; new local retrieval passes selected vehicle context and exact generic DTC records to Ollama | No full global service manual, wiring/torque/parts corpus or universal VIN fitment; commercial/OEM sources require contracts; applicability coverage is not complete |
| UI/UX refresh | `feature/automotive-ai-core` adds flatter global surfaces and compact AI local-model controls | This is an initial visual cleanup, not yet a complete screen-by-screen redesign across every module/platform |
| Workshop/Fleet/Marketplace | Workshop basics implemented on device: customers, work orders, parts stock, payments, invoices, monthly report (e2e-tested) | Single device and user; not tax/accounting software; Fleet and Marketplace not implemented |
| Fuel log, consumption, dashboard insights | Implemented (e2e-tested) | Depends on user-entered odometer readings |
| Vehicle names and DTC/PID search without Android | VehiclesDB (CC BY 4.0) and OBDex (CC0) shipped as JSON; Iranian model names list (names only) | Names only for vehicles; generic codes only; Iranian list is unverified |
| Protected storage on desktop/iOS | OS keychain encryption on Windows/macOS/Linux keyring; iOS Data Protection file | Linux without a keyring and plain browsers use unencrypted localStorage; technical library (IndexedDB) is not app-encrypted |
| CodeQL static analysis | Workflow #25 passed for Java/Kotlin, JavaScript/TypeScript and Python | Static analysis only; not a penetration test or security certification |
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
