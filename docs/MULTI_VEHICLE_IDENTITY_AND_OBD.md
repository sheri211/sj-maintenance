# Multi-vehicle identity and OBD-II VIN discovery

## Product behavior

SJ Maintenance supports multiple vehicle records per local profile/account. Workshop vehicles can be associated with a customer record through `customerId`. Service records, reminders, inspections, fuel entries, ownership costs, orders and diagnostic sessions carry their own `vehicleId`; they must never be written to a global "current car" without a vehicle reference.

The OBD workflow adds a second identity check before any diagnostic session is saved:

1. Connect a paired Bluetooth Classic SPP ELM327-compatible adapter.
2. Once the adapter initialization succeeds, the app requests read-only OBD service `09 02` (VIN).
3. A syntactically valid 17-character VIN is matched against vehicle records.
4. Exactly one match selects that vehicle and binds the diagnostic session to its immutable local vehicle ID.
5. If the VIN is not stored, the app requires the user to select the correct vehicle and explicitly bind the detected VIN.
6. If the ECU does not return a VIN, the app requires an explicit manual vehicle selection and confirmation for this connection.
7. If multiple different VINs are returned, or the same VIN exists on multiple records, automatic matching is refused.
8. Odometer capture, DTC, Freeze Frame and live-data sessions are blocked until the vehicle binding is confirmed.

The app never uses the Bluetooth adapter MAC/name, GPS, speed, or last selected vehicle as proof of vehicle identity. A generic ELM327 adapter can be moved between vehicles; its Bluetooth identity does not identify the car.

## VIN and privacy

- Full VIN is optional on manual vehicle creation. The garage list masks it and shows only its final four characters.
- A VIN read from the ECU is not stored in a vehicle record until it uniquely matches an existing record or the user explicitly confirms a binding.
- Duplicate VIN records are rejected during vehicle creation and treated as ambiguous if legacy/imported data already contains duplicates.
- The full VIN is included in the user's vehicle backup and may be included in cloud sync when the user has enabled it. Treat it as vehicle-linked personal data; do not put it in logs, issue comments, screenshots or analytics.
- The diagnostic session records the selected vehicle ID, VIN evidence (when available), and whether identity came from ECU VIN or explicit manual confirmation.

## Current hardware and protocol scope

Implemented in this increment:
- Android Bluetooth Classic RFCOMM / SPP connection to paired ELM327-compatible adapters.
- Read-only OBD Mode 09 PID 02 VIN request.
- Mode 01 generic live-data PIDs already implemented by the app.
- Mode 01 PID A6 odometer capture when the ECU actually supports it.
- Generic Mode 03 DTC and selected Mode 02 Freeze Frame reads.
- Per-vehicle diagnostic session history and identity confirmation.

Not implemented / not guaranteed:
- Bluetooth Low Energy (BLE) GATT adapter support. Many low-cost adapters are BLE-only or use vendor-specific services; Classic SPP cannot connect to them.
- Bluetooth car-stereo/head-unit data access. A stereo pairing does not expose ECU VIN or odometer unless a supported OEM/head-unit integration explicitly provides those signals.
- Manufacturer-specific VIN discovery, multi-ECU scan, gateway security access, UDS routines, coding, programming, actuator tests, DTC clearing, ABS/SRS/TCM coverage.
- Guaranteed VIN or odometer support on every ECU. A standards-defined service/PID may be unsupported, filtered by a gateway, or return malformed/incomplete data.
- Continuous background connection after app closure. Android background execution, Bluetooth permissions, power management and adapter behavior impose platform limits.
- Automatic vehicle recognition based only on an adapter. Adapter-to-car mapping is not reliable when the same adapter is used on multiple vehicles.

## Data quality rules

- A VIN must contain 17 valid VIN characters; I, O and Q are rejected.
- The parser accepts only Mode 09 PID 02 responses and refuses to choose between different ECU VIN candidates.
- No VIN is inferred from make/model, license plate, GPS, speed or adapter name.
- If VIN is unavailable, the user must manually confirm the vehicle on every new connection.
- An odometer reading lower than the highest previously recorded value remains rejected by the existing odometer safeguard.
- A failed or unsupported PID never overwrites existing vehicle data.

## Validation

Automated tests:
- `tests/vehicle-identity.test.cjs`
- `tests/test_obd_odometer.py`
- Existing OBD live-data and PID A6 regression suites.

Hardware validation still required:
- At least one real Bluetooth Classic ELM327 adapter.
- A vehicle with Mode 09 PID 02 VIN support and one without it.
- A vehicle with Mode 01 PID A6 odometer support and one without it.
- Reuse the same adapter across two different vehicles and verify that the app re-reads VIN and never carries the previous vehicle selection into the new connection.
- Workshop test with multiple customer vehicles and duplicate/unknown VIN scenarios.

## Next hardware and protocol expansion

To maximize actual vehicle coverage globally, the next engineering increments should add:
1. BLE GATT adapter transport with vendor/profile allow-list and per-device protocol tests.
2. A transport abstraction so Classic SPP, BLE and future Wi-Fi VCI share the same OBD command queue and identity layer.
3. ISO-TP and UDS support with ECU address tracking, response provenance and per-vehicle protocol profiles.
4. Licensed OEM/VCI integrations for manufacturer-specific modules and enhanced data; no claim of full-vehicle scanning from generic ELM327.
5. Optional FCM for native Android notifications and a controlled foreground connected-device service for active diagnostic sessions, with explicit user consent.
