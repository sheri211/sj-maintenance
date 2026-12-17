# SJ Maintenance — Project Status

**Snapshot date:** 2026-12-17  
**Repository:** https://github.com/sheri211/sj-maintenance  
**Current development branch:** `feature/deep-vehicle-systems`  
**Verified application/CI snapshot commit:** `7b7c87356c8613ce9dd28e9123d40a24180fe7c4`  
**Main branch:** `36854ef53e9c3820ef7633b1ac684b45a4f4a879` (unchanged)  
**Pull Request:** #1 — open, Draft, not merged.

## 1.5.0 platform preview (branch `claude/v2-platform`)

Adds a redesigned dark/light UI, Jalali dates, fuel log, on-device workshop, offline car assistant with an optional owner-hosted AI gateway, data search on non-Android builds, and desktop/iOS shells. Builds are published as GitHub pre-releases (`preview-*`); see [DOWNLOADS.md](DOWNLOADS.md). The capability matrix lists the limits. Sections below describe the earlier 1.4.5 snapshot.

> This is a verified development snapshot, not a declaration that the complete Global Automotive Intelligence Super App is finished or commercially ready.

## Verified CI and artifacts

| Deliverable | Version / run | Result | What the result proves |
|---|---|---|---|
| Android APK | 1.4.5 / versionCode 10 / Build #288 | Success | Android source validation, dataset and Python test gates, Gradle packaging and APK signature verification |
| Web PWA | Workflow #21 | Success | JavaScript syntax, PWA manifest/offline-shell tests and installable ZIP assembly |
| Backend schema | PostgreSQL workflow #34 | Success | Migrations 001 and 002 apply, migration 002 can be re-applied, static schema tests pass, and two-user RLS/billing/history integration tests pass |

### Android artifact evidence

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49906440822
- Artifact ID: `17048473076`.
- Application ID: `com.sj.maintenance`.
- Version: `1.4.5`.
- Version code: `10`.
- APK SHA-256: `e4b3b0feab1362e6d1aa20a0d9cca44b745209db460a4c55d6325ecdc382a1ec`.
- Signing certificate SHA-256: `afdf67b7e80c9b4c21fdde298e9d2fa27ef94a45e33f06d701cc2a49a522d9c8`.
- `stable_owner_signing=false`; the APK uses a runner-generated Android Debug certificate. It is not a production-signing identity and must not be assumed update-compatible with another installed package.

The application source files used by Build #288 (`app/app.js`, `app/index.html`, `app/styles.css`, `app/build.gradle`, `MainActivity.java`, the shared icon source and the Android workflow) match the verified application/CI snapshot commit. Later commits in the same branch add documentation/API-contract and governance material, not different Android application source.

### Web PWA artifact evidence

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49906449772
- Artifact ID: `17050051792`.
- Workflow archive SHA-256: `1920b471c071da5e0b7dc58666f897a85c29f2720e765eadc59099b49e016a1c`.
- The install package contains the application HTML/CSS/JavaScript, Web App Manifest, Service Worker and the owner's shared WebP icon.
- It provides the browser-local/offline app shell on supported browsers over HTTPS/localhost. It is not a native desktop/mobile application and does not provide native VCI/Bluetooth access, a production cloud API or global synchronization.

### Backend PostgreSQL evidence

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49906449827
- Migration 001 and the new multi-tenant migration 002 executed on PostgreSQL 16.
- Migration 002 was applied a second time to check re-application/idempotency.
- Static migration/policy tests passed.
- Integration tests verified cross-tenant read/write denial, client-side VIP entitlement write denial, provider event write denial, and preservation of diagnostic-session tenant history when a vehicle is deleted.

This validates the SQL migration and tested RLS behavior against a CI PostgreSQL instance. It does **not** create or deploy an owner-controlled Supabase project, production API, payment processor or customer environment.

## Implemented in code / CI-tested

- Existing Android local-first vehicle garage, service history, reminders and vehicle inspections.
- Pinned vehicle taxonomy and engine/generation data integrations, subject to source/license and coverage limits.
- Generic offline OBD-II DTC/PID knowledge data.
- ELM327 Bluetooth Classic/SPP path with a read-only command allowlist, selected standard PIDs and prompt-complete response handling. Physical adapter/vehicle validation is still pending.
- One-shot and page-local live telemetry monitor for the four implemented generic PIDs: RPM, speed, coolant temperature and calculated engine load.
- Selected generic Mode 02 Freeze Frame and Mode 03 DTC reads.
- NHTSA vPIC / U.S.-scope recall and complaint lookup, with source-scope limitations.
- Offline U.S.-market EPA configuration database when the official source is available during build.
- Owner-supplied SJ launcher icon shared by Android and web.
- Local technical document library with source/rights metadata and separate backup/restore.
- Validated core backup/restore and Android AES-GCM/Keystore storage.
- Versioned multi-tenant Supabase/PostgreSQL core schema and tested RLS policies.
- Planned OpenAPI v1 contract, explicitly marked `planned-contract-only`.
- Web PWA manifest, offline app-shell Service Worker and ZIP build workflow.
- Product specification, architecture decisions, implementation roadmap, capability matrix, security baseline and release gates.

## Not implemented or not production-ready

The following must not be advertised as available professional or commercial features:

1. Production Supabase deployment, production REST API, conflict-aware cloud sync and customer tenancy.
2. Production payment gateway, verified provider webhooks, billing ledger and server-authoritative VIP subscriptions.
3. Owner-controlled stable Android signing key, production release signing and tested update compatibility.
4. Physical ELM327 and real vehicle test report for named adapters/vehicles.
5. Full professional UDS implementation, broad multi-ECU scans, CAN FD, DoIP, J2534, LIN/FlexRay and manufacturer-specific service functions.
6. ECU coding/programming or proprietary OEM security access.
7. Certified SJ VCI hardware and compatibility matrix.
8. Complete global vehicle/engine/ECU/repair database.
9. Commercially licensed OEM manuals, wiring diagrams, parts data, torque tables and exploded-view corpus.
10. Validated AI diagnostic assistant with source-grounded evaluation.
11. Native iOS/iPadOS, Windows, macOS and Linux product clients.
12. Production Workshop, Fleet, Marketplace, Expert Network, Academy and Enterprise modules.
13. Independent production security/penetration audit and legal/data-license audit.
14. Production website/domain, API hosting, monitoring, support and disaster recovery operations.

## Owner-controlled dependencies

These require accounts, credentials, approvals, hardware or legal agreements that must belong to the product owner:

- Create/own the Android signing keystore; preserve an encrypted backup; configure the four GitHub Actions signing secrets described in README.
- Create an owner-controlled Supabase project and configure authentication, storage and production keys outside source control.
- Onboard a payment merchant/provider for the intended legal entity and regions.
- Obtain Apple/Google developer accounts if store distribution is required.
- Provide physical VCI adapters and representative vehicles for test coverage.
- Obtain OEM/licensed technical-data contracts or confirm compatible open-data rights.
- Arrange independent security, privacy, tax and commercial legal review.

## Current release decision

- Development artifacts are downloadable and can be evaluated within their stated boundaries.
- The complete Super App is **not finished**.
- Do not merge the Draft PR into `main`, call the product production-ready, or sell VIP professional diagnostic coverage until the applicable gates in `RELEASE_GATES.md` pass.
- Do not uninstall an existing SJ app to test a Debug-signed APK unless the local data has been exported and safely checked.


## Additional security and installation controls

- Android WebView hardening and Content Security Policy are included in the 1.4.5 application source used by Build #287.
- CodeQL is configured for Java/Kotlin, JavaScript/TypeScript and Python. The earlier Java/Kotlin scan failed because CodeQL's build step omitted Android asset generation; the current workflow now prepares the same assets and uses Gradle 8.9. Its latest run (#20) is in progress at the current branch snapshot, so no successful Java/Kotlin security result is claimed yet.
- Dependabot is configured for Gradle and GitHub Actions weekly updates.
- Dependency Review is intentionally skipped until repository Dependency Graph is enabled and the Actions variable `SJ_ENABLE_DEPENDENCY_REVIEW=true` is set. GitHub reported that Dependency Review is unsupported while Dependency Graph is disabled.
- Installation instructions: [docs/INSTALLATION.md](INSTALLATION.md).


### WebView hardening and CodeQL result

- Android WebView now disallows file-origin access to other file URLs and universal file-origin access, blocks mixed content, disables automatic popups/multiple windows and enables Safe Browsing on supported Android versions.
- WebView debugging follows the Android debuggable application flag; release builds do not enable remote debugging.
- The HTML shell declares a restrictive Content Security Policy: same-origin scripts, no plugin objects, no eval, controlled network/image sources and limited frame/media sources.
- CodeQL workflow #25 passed Java/Kotlin, JavaScript/TypeScript and Python analysis on the verified snapshot.
- Dependency Review workflow #8 was skipped because GitHub Dependency Graph is not enabled for this repository. It is not counted as a passing dependency review.
