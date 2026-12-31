# Automatic odometer capture and service reminders

## Scope and safety

SJ Maintenance Android currently supports paired Bluetooth Classic / SPP ELM327 adapters. This increment adds optional SAE J1979 Mode 01 PID A6 parsing. The PID response is four bytes and represents tenths of a kilometre. PID A6 is optional: an ECU that does not support it may return no data. A Bluetooth connection to an infotainment/head unit does not imply access to the instrument-cluster odometer.

The application must never substitute GPS distance, vehicle speed, trip distance, or engine hours for the odometer. Unsupported, malformed, ambiguous multi-ECU, or implausible replies are treated as unavailable.

## Capture flow

1. Pair a compatible ELM327 adapter in Android settings.
2. Connect from Diagnostics.
3. Select the vehicle whose odometer is being read.
4. Request PID 01 A6.
5. Review the returned value and source.
6. Explicitly confirm before updating the vehicle record.
7. If the reading is lower than the latest known odometer, do not overwrite; require manual reconciliation.

No write-mode ECU commands are introduced. The command whitelist remains read-only.

## Maintenance reminders

Existing reminders already support independent date and kilometre due thresholds and recurrence. Oil changes should be configured using the vehicle manufacturer's service schedule, oil specification, and operating conditions; no universal interval is assumed. The due state is reached when either the date or odometer threshold is reached.

## Notification delivery status

- In-app due-state evaluation: available when the application is open.
- Android local notifications while the app is closed: not included in this increment.
- Server-scheduled email and push delivery: requires a user-verified email address, explicit notification preferences, configured Resend sender/domain, a scheduled backend worker, and delivery deduplication. It must not be reported as active until deployed and end-to-end tested.
- Browser/PWA push: requires a push subscription and a server-side Web Push sender; a service worker alone does not provide scheduled delivery.

## Acceptance checks

- PID A6 sample `41 A6 00 01 E2 40` decodes to 12,345.6 km.
- No response or unsupported PID leaves the odometer unchanged.
- Multiple ECU responses are rejected as ambiguous.
- A reading below the known odometer cannot silently overwrite it.
- A confirmed reading updates only the selected vehicle.
- Existing date/km reminder recurrence remains intact.
