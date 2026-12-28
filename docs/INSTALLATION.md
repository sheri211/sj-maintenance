# SJ Maintenance — Installation and Test Guide

> **1.5.0 preview (all platforms):** see [DOWNLOADS.md](DOWNLOADS.md). The sections below describe the earlier 1.4.5 artifacts.

This guide applies to the current **development** artifacts. It does not describe a production release.

## 1. Android APK (1.4.5, versionCode 10)

1. Download `SJ-Maintenance-1.4.5.apk` from the linked GitHub Actions artifact or the provided direct download.
2. On Android, open the downloaded APK and permit installation for the browser/file manager that opened it.
3. Install and launch **SJ Maintenance**.
4. Add a test vehicle, service record and inspection.
5. Export a backup from the Backup section before testing updates or uninstalling.

### Important signing warning

The current artifact reports `stable_owner_signing=false` and is signed with a runner-generated Debug certificate. It can be used for a fresh development installation, but Android may reject it as an update to an already installed app signed with another certificate.

Do not uninstall an existing SJ Maintenance installation until its backup file has been exported and checked. A production/update-safe build requires the owner's persistent keystore and the four protected GitHub Actions secrets documented in the root README.

### ELM327

The app currently implements a Bluetooth Classic/SPP path and a limited generic read-only OBD command set. Pair the adapter in Android settings first. Hardware connection and live data must be tested on the exact adapter and vehicle. A successful Bluetooth pairing is not proof of ECU communication or professional multi-system diagnostics.

## 2. Web PWA package

The PWA ZIP contains:
- `index.html`, `styles.css`, `app.js`.
- `manifest.webmanifest`.
- `sw.js` service worker.
- The owner's 512×512 `icon.webp`.

1. Download `SJ-Maintenance-Web-PWA.zip`.
2. Extract the archive.
3. Serve the extracted `sj-maintenance` folder over HTTPS or localhost. Do not open `index.html` directly using a `file://` URL; Service Workers require a secure context.
4. On Windows with Python installed, open PowerShell in the extracted folder and run:

```powershell
py -m http.server 8080
```

5. Open `http://localhost:8080` on that same computer in a supported browser.
6. Use the browser's Install App / Add to Home Screen command if it offers one.

For installation on other devices, publish the folder on an owner-controlled HTTPS static host. The repository currently builds the PWA ZIP but does not deploy a public HTTPS site.

### PWA limitations

- User data stays in that browser's local storage on that device.
- No production cloud API or cross-device synchronization is deployed.
- Native Android Bluetooth/VCI bridge and the native offline SQLite vehicle catalog are not available in the PWA.
- It is not a native Windows, macOS, Linux or iOS application package.

## 3. Current GitHub build evidence

- Android Build #287: https://github.com/sheri211/sj-maintenance/actions/runs/49905069010
- Backend PostgreSQL integration #30: https://github.com/sheri211/sj-maintenance/actions/runs/49905269738
- Web PWA #17: https://github.com/sheri211/sj-maintenance/actions/runs/49905269596
- Current CodeQL workflow: https://github.com/sheri211/sj-maintenance/actions/workflows/codeql.yml

A green CI build verifies the checks executed by that workflow. It does not replace physical vehicle tests, store review, an independent security audit or production environment validation.
