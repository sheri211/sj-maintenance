const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadFlow() {
  const window = {};
  const source = fs.readFileSync(path.join(__dirname, "../app/sj-notification-flow.js"), "utf8");
  vm.runInNewContext(source, { window, TypeError, Object, Promise });
  return window.SJNotificationFlow;
}

test("enabling push prepares the device before saving the preference", async () => {
  const calls = [];
  const result = await loadFlow().save({
    pushEnabled: true,
    previousPushEnabled: false,
    preparePush: async () => { calls.push("prepare"); return { rollback: async () => calls.push("rollback") }; },
    persistPreferences: async () => { calls.push("persist"); return { push_enabled: true }; },
  });
  assert.deepEqual(calls, ["prepare", "persist"]);
  assert.equal(result.saved, true);
  assert.equal(result.cleanupPending, false);
});

test("a failed first-time preference save rolls back the newly prepared push subscription", async () => {
  const calls = [];
  await assert.rejects(() => loadFlow().save({
    pushEnabled: true,
    previousPushEnabled: false,
    preparePush: async () => ({ rollback: async () => calls.push("rollback") }),
    persistPreferences: async () => { calls.push("persist"); throw new Error("database_write_failed"); },
  }), /database_write_failed/);
  assert.deepEqual(calls, ["persist", "rollback"]);
});

test("a failed preference refresh does not revoke an already-enabled push subscription", async () => {
  const calls = [];
  await assert.rejects(() => loadFlow().save({
    pushEnabled: true,
    previousPushEnabled: true,
    preparePush: async () => ({ rollback: async () => calls.push("rollback") }),
    persistPreferences: async () => { throw new Error("temporary_failure"); },
  }), /temporary_failure/);
  assert.deepEqual(calls, []);
});

test("disabling push persists the disabled preference before cleaning up the device", async () => {
  const calls = [];
  const result = await loadFlow().save({
    pushEnabled: false,
    previousPushEnabled: true,
    persistPreferences: async () => { calls.push("persist-disabled"); return { push_enabled: false }; },
    cleanupPush: async () => calls.push("cleanup-device"),
  });
  assert.deepEqual(calls, ["persist-disabled", "cleanup-device"]);
  assert.equal(result.saved, true);
  assert.equal(result.cleanupPending, false);
});

test("saving other preferences while push is already off does not require device cleanup", async () => {
  const calls = [];
  const result = await loadFlow().save({
    pushEnabled: false,
    previousPushEnabled: false,
    persistPreferences: async () => { calls.push("persist"); return { push_enabled: false }; },
    cleanupPush: async () => calls.push("cleanup-device"),
  });
  assert.deepEqual(calls, ["persist"]);
  assert.equal(result.saved, true);
  assert.equal(result.cleanupPending, false);
});

test("device cleanup failure is reported separately after the disabled preference is saved", async () => {
  const result = await loadFlow().save({
    pushEnabled: false,
    previousPushEnabled: true,
    persistPreferences: async () => ({ push_enabled: false }),
    cleanupPush: async () => { throw new Error("device_unavailable"); },
  });
  assert.equal(result.saved, true);
  assert.equal(result.cleanupPending, true);
  assert.match(result.cleanupError.message, /device_unavailable/);
});

test("invalid flow contracts fail before performing side effects", async () => {
  await assert.rejects(() => loadFlow().save({ pushEnabled: true, previousPushEnabled: false }), /persist_callback_required/);
  await assert.rejects(() => loadFlow().save({
    pushEnabled: true, previousPushEnabled: false,
    persistPreferences: async () => null
  }), /prepare_callback_required/);
});
