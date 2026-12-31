(function (root) {
  "use strict";

  const NUS = Object.freeze({
    service: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
    rx: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
    tx: "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
  });
  const MAX_SERVICES = 64;
  const MAX_CHARACTERISTICS_PER_SERVICE = 128;

  function uuid(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
  }

  function inspectGattProfile(services) {
    if (!Array.isArray(services) || services.length > MAX_SERVICES) {
      return {
        schemaVersion: 1,
        profileId: "unknown",
        classification: "invalid_gatt_report",
        transportCandidate: false,
        protocolReady: false,
        canStartObdSession: false,
        requiresHardwareVerification: true,
        reason: "GATT service report is missing or exceeds the supported bounds."
      };
    }

    const nusMatches = [];
    let ffe0Seen = false;
    for (const service of services) {
      if (!service || typeof service !== "object") continue;
      const serviceUuid = uuid(service.uuid);
      if (serviceUuid === "0000ffe0-0000-1000-8000-00805f9b34fb") ffe0Seen = true;
      if (serviceUuid !== NUS.service) continue;
      const chars = Array.isArray(service.characteristics)
        ? service.characteristics.slice(0, MAX_CHARACTERISTICS_PER_SERVICE)
        : [];
      const tx = chars.filter(c => c && uuid(c.uuid) === NUS.tx && (c.write === true || c.writeWithoutResponse === true));
      const rx = chars.filter(c => c && uuid(c.uuid) === NUS.rx && (c.notify === true || c.indicate === true));
      nusMatches.push({ txCount: tx.length, rxCount: rx.length });
    }

    if (nusMatches.length === 1 && nusMatches[0].txCount === 1 && nusMatches[0].rxCount === 1) {
      return {
        schemaVersion: 1,
        profileId: "nordic_uart_service",
        classification: "uart_transport_candidate",
        transportCandidate: true,
        protocolReady: false,
        canStartObdSession: false,
        requiresHardwareVerification: true,
        reason: "The standard Nordic UART service and its write/notify characteristic pair are present. This proves only a UART-like GATT layout, not ELM327 firmware or ECU access."
      };
    }

    if (nusMatches.length > 1) {
      return {
        schemaVersion: 1,
        profileId: "ambiguous_nordic_uart",
        classification: "ambiguous_profile",
        transportCandidate: false,
        protocolReady: false,
        canStartObdSession: false,
        requiresHardwareVerification: true,
        reason: "Multiple Nordic UART service instances were reported; no transport was selected."
      };
    }

    if (nusMatches.length === 1) {
      return {
        schemaVersion: 1,
        profileId: "incomplete_nordic_uart",
        classification: "incomplete_profile",
        transportCandidate: false,
        protocolReady: false,
        canStartObdSession: false,
        requiresHardwareVerification: true,
        reason: "Nordic UART service was found, but the exact writable TX and notifying RX characteristic pair was not verified."
      };
    }

    return {
      schemaVersion: 1,
      profileId: ffe0Seen ? "ffe0_vendor_specific" : "unknown",
      classification: ffe0Seen ? "vendor_profile_unverified" : "unknown_profile",
      transportCandidate: false,
      protocolReady: false,
      canStartObdSession: false,
      requiresHardwareVerification: true,
      reason: ffe0Seen
        ? "An FFE0-like service was found. Its characteristic mapping and command protocol are vendor-specific and cannot be inferred safely."
        : "No supported BLE UART profile was confirmed. No characteristic will be read, subscribed to or written."
    };
  }

  root.SJBLEProfile = Object.freeze({ inspectGattProfile });
})(typeof window !== "undefined" ? window : globalThis);
