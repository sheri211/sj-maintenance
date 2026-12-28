# SJ Maintenance

A personal vehicle-care workspace with an offline-first vehicle record, maintenance history, inspection checklists, vehicle-data catalogue, limited Android OBD-II reading, an offline Persian automotive assistant, and desktop/mobile application shells.

**Latest downloadable build:** [SJ Maintenance 1.5.0 Preview 7](https://github.com/sheri211/sj-maintenance/releases/tag/preview-7)  
**Default branch:** `main` · **Merged commit:** `5fff7b3476796e00ec3c5b1c8bc86352250cc5a8`  
**Release status:** development preview — **not a production-ready final release**.

## دانلود مستقیم

| دستگاه | فایل |
|---|---|
| Windows Installer | [SJ-Maintenance-1.5.0-Windows-Setup.exe](https://github.com/sheri211/sj-maintenance/releases/download/preview-7/SJ-Maintenance-1.5.0-Windows-Setup.exe) |
| Windows Portable | [SJ-Maintenance-1.5.0-Windows-Portable.exe](https://github.com/sheri211/sj-maintenance/releases/download/preview-7/SJ-Maintenance-1.5.0-Windows-Portable.exe) |
| Android | [SJ-Maintenance-1.5.0-Android.apk](https://github.com/sheri211/sj-maintenance/releases/download/preview-7/SJ-Maintenance-1.5.0-Android.apk) |
| iOS (unsigned) | [SJ-Maintenance-1.5.0-iOS-unsigned.ipa](https://github.com/sheri211/sj-maintenance/releases/download/preview-7/SJ-Maintenance-1.5.0-iOS-unsigned.ipa) |
| Web PWA | [SJ-Maintenance-1.5.0-Web-PWA.zip](https://github.com/sheri211/sj-maintenance/releases/download/preview-7/SJ-Maintenance-1.5.0-Web-PWA.zip) |

The Windows, Android, iOS, macOS and Linux packages were produced by Platform Preview workflow #7 from commit `20edbcd009f6d7a70edca28f6a8cc14ae5719134`; all seven jobs succeeded. These are preview artifacts, not signed commercial/store releases. The iOS IPA is unsigned. The Android package uses a temporary CI debug key unless owner signing secrets are configured. Back up app data before switching signing identities.

## مهم: محدودیت‌های نسخه پیش‌نمایش

- Cloud sync بین دستگاه‌ها هنوز سرویس تولیدی و conflict-aware نیست؛ زیرساخت و migrationهای Supabase وجود دارند اما پروژه واقعی مالک پیکربندی نشده است.
- دستیار آفلاین در برنامه وجود دارد؛ اتصال مدل زبانی OpenAI به gateway نیاز دارد و gateway باید روی سرور تحت کنترل مالک deploy و با کلید API پیکربندی شود.
- دیاگ ELM327 فقط روی Android و برای چند PID عمومی و خواندن خطا/Freeze Frame محدود است. آزمایش روی آداپتور و خودروی واقعی هنوز انجام نشده است.
- بانک جهانی و کامل تعمیرات OEM، نقشه انفجاری، محل پیچ‌ها، گشتاورها، نقشه سیم‌کشی و تطبیق قطعه برای تمام VINها در مخزن موجود نیست.
- پشتیبانی OBD روی iOS و Windows پیاده‌سازی نشده است.
- این پیاده‌سازی از Web UI مشترک، Java/WebView برای Android، Swift/WKWebView برای iOS و Electron برای دسکتاپ استفاده می‌کند. در کد فعلی Mojo استفاده نشده است.
- اطلاعات شخصی خودروها را در GitHub commit نکنید. GitHub محل سورس و انتشار فایل نصب است؛ Sync نیاز به backend امن و پیکربندی‌شده دارد.

## Current development build history

## Implemented in the merged 1.5.0 preview

- Garage, service history, reminders, vehicle-condition inspection checklists and dashboard. Inspection records support per-system status, odometer/date, notes, secure local persistence and backup/restore; they do not claim OEM inspection certification.
- Vehicle catalog search from the upstream SQLite catalog and VehiclesDB make/model taxonomy.
- Vehicle catalog detail view for the ODbL SQLite snapshot: model years, generations and typed engine/powertrain fields are exposed per selected make/model, with raw EAV engine specifications available on demand. These are upstream database records, not OEM-verified or VIN-specific fitment.
- A manual retry control is available when the first-run 60 MB vehicle database download fails; the status badge distinguishes taxonomy availability from the generation/engine database state.
- Runtime vehicle-technical SQLite snapshot pinned to an immutable upstream commit; exact Git blob SHA-1, file size, SQLite integrity and minimum hierarchy counts are checked before install. This ODbL dataset remains separate from the CC-BY and CC0 bundles.
- Separate offline FuelEconomy.gov U.S.-market configuration database with model year, engine displacement, cylinders, transmission, drivetrain, fuel type, standardized city/highway/combined MPG, CO₂ estimate and EV range where supplied.
- VIN decoding through the NHTSA vPIC API, including returned vehicle descriptor fields and make/model/year recall lookup.
- VIN report also retrieves NHTSA ODI consumer complaints for the decoded model-year/make/model combination, shows the agency-reported total and up to eight sampled records, and bounds the response to 50 records/selected fields. Complaints are not confirmed defects, failure rates or VIN-specific recall eligibility; this dataset is U.S.-market only.
- Bluetooth Classic SPP connection to paired ELM327 adapters. The Android JavaScript bridge now accepts only the currently implemented read-only OBD requests (Mode 01 PIDs 0C/0D/05/04/0B/0F/11/42, selected Mode 02 freeze-frame PIDs and Mode 03 DTC read); it rejects clear-code and unknown commands, and treats missing ELM prompt completion as an error. This hardening is CI-tested but physical adapter/vehicle validation is still required.
- Standard OBD-II Mode 01 PID reads on the current hardening branch: RPM (010C), speed (010D), coolant temperature (0105), calculated load (0104), intake manifold pressure (010B), intake air temperature (010F), throttle position (0111) and control-module voltage (0142). An ECU may not support every PID.
- A sequential Live Data monitor for the eight generic PIDs above, with a 60-sample in-page SVG trend, start/stop controls and a shared command queue. The selected vehicle also receives a timestamped diagnostic-session record (up to 2,400 samples/session); the chart buffer itself remains page-local.
- Standard OBD-II Mode 02 Freeze Frame reader requests the stored snapshot's triggering DTC (PID 02), engine RPM, vehicle speed, coolant temperature and calculated engine load. Unsupported or unavailable PIDs are reported explicitly; this is generic Mode 02 data, not manufacturer-specific extended freeze-frame coverage. Physical ELM327 validation is still pending.
- AES-GCM encryption of vehicle/service/reminder JSON using a non-exportable Android Keystore AES key.
- Technical document library with user-imported diagrams, wiring images and repair notes with mandatory source and rights metadata, stored locally using IndexedDB.
- Separate technical-library JSON backup and restore, including imported PDF/image file contents, with a 40 MiB aggregate source-file limit. Before Android Save As or browser download, the final UTF-8 JSON payload is checked against the 60 MiB ceiling; oversize exports fail with a specific message. This library backup is distinct from the vehicle/service-history and cloud record backups.
- Core vehicle/service/reminder backup supports a native Android Save As picker and a browser download fallback. Imported JSON is checked for file size, schema, per-record fields and duplicate IDs before it can replace local records; the 10 MiB export/import cap is enforced on both sides.
- Android WebView file selection is wired to the native picker, so JSON restore and PDF/image imports can select files from the device's document providers.
- Supabase email sign-up/sign-in and manual per-user cloud backup/restore client.
- Supabase SQL migration with Row Level Security policies.
- Separate owner-key-signed release workflow and a debug workflow that uses the same owner key when configured.

## Android installation and update behavior

- Stable Android application ID: `com.sj.maintenance`.
- **The debug APK workflow no longer relies on GitHub Actions cache for signing keys.** It uses the owner's private signing keystore from GitHub Actions secrets when those secrets are configured.
- The four required repository secrets are `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. The same key signs debug and release APKs, allowing compatible updates between these builds when the version code increases.
- When the secrets are absent, CI deliberately falls back to Android's runner-generated debug key so compilation and fresh-install testing can still run. Such an APK is **not update-safe**; the artifact contains `signing-info.txt` and explicitly marks `stable_owner_signing=false`.
- If an installed SJ Maintenance app was signed with a different certificate, Android will reject an update. Export a backup first, then perform a one-time uninstall/install migration. Do not uninstall while important local records remain unbacked-up.
- A release-signed APK and a debug APK built without the owner key are different signing identities and cannot update each other. Do not mix them on the same installation.

### Create and configure the signing key (one time)

Run these commands in Windows PowerShell. Choose a strong keystore password and key password and keep them private.

```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\sj-maintenance-release.jks" -alias sj-maintenance -keyalg RSA -keysize 4096 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\sj-maintenance-release.jks")) | Set-Clipboard
```

In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:

1. `ANDROID_KEYSTORE_BASE64` — paste the Base64 value copied by PowerShell.
2. `ANDROID_KEYSTORE_PASSWORD` — the keystore password.
3. `ANDROID_KEY_ALIAS` — `sj-maintenance`.
4. `ANDROID_KEY_PASSWORD` — the key password.

Never commit the JKS file or its passwords. Keep a separate encrypted backup of the JKS file; losing it can prevent future updates from being signed with the same application identity.

## Important coverage boundaries

### VIN and technical specifications
NHTSA vPIC is primarily a U.S. market manufacturer-reported decoding source. It does not guarantee complete decoding for every country, model, trim, engine or VIN. Recall lookup by make/model/year is not VIN-specific recall eligibility confirmation. The NHTSA ODI complaints endpoint is also queried by model year/make/model, not by the individual VIN; owner complaints are allegations/reports and do not establish a confirmed defect, defect prevalence or failure rate. The app displays only a bounded sample while retaining the agency-reported total count. Confirm recall eligibility and open safety actions with the vehicle manufacturer or relevant national authority. Confirm recalls and build configuration with the vehicle manufacturer or relevant national authority.

### Vehicle taxonomy and repair data
The bundled VehiclesDB taxonomy contains make/model indexing. A separate pinned ODbL SQLite catalog exposes upstream model years, generations and whatever engine/powertrain fields are populated for each record; those community records are not OEM-verified and do not establish VIN-specific fitment. Neither dataset is a complete parts, workshop or service database. No proprietary OEM service manual, wiring diagram, parts catalog, torque table or exploded-view image is bundled. The technical library accepts user-owned or properly licensed material and records its source/rights. A complete multi-brand repair corpus requires licensed supplier agreements or documented open datasets, plus vehicle/market applicability validation.

### Generic and manufacturer-specific diagnostic data
The offline OBDex bundle contains generic OBD-II DTC/PID reference data. Manufacturer-specific DTC coverage remains generic-only: the DriveForge vehicle-db candidate is pinned for research but quarantined because its own legal notes identify an unresolved upstream provenance gap in inherited Wal33D descriptions. CI prevents this candidate from entering the APK. See [DTC_SOURCE_REVIEW.md](DTC_SOURCE_REVIEW.md) and [data/dtc-candidate-policy.json](data/dtc-candidate-policy.json). The implemented adapter path is Bluetooth Classic RFCOMM/SPP for already-paired ELM327-compatible devices. It reads a small set of generic OBD-II live PIDs and the standard Mode 02 Freeze Frame fields documented above. BLE GATT adapters, USB/J2534, CAN-FD, DoIP, UDS manufacturer-specific diagnostics, ABS/SRS/TCM coding, bidirectional tests and ECU programming are not implemented. ELM327 clones vary; successful Bluetooth connection does not guarantee valid ECU communication.

### Fuel economy data
The EPA section is sourced from the official FuelEconomy.gov all-years CSV. It represents U.S.-market configurations and standardized test estimates, not real-world fuel consumption. It is not an OEM repair database and does not establish exact vehicle fitment outside its recorded configuration. If the official endpoint is unavailable during a build, the app labels this catalog unavailable rather than substituting unverified or stale data.

### Cloud accounts
The client supports Supabase email authentication and manual backup/restore. The owner must create a Supabase project and apply `backend/supabase/migrations/001_sj_user_backups.sql`. No cloud tenant is provisioned in this repository. Do not put a Supabase service-role key in the mobile app.

### Security
Personal vehicle/service/reminder records are encrypted at rest on Android with AES-GCM and an Android Keystore key. Cloud refresh tokens are also encrypted. Encrypted files are written to a synced temporary file and replaced while retaining a recoverable previous copy; recovery authenticates current and previous copies before deciding which to retain. Legacy WebView localStorage records are deleted only after a successful encrypted migration. If secure storage cannot be read, local writes and cloud restore are blocked; unsaved in-memory edits are rolled back when persistence fails. The technical document library and non-secret Supabase project configuration are stored in the app's private WebView data area; they are not covered by the same encrypted record file. The technical library has its own export/restore path. Core and technical-library exports are plaintext JSON files after saving; protect the exported files and store them securely. Android backup is disabled. A device reset or app uninstall can remove local data, so keep exported backups.

## Historical validation (Build #217)

- Run: https://github.com/sheri211/sj-maintenance/actions/runs/49821211218
- Commit: `405cb7d2cc5c16bfc5e7d13cfa38d7004af2f38b`
- **61 Python tests passed**, including five NHTSA complaints integration contract tests.
- JavaScript syntax validation, source registry, OEM coverage and DTC quarantine gates passed.
- Gradle debug APK build and APK signature verification passed.
- Artifact ID: `17012560776`; archive SHA-256: `6d9fd796ee3c702ba7512852823b8e64308a8daaec5fb4d80edd6d3cde8bd3d3`.
- APK SHA-256: `4825b54aa562adfee33751ea52ddabb7076c2de711fb5db942fb6bc23c9f82ae`.
- Owner signing secrets remain unconfigured; the APK is runner-signed and not safe to install over an existing SJ Maintenance package.
- EPA's official bulk endpoint returned HTTP 503; no stale EPA dataset was substituted.

## Build and verification

- Debug APK: [Android APK workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-apk.yml)
- Signed release: [Release workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-release.yml)
- Python tests: `py -m unittest discover -s tests -v`

A successful Gradle build verifies compilation and packaging, not physical-device compatibility. Test on a real device and with the exact ELM327 adapter model before production deployment. Every APK artifact includes a signing manifest with its certificate SHA-256 and APK SHA-256; check `stable_owner_signing` before installing over an existing copy.

## Offline public data bundle

Android CI builds a reproducible offline data bundle from pinned upstream revisions:

- VehiclesDB vehicle taxonomy: CC BY 4.0, with visible attribution in the app.
- OBDex generic OBD-II DTC and PID records: data CC0-1.0; upstream source URLs and reviewed dates are retained per record.
- The existing `vehicle-makes-models` SQLite database remains separate under ODbL 1.0.

See [DATA_PIPELINE.md](DATA_PIPELINE.md) and [data/sources.json](data/sources.json) for source scope, license and ingestion policy.

## Visual identity

- Official launcher artwork: the exact image supplied by the owner (black glossy rounded-square tile, metallic silver SJ monogram, streamlined car silhouette, red accent and `MAINTENANCE` wordmark). It is encoded as a 512 × 512 WebP and is the shared source used for both Android launcher and in-app favicon.
- Android CI decodes the checked-in Base64 WebP into `mipmap-nodpi/ic_launcher.webp` and the WebView asset `icon.webp`; the Android manifest points both `icon` and `roundIcon` to that launcher resource.
- The former warm-porcelain SJ vector is no longer the active launcher or browser icon.


## Development build 1.4.4

- Version code 9 adds a vehicle-condition inspection log with user-entered status for brakes, tyres, lights, fluids, leaks, battery, steering/suspension and safety/visibility checks.
- Inspections are included in encrypted Android core-data persistence and core JSON/cloud backup. Legacy backups created before inspections remain importable; their inspection collection defaults to empty.
- No generic or OEM inspection interval is inferred. This is a user-entered condition record, not an OEM service schedule or a substitute for professional inspection.
- The launcher and web icon use the owner-uploaded image as one common 512 × 512 WebP source.


## Product and engineering governance

The long-term product scope and delivery gates are maintained in the repository:

- [Master Product & Engineering Specification](docs/MASTER_PRODUCT_ENGINEERING_SPEC.md)
- [Architecture Decision Records](docs/ARCHITECTURE_DECISIONS.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Capability Matrix — actual vs planned support](docs/CAPABILITY_MATRIX.md)
- [Security Baseline](docs/SECURITY_BASELINE.md)
- [Production Release Gates](docs/RELEASE_GATES.md)

These documents distinguish existing code from planned work. A capability must not be advertised as supported until its specific platform, VCI, vehicle/ECU coverage and test evidence are recorded.


## Development build 1.4.5

- Version code 10 hardens the ELM327 bridge with an explicit read-only command allowlist and rejects unimplemented/state-changing commands on the generic bridge.
- ELM response handling requires the adapter prompt terminator before reporting command success; incomplete and empty responses are errors.
- Existing implemented Mode 01 PID reads remain permitted: RPM, vehicle speed, coolant temperature and calculated engine load.
- Backend migration 002 defines the initial multi-tenant core schema and is executed in PostgreSQL 16 CI with two-user RLS, billing-write denial and diagnostic-history retention checks. This is a schema test, not a deployed owner Supabase service.
- The build remains a development/debug artifact unless owner-controlled signing secrets are configured.


## Web PWA package

The web build workflow creates an installable Progressive Web App package for supported browsers. It caches the application shell for offline reopening; user data remains in browser storage on that device. The PWA does not provide Android Bluetooth/VCI access, the native SQLite vehicle catalog, a production cloud API, or professional OEM diagnostics. Those capabilities remain platform/backend/hardware-dependent.

## Development build 1.4.5 — current verified snapshot

- The earlier Android versionCode 10 baseline included the ELM327 read-only bridge allowlist and four-PID monitor. The current development branch extends the read-only allowlist and monitor to eight generic powertrain PIDs.
- Android Build #288 passed CI and produced a verified Debug APK. APK SHA-256: `e4b3b0feab1362e6d1aa20a0d9cca44b745209db460a4c55d6325ecdc382a1ec`.
- The build manifest reports `stable_owner_signing=false`. It is not safe to assume update compatibility with a previously installed package signed with another key.
- Backend PostgreSQL integration workflow #24 passed migration application/re-application and two-user RLS/billing-boundary tests. This is not a deployed production Supabase service.
- Web PWA workflow #8 passed manifest, service-worker, syntax and ZIP packaging checks. The ZIP package is browser-local and does not provide production cloud/API or native VCI functionality.
- See [PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for the current branch SHA, CI evidence, remaining work and owner-controlled dependencies.


**Installation guide:** [Android APK and Web PWA installation](docs/INSTALLATION.md).


## Latest security validation

- Android WebView hardening and Content Security Policy are included in Build #288.
- CodeQL workflow #25 passed for Java/Kotlin, JavaScript/TypeScript and Python: https://github.com/sheri211/sj-maintenance/actions/runs/49906449653
- PostgreSQL integration workflow #34 passed: https://github.com/sheri211/sj-maintenance/actions/runs/49906449827
- Dependency Review remains skipped until GitHub Dependency Graph is enabled and repository variable `SJ_ENABLE_DEPENDENCY_REVIEW=true` is set.
- Installation instructions: [docs/INSTALLATION.md](docs/INSTALLATION.md).


## Current work in progress — automatic sync and diagnostic session history

The branch [`feature/automatic-cloud-sync`](https://github.com/sheri211/sj-maintenance/tree/feature/automatic-cloud-sync) contains a conflict-aware core-backup synchronizer, local-save/active-app polling, a database revision trigger migration, timestamped generic Android OBD session records, and new unit/CI tests. It is not yet a production sync deployment or a full multi-ECU diagnostic implementation. See [the branch status notes](docs/PROJECT_STATUS.md) and [cloud setup/security limitations](backend/README.md).
