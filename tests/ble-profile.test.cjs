const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../app/sj-ble-profile.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const inspect = context.window.SJBLEProfile.inspectGattProfile;

const service = (characteristics, uuid = "6e400001-b5a3-f393-e0a9-e50e24dcca9e") => ({ uuid, characteristics });
const tx = { uuid: "6e400002-b5a3-f393-e0a9-e50e24dcca9e", write: true };
const rx = { uuid: "6e400003-b5a3-f393-e0a9-e50e24dcca9e", notify: true };

test("exact Nordic UART TX/RX topology is only a transport candidate", () => {
  const result = inspect([service([tx, rx])]);
  assert.equal(result.profileId, "nordic_uart_service");
  assert.equal(result.transportCandidate, true);
  assert.equal(result.protocolReady, false);
  assert.equal(result.canStartObdSession, false);
  assert.equal(result.requiresHardwareVerification, true);
});

test("rejects Nordic UART service when TX or RX capabilities are missing", () => {
  const result = inspect([service([{ ...tx, write: false }, rx])]);
  assert.equal(result.classification, "incomplete_profile");
  assert.equal(result.transportCandidate, false);
  assert.equal(result.protocolReady, false);
});

test("rejects duplicate Nordic UART services as ambiguous", () => {
  const result = inspect([service([tx, rx]), service([tx, rx])]);
  assert.equal(result.classification, "ambiguous_profile");
  assert.equal(result.transportCandidate, false);
});

test("FFE0 vendor-specific service is never promoted to a UART candidate", () => {
  const result = inspect([service([{ uuid: "0000ffe1-0000-1000-8000-00805f9b34fb", write: true, notify: true }], "0000ffe0-0000-1000-8000-00805f9b34fb")]);
  assert.equal(result.classification, "vendor_profile_unverified");
  assert.equal(result.transportCandidate, false);
  assert.equal(result.canStartObdSession, false);
});

test("unknown and malformed reports fail closed", () => {
  for (const value of [null, {}, "not-an-array", new Array(65).fill(service([tx, rx]))]) {
    const result = inspect(value);
    assert.equal(result.transportCandidate, false);
    assert.equal(result.protocolReady, false);
    assert.equal(result.canStartObdSession, false);
  }
});

test("read-only flags and unrelated writable services do not qualify", () => {
  const result = inspect([service([{ uuid: "0000abcd-0000-1000-8000-00805f9b34fb", write: true, notify: true }], "0000abcd-0000-1000-8000-00805f9b34fb")]);
  assert.equal(result.classification, "unknown_profile");
  assert.equal(result.transportCandidate, false);
});
