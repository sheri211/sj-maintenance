# SJ Maintenance

Android-first, local-first vehicle maintenance and diagnostics workspace.

## Implemented in this branch

- Garage, service history, reminders and dashboard.
- Vehicle catalog search from the upstream SQLite catalog and VehiclesDB make/model taxonomy.
- Separate offline FuelEconomy.gov U.S.-market configuration database with model year, engine displacement, cylinders, transmission, drivetrain, fuel type, standardized city/highway/combined MPG, CO₂ estimate and EV range where supplied.
- VIN decoding through the NHTSA vPIC API, including returned vehicle descriptor fields and make/model/year recall lookup.
- Bluetooth Classic SPP connection to paired ELM327 adapters.
- Standard OBD-II Mode 01 PID reads: engine RPM (010C), vehicle speed (010D), coolant temperature (0105) and calculated engine load (0104).
- AES-GCM encryption of vehicle/service/reminder JSON using a non-exportable Android Keystore AES key.
- Technical document library with user-imported diagrams, wiring images and repair notes with mandatory source and rights metadata, stored locally using IndexedDB.
- Supabase email sign-up/sign-in and manual per-user cloud backup/restore client.
- Supabase SQL migration with Row Level Security policies.
- Separate signed-release workflow gated by owner-provided Android signing secrets.

## Android installation and update behavior

- Stable Android application ID: `com.sj.maintenance`.
- Debug APKs from this repository are now signed with one persistent **development-only** certificate so later debug builds can update earlier debug builds without a signature mismatch.
- The development keystore is public in this repository and is **not a production signing key**. Never use it to publish a Play Store or customer release.
- The previous CI workflow used the runner's automatically generated debug key. That key changed between clean GitHub Actions runners, so Android could reject a new APK as a conflicting package even though its application ID was unchanged.
- **One-time migration:** before installing the first APK signed with the stable development key, back up/export your app data and uninstall the old SJ Maintenance debug build. Android does not permit replacing an installed package signed by a different certificate. Uninstalling removes private local app data. After this one-time migration, future debug APKs from this workflow use the same certificate and can be installed as updates.
- Do not uninstall if you need local records and have not exported/backed them up. If the old app is still installed, use its in-app backup/export first.
- Production releases use a separate owner-controlled private keystore. A production-signed build and a development-signed build cannot update each other.

## Important coverage boundaries

### VIN and technical specifications
NHTSA vPIC is primarily a U.S. market manufacturer-reported decoding source. It does not guarantee complete decoding for every country, model, trim, engine or VIN. Recall lookup by make/model/year is not VIN-specific recall eligibility confirmation. Confirm recalls and build configuration with the vehicle manufacturer or relevant national authority.

### Fuel economy data
The EPA section is sourced from the official FuelEconomy.gov all-years CSV. It represents U.S.-market configurations and standardized test estimates, not real-world fuel consumption. It is not an OEM repair database and does not establish exact vehicle fitment outside its recorded configuration. Source archive and SQLite SHA-256 digests and retrieval timestamp are recorded. Third-party photographs and separately licensed media are not bundled.

### Repair data, wiring and exploded diagrams
No proprietary OEM service manual, wiring diagram, parts catalog or exploded-view image is bundled. The technical library accepts user-owned or properly licensed material and records its source/rights. A complete multi-brand repair corpus requires licensed supplier agreements or documented open datasets, plus vehicle/market applicability validation.

### OBD-II
The implemented adapter path is Bluetooth Classic RFCOMM/SPP for already-paired ELM327-compatible devices. It reads a small set of generic OBD-II live PIDs. BLE GATT adapters, USB/J2534, CAN-FD, DoIP, UDS manufacturer-specific diagnostics, ABS/SRS/TCM coding, bidirectional tests and ECU programming are not implemented. ELM327 clones vary; successful Bluetooth connection does not guarantee valid ECU communication.

### Cloud accounts
The client supports Supabase email authentication and manual backup/restore. The owner must create a Supabase project and apply `backend/supabase/migrations/001_sj_user_backups.sql`. No cloud tenant is provisioned in this repository. Do not put a Supabase service-role key in the mobile app.

### Security
Personal vehicle/service/reminder records are encrypted at rest on Android with AES-GCM and an Android Keystore key. Cloud refresh tokens are also encrypted. The technical document library and non-secret Supabase project configuration are stored in the app's private WebView data area; they are not covered by the same encrypted record file. Android backup is disabled. A device reset or app uninstall can remove local data, so keep an exported backup.

## Signed Android release

A production-signed release requires the owner to create and protect their own upload keystore and configure these GitHub Actions repository secrets:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Never commit the production keystore or passwords. Losing the keystore can prevent future updates from being signed with the same app identity.

## Build and test

- Debug APK: [Android APK workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-apk.yml)
- Signed release: [Release workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-release.yml)
- Python tests: `py -m unittest discover -s tests -v`

A successful Gradle build verifies compilation and packaging, not physical-device compatibility. Test on a real device and with the exact ELM327 adapter model before production deployment.

## Offline public data bundle

Android CI builds a reproducible offline data bundle from pinned upstream revisions:

- VehiclesDB vehicle taxonomy: CC BY 4.0, with visible attribution in the app.
- OBDex generic OBD-II DTC and PID records: data CC0-1.0; upstream source URLs and reviewed dates are retained per record.
- The existing `vehicle-makes-models` SQLite database remains separate under ODbL 1.0.

See [DATA_PIPELINE.md](DATA_PIPELINE.md) and [data/sources.json](data/sources.json) for source scope, license and ingestion policy.

## Visual identity

- Launcher mark: restrained SJ ligature in near-black on warm porcelain, framed by a fine architectural border.
- Palette: porcelain `#EEECE5`, ink `#171A19`, muted antique bronze `#9A8059`.
- The Android launcher vector and web SVG share the same visual mark.
