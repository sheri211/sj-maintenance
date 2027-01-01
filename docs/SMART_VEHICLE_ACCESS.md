# Smart Vehicle Access — Implementation Contract

**Status:** Platform-neutral source-selection core and Android BLE advertisement/GATT discovery implemented. Adapter-specific OBD transport and physical validation remain gated.
**Branch:** `feature/automotive-ai-core`
**PR:** #12 (must remain open and unmerged).

## Product rule

SJ Maintenance must use the richest vehicle data path that is actually available on the current vehicle, phone, region and account. It must not infer ECU access from Bluetooth pairing, Android Auto, Apple CarPlay, GPS or a stereo/head-unit connection.

## Source hierarchy

1. Read-only ECU data from a protocol-ready, vehicle-bound diagnostic transport.
2. Verified OEM telematics data after the user links the account and grants consent.
3. Explicit user-entered values for fields such as odometer baseline.
4. Phone GPS for trip distance and phone-derived speed only; never as the vehicle odometer.

A generic Bluetooth head unit is not an ECU source. Android Auto and CarPlay do not expose unrestricted ECU signals. The app must not silently transmit VIN, plate, customer data or diagnostic history to a provider.

## Implemented in this increment

- `app/sj-vehicle-access.js`: pure, platform-neutral connection-plan and signal-source resolver.
- Signal-specific allowlists, units, freshness windows and source priority.
- OBD sources require an explicit protocol-ready, read-only transport.
- OEM cloud sources require a verified provider, linked account and explicit consent.
- GPS is explicitly excluded from odometer authority.
- Every accepted observation requires a vehicle ID, source ID, timestamp and expected unit; cross-vehicle source binding is rejected.
- Android/iOS/desktop/web connection plans are permission-aware and do not request permissions themselves.
- Unit tests cover source ranking, stereo rejection, GPS boundaries, stale data, OEM consent and vehicle binding.

## Android BLE discovery increment

- The Android shell now performs a permission-gated, 12-second balanced BLE advertisement scan.
- Android 12+ requests Nearby Devices scan/connect permissions; Android 6–11 requests fine location only when the user starts a scan.
- Results are deduplicated for the scan session and include temporary device address, advertised name, RSSI and advertised service UUIDs.
- Nordic UART and FFE0-like service advertisements are labeled as profile hints only. They are not proof that a device is an OBD adapter or that its firmware speaks ELM327.
- The PWA displays a clear discovery-only disclaimer. BLE discoveries are not added to the bonded Classic SPP device list and cannot be passed to the Classic SPP connect action.
- Both successful and failed GATT callbacks restore the UI connect controls, allowing a retry after transient errors.
- A user-selected, connectable BLE advertisement can open a bounded Android GATT session. SJ enumerates service UUIDs and characteristic capability flags, with a 15-second timeout and explicit disconnect control. It does not read characteristic values, subscribe to notifications or write characteristics.
- The scan uses balanced mode and stops after 12 seconds; it does not run continuously in the background.

## BLE UART profile assessment increment

- `app/sj-ble-profile.js` validates the discovered GATT topology against the exact Nordic UART Service UUID and its expected TX (write/write-without-response) and RX (notify/indicate) characteristic UUIDs.
- A complete match is reported only as `uart_transport_candidate`; the result explicitly keeps `protocolReady=false` and `canStartObdSession=false`.
- Missing characteristics, unsupported properties, duplicate service instances, unknown UUIDs and FFE0-like vendor services fail closed.
- The UI displays the profile assessment and explicitly states that no OBD command is sent. A UUID match does not establish ELM327 firmware, adapter identity, ECU access or vehicle compatibility.
- Automated regression tests cover complete/incomplete/ambiguous/unknown/vendor-specific profiles and malformed or oversized reports.

## BLE GATT lifecycle hardening increment

- Each GATT connection attempt receives a monotonically increasing session ID. Callbacks and the 15-second timeout are accepted only for the current session.
- A callback from a replaced/closed GATT object cannot complete a newer request, close the newer connection, or publish a stale service report.
- Replacing a connection invalidates the previous session before closing its GATT object.
- Explicit disconnect invalidates the active session before closing the socket and reports a cancellation result to the UI exactly once.
- Activity destruction now closes the active BLE GATT connection in addition to stopping BLE scans.
- Regression checks assert session-generation guards, stale-callback rejection, explicit cancellation and Activity cleanup. Android CI remains the authoritative Java compilation check.

## Not implemented by this increment

- BLE GATT connection and bounded service/characteristic enumeration are implemented. No characteristic is written or subscribed to; adapter-specific UART framing and OBD command transport remain unimplemented.
- Wi-Fi diagnostic adapters and discovery.
- OEM account OAuth flows or production manufacturer APIs.
- Android Auto / CarPlay ECU access (not exposed by those platforms).
- Background always-on connectivity. Mobile operating systems can suspend scans and background work.
- Universal odometer or full-module ECU access.

## Next engineering gates

### A. Android BLE
Implement GATT only for confirmed adapter profiles (for example Nordic UART and HM-10 after firmware/protocol confirmation), with bounded service discovery, notification subscription, serialized command/response framing, disconnect cleanup, runtime permission handling and physical adapter tests. Never infer ELM327 support from a service UUID alone. Do not select arbitrary writable characteristics or send commands to unknown services.

### B. iOS and desktop
Evaluate CoreBluetooth and desktop BLE APIs separately. Keep platform capability reporting honest; do not imply that Android transport code is portable.

### C. OEM integrations
Create one adapter per manufacturer/provider only after official API documentation, regional availability, user OAuth, data scopes, privacy review and contractual rights are verified.

### D. Background and notifications
Use OS-approved companion/foreground/background mechanisms with visible permissions and battery impact. Server-side reminder scheduling is separate from Bluetooth connectivity and must not depend on the app remaining open.

## Acceptance requirements

- No signal may be displayed as ECU-observed without a protocol-ready, vehicle-bound ECU source.
- No GPS-derived value may update the vehicle odometer.
- No source may cross vehicle IDs.
- Every observation carries source, transport, timestamp, unit and verification class.
- Missing/unsupported/stale values remain unavailable; never substitute fake values.
- Read-only diagnostic scope remains enforced.
- Native transport claims require automated tests plus physical tests on named adapter firmware and vehicle/ECU combinations.
