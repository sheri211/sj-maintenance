# SJ Garage Intelligence — Architecture and Delivery Decision

**Updated:** 2026-12-28  
**Repository:** `sheri211/sj-maintenance`  
**Default branch:** `main`  
**Merged application snapshot:** `20edbcd009f6d7a70edca28f6a8cc14ae5719134` (merged by `5fff7b3476796e00ec3c5b1c8bc86352250cc5a8`)  
**Status:** Cross-platform development preview exists. Production completion is blocked by the items in this document and `docs/RELEASE_GATES.md`.

## Product purpose

A personal automotive knowledge and maintenance application for Windows, Android and iPhone. The user's garage, vehicle-specific records, service history, inspection notes, technical documents and repair checklists should remain usable offline, with a trustworthy path to sync between the owner's devices.

The application must never manufacture vehicle specifications, torque values, repair instructions, diagnostic readings or successful sync/AI statuses. Each technical answer must distinguish sourced facts from estimates and unknowns.

## Current implementation — what is actually in the repository

The merged 1.5.0 Preview 7 codebase is a shared HTML/CSS/JavaScript application hosted by platform-specific shells:

- **Android:** native Java Activity with Android WebView and a JavaScript bridge. A local vehicle SQLite catalogue is used. Vehicle and service records use encrypted Android Keystore-backed storage.
- **Windows/macOS/Linux:** Electron desktop shell. Local app records use Electron safeStorage where a supported OS key store is available; encryption is not claimed where no secure key store exists.
- **iOS/iPadOS:** Swift and WKWebView shell with device-protected local data. The current IPA is unsigned.
- **Web:** PWA shell with browser-local storage; this is not a cloud-synchronized account product.
- **Shared UI:** common web assets, Persian-first RTL and English LTR presentation, service/maintenance, inspection and vehicle screens.
- **Vehicle data:** source-pinned open taxonomy/technical datasets, generic OBD reference data, U.S.-scope NHTSA VIN decoding/recall/complaint sources, and U.S.-scope FuelEconomy.gov records. Each source has coverage and licensing limitations documented in `DATA_SOURCES.md`, `DATA_PIPELINE.md` and `data/sources.json`.
- **Diagnostics:** Android Bluetooth Classic SPP path for already-paired ELM327-compatible adapters. The bridge has a read-only command allowlist for selected generic OBD-II PIDs, selected Mode 02 Freeze Frame values and Mode 03 DTC reads. It is not a full-vehicle scanner.
- **AI:** curated offline Persian knowledge retrieval is in the app. An optional OpenAI-compatible provider gateway exists, but it is not deployed or configured with the owner's server/API credentials.
- **Cloud:** Supabase authentication/client and database migrations exist as foundations. PostgreSQL CI tests validate schema/RLS behavior; they do not provision the owner's Supabase project or prove production synchronization.
- **Builds:** Platform Preview workflow #7 produced Windows installer/portable, Android APK, unsigned iOS IPA, macOS DMG, Linux DEB/AppImage and Web PWA packages. All seven jobs passed for the exact development commit. This proves CI build/package steps, not installation/upgrade on the owner's physical devices.

## Mojo decision

The repository's current application does **not** use Mojo. The current clients are Java/WebView, Swift/WKWebView, Electron and shared web assets.

Mojo must not be described as the implementation language or included as an unverified dependency. The publicly documented Mojo platform/toolchain support does not establish a supported production path for a single Mojo UI/client targeting Windows, Android and iOS. The project therefore keeps working cross-platform client shells rather than blocking delivery on an unsupported assumption.

A future Mojo component is acceptable only for a separately benchmarked server-side or data-processing workload, behind a versioned API, with:
1. a supported compiler/runtime target for the deployment environment;
2. reproducible CI builds and test coverage;
3. measured benefit over the existing implementation;
4. no exclusive ownership of safety-critical rules or user data.

Mojo is not currently a release dependency.

## Feature coverage and hard boundaries

### Personal garage and records
The current app can maintain vehicle profiles, service history, reminders, inspection records, fuel entries and supporting documents locally. A globally complete vehicle configuration catalogue is not present. Imported taxonomy is not proof of VIN-specific trim, engine, transmission or parts fitment.

### Repair guidance
The application has an offline knowledge library and user-importable technical document storage. It does not contain a complete licensed OEM workshop-manual corpus. Exact fastener locations, disassembly sequences, tightening torques, fluid capacities, wiring diagrams and parts fitment may be shown only when supported by a traceable source matching the exact vehicle variant and market. Otherwise the app must say that the information is unavailable and direct the owner to the correct manufacturer documentation.

### OBD and live data
The currently implemented Android path reads only selected generic OBD-II data. It does not provide complete ABS, SRS, TCM, BCM or all-ECU scans; BLE, USB/J2534, CAN FD, DoIP, UDS security access, coding/programming and iOS/Windows diagnostics are not supported. CI tests do not replace physical adapter/vehicle validation. No real-world compatibility claim is allowed without named adapter, vehicle, ECU and test evidence.

### OpenAI assistant
The gateway can be configured for OpenAI-compatible chat completions. It is not a direct connection to the user's ChatGPT chat history, account memory or ChatGPT subscription. A deployed backend, API key, account authorization, usage limits and privacy controls are required. Provider keys must remain server-side, never in the app bundle or Git.

### Sync and user data
GitHub holds source code, documentation and release assets; it is not the personal-data synchronization backend. Production sync requires a real owner-controlled backend deployment, authentication configuration, row-level authorization, idempotent change queue, conflict resolution, deletion/export semantics, attachment handling and restore tests. The current Supabase SQL/CI foundation is not equivalent to this service.

## Required production work

| Area | Remaining work before calling it finished |
|---|---|
| Cloud sync | Provision owner-controlled Supabase (or equivalent), configure auth/secrets, implement conflict-aware multi-device sync, test with separate accounts and devices |
| AI | Deploy gateway, configure server-side OpenAI API key, authorize users, set budgets/rate limits, privacy and retention controls; evaluate source-grounded answers |
| Android signing | Create owner's permanent keystore, back it up securely, configure four protected GitHub Actions secrets, verify update compatibility |
| iOS distribution | Apple Developer signing/provisioning and TestFlight/App Store or an owner-controlled device install route |
| OBD | Test named adapters and vehicles physically; publish exact supported transports/PIDs and failure behavior |
| Repair data | Obtain licensed OEM sources or vetted redistributable sources; preserve provenance, market/trim applicability and rights |
| Vehicle data | Expand coverage beyond current datasets; verify local-market variants and exact configuration data |
| Security/legal | Independent security/privacy review, dependency review, license audit, incident/backup recovery plan |
| Release quality | Real Windows/Android/iPhone install, upgrade, offline, storage, crash, accessibility and data restore testing |

## Release gates — no demo acceptance

A build is not a final production release until:
1. All critical capabilities have implementation and evidence; UI buttons must not be placeholders.
2. All data sources retain provenance, license, retrieval date, region and vehicle applicability.
3. No false live telemetry, fake diagnostic status, invented repair data or fabricated AI completion exists.
4. Production sync, account isolation, conflict resolution, backup/restore and deletion are verified end-to-end.
5. Owner-controlled signing and reproducible packages exist for Android, Windows and iOS distribution.
6. Physical OBD tests cover named adapter/vehicle/ECU combinations.
7. Automated test, static security, dependency, and device test gates pass.
8. User data and credentials are excluded from Git history and public artifacts.

## Verified CI evidence for Preview 7

Source commit: `20edbcd009f6d7a70edca28f6a8cc14ae5719134`  
Platform Preview run: [GitHub Actions run #7](https://github.com/sheri211/sj-maintenance/actions/runs/50409726936)

Successful jobs: common tests, Android build, Windows package, macOS package, Linux package, iOS unsigned build/simulator smoke test, and publication of the preview release.

Published assets: [Preview 7 Releases page](https://github.com/sheri211/sj-maintenance/releases/tag/preview-7).

This is verified development evidence, not proof of production readiness or real-world diagnostics.
