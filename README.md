# SJ Maintenance

SJ Maintenance is an Android-first, local-first vehicle care application. The repository currently contains an Android WebView shell, a responsive Persian-first interface, a vehicle catalog integration, and local vehicle/service/reminder records.

## Android APK

The Android debug APK is built by GitHub Actions on pushes affecting the Android or app sources.

1. Open the [Android APK workflow](https://github.com/sheri211/sj-maintenance/actions/workflows/android-apk.yml).
2. Open the latest successful run.
3. Download the `sj-maintenance-android-debug` artifact.
4. Extract the ZIP and install `app-debug.apk` on an Android device. Allow installation from the browser/file manager if Android asks.

This is a debug build for testing, not a signed production release. A production release requires a protected signing key, release build configuration, and upgrade/signing verification.

## Current implemented functionality

- Android app shell using native Android WebView.
- Persian-first responsive interface with a language toggle.
- Personal garage: add and delete vehicle records.
- Service and repair history: date, operation, odometer, cost and notes.
- Reminders: due date and/or odometer, completion state.
- Dashboard summaries and recent activity.
- Local device persistence using WebView DOM storage.
- JSON backup generation, clipboard copy, and JSON restore.
- Vehicle catalog search against a locally stored SQLite database after initial download.
- SQLite integrity and required-table checks before installation.
- GitHub Actions debug APK build.

## Vehicle catalog data

The upstream database is downloaded from `vehicle-makes-models` on first app launch. It contains makes, models, generations, engine variants and raw engine specifications as documented by that project. The upstream dataset's published counts are time-dependent.

The dataset is not a VIN-specific OEM fitment system and does not provide complete repair manuals, service bulletins, wiring diagrams, parts catalogs, exploded diagrams or licensed vehicle/part photographs. These require additional verified sources and redistribution rights. Missing technical data is not fabricated.

## Known limitations — not production-ready yet

- User records currently use WebView local storage, not an encrypted relational account database or cloud synchronization. Clearing app storage can remove records; export backups regularly.
- Catalog database is downloaded from the upstream `main` branch; a pinned immutable release and cryptographic checksum are still required for production.
- Catalog search currently returns make/model/generation/engine counts; complete detailed technical-specification screens are not implemented.
- No VIN scanner/decoder integration, OBD-II live data, Bluetooth adapter support, multi-user authentication, cloud sync, workshop roles, or server administration.
- No licensed OEM repair content, exploded diagrams, wiring diagrams, or comprehensive parts fitment.
- The current APK is a debug artifact, not a signed store-ready release.
- Automated build success confirms compilation only; it does not replace device testing across Android versions and hardware.

## Windows development server

1. Install Python 3.10+.
2. Run `py .\\scripts\\download_vehicle_db.py`.
3. Run `py .\\server.py`.
4. Open `http://127.0.0.1:4173`.

## Data license

The upstream vehicle database is licensed under ODbL 1.0. Review [DATA_SOURCES.md](DATA_SOURCES.md) and the license terms before redistribution or commercial use. Upstream code license MIT does not replace the database license.
