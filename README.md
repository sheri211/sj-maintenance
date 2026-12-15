# SJ Maintenance

Android-first, local-first vehicle maintenance and diagnostics workspace.

## Implemented in this branch

- Garage, service history, reminders and dashboard.
- Vehicle catalog search from the upstream SQLite catalog and VehiclesDB make/model taxonomy.
- Separate offline FuelEconomy.gov U.S.-market configuration database with model year, engine displacement, cylinders, transmission, drivetrain, fuel type, standardized city/highway/combined MPG, CO₂ estimate and EV range where supplied.
- VIN decoding through the NHTSA vPIC API, including the returned vehicle descriptor fields and a make/model/year recall lookup.
- Bluetooth Classic SPP connection to paired ELM327 adapters.
- Standard OBD-II Mode 01 PID reads: engine RPM (010C), vehicle speed (010D), coolant temperature (0105) and calculated engine load (0104).
- AES-GCM encryption of vehicle/service/reminder JSON using a non-exportable Android Keystore AES key.
- Technical document library: user-imported diagrams, wiring images and repair notes with mandatory source and rights metadata, stored locally using IndexedDB.
- Supabase email sign-up/sign-in and manual per-user cloud backup/restore client.
- Supabase SQL migration with Row Level Security policies.
- Separate signed-release workflow gated by owner-provided Android signing secrets.

## Important coverage boundaries

### VIN and technical specifications
NHTSA vPIC is primarily a U.S. market manufacturer-reported decoding source. It does not guarantee complete decoding for every country, model, trim, engine or VIN. Recall lookup by make/model/year is not a VIN-specific recall eligibility confirmation. Confirm recalls and build configuration with the vehicle manufacturer or the relevant national authority.

### Fuel economy data
The EPA section is sourced from the official FuelEconomy.gov all-years CSV (1984-current in the source publication). It represents U.S.-market configurations and standardized test estimates, not real-world fuel consumption. It is not an OEM repair database and does not establish exact vehicle fitment outside its recorded configuration. The build records source archive and SQLite SHA-256 digests and the retrieval timestamp. The FuelEconomy.gov credit line is retained; third-party photographs and separately licensed media are not bundled.

### Repair data, wiring and exploded diagrams
No proprietary OEM service manual, wiring diagram, parts catalog or exploded-view image is bundled. The technical library accepts user-owned or properly licensed material and records its source/rights. This avoids fabricated fitment and unauthorized redistribution. A complete multi-brand repair corpus requires licensed supplier agreements or documented open datasets, plus vehicle/market applicability validation.

### OBD-II
The implemented adapter path is Bluetooth Classic RFCOMM/SPP for already-paired ELM327-compatible devices. It reads a small set of generic OBD-II live PIDs. BLE GATT adapters, USB/J2534, CAN-FD, DoIP, UDS manufacturer-specific diagnostics, ABS/SRS/TCM coding, bidirectional tests and ECU programming are not implemented. ELM327 clones vary; successful Bluetooth connection does not guarantee valid ECU communication.

### Cloud accounts
The client supports Supabase email authentication and manual backup/restore. The owner must create a Supabase project and apply `backend/supabase/migrations/001_sj_user_backups.sql`. No cloud tenant is provisioned in this repository. Do not put a Supabase service-role key in the mobile app. The public anon/publishable key is intended for clients and relies on correctly configured RLS.

### Security
Personal vehicle/service/reminder records are encrypted at rest on Android with AES-GCM and an Android Keystore key. Cloud refresh tokens are also encrypted. The technical document library and non-secret Supabase project configuration are stored in the app's private WebView data area; they are not covered by the same encrypted record file. Android backup is disabled. A device reset or app uninstall can remove local data, so keep an exported backup.

## Signed Android release

The debug APK workflow does not require a signing key. A production-signed release requires the owner to create and protect their own upload keystore and configure these GitHub Actions repository secrets:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded JKS/PKCS12 keystore file.
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Never commit the keystore or passwords. After setting the secrets, run the **Build signed SJ Maintenance release** workflow or push a `v*` tag. The workflow fails closed when any secret is missing. Keep a secure offline copy of the keystore: losing it can prevent future updates from being signed with the same app identity.

## Build and test

- Debug APK: [Android APK workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-apk.yml)
- Signed release: [Release workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-release.yml)
- Windows web development: install Python 3.10+, run `py .\\scripts\\download_vehicle_db.py`, then `py .\\server.py` and open `http://127.0.0.1:4173`.
- Python importer tests: `py -m unittest discover -s tests -v`.

A successful Gradle build verifies compilation and packaging, not physical-device compatibility. Test on each supported Android version, with the exact ELM327 adapter model, and with two separate Supabase test accounts before production deployment.

## Offline public data bundle

Android CI builds a reproducible offline data bundle from pinned upstream revisions:

- VehiclesDB vehicle taxonomy (make/model and vehicle kind): CC BY 4.0, with visible attribution in the app.
- OBDex generic OBD-II DTC and PID records: data CC0-1.0; the upstream source URLs and reviewed dates are retained per record.
- The existing `vehicle-makes-models` SQLite database remains separate under ODbL 1.0. It is not silently merged with the CC BY/CC0 sources.

The build script is `scripts/build_open_data_bundle.py`. It validates source structure, minimum record counts, duplicate keys and SQLite integrity, then writes a SHA-256 data manifest under Android assets. The Android app searches the offline vehicle taxonomy and generic DTC database. Data completeness is not implied: OEM-specific DTCs, repair manuals, exact wiring diagrams, parts fitment and vehicle-specific exploded views require separately verified or licensed sources.

See [DATA_PIPELINE.md](DATA_PIPELINE.md) and [data/sources.json](data/sources.json) for source scope, license and ingestion policy.

## Source registry quality gate

Before downloading or packaging data, Android CI runs `scripts/validate_source_registry.py`. It rejects duplicate source IDs, missing license/attribution/scope/limitations metadata, and non-HTTPS source links. Regression tests live in `tests/test_source_registry.py`. This gate validates registry structure and provenance metadata; it does not certify the factual accuracy of a source or grant redistribution rights.

## Visual identity

- Launcher mark: minimal SJ monogram in a rounded dark tile.
- Base: deep graphite/navy `#0B0F14`.
- Surfaces: slate `#131C26`.
- Primary accent: restrained lime `#C6F36B`.
- Secondary accent: cool blue `#8EB8FF`.
- Text: soft white `#EDF2F4`.

The interface is designed dark-first, responsive and Persian-first; the web icon and Android launcher vector use the same visual identity.
