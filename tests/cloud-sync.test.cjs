const test = require("node:test");
const assert = require("node:assert/strict");
const { fingerprint, synchronize } = require("../app/sj-cloud-sync.js");

const empty = () => ({
  vehicles: [], services: [], reminders: [], inspections: [],
  fuel: [], customers: [], orders: [], parts: []
});
const vehicleData = (make = "MVM", model = "315") => ({
  ...empty(),
  vehicles: [{ id: "v1", make, model, year: "1392" }]
});
const makeHarness = ({ local, remote, baseline = null, updateResult = undefined }) => {
  const calls = { insert: 0, update: 0, apply: 0, saved: null };
  return {
    calls,
    run: () => synchronize({
      userId: "user-1",
      localData: local,
      loadBaseline: async () => baseline,
      saveBaseline: async (_userId, value) => { calls.saved = value; baseline = value; },
      readRemote: async () => remote,
      insertRemote: async (_userId, payload) => {
        calls.insert++;
        remote = { payload, updated_at: "2026-01-01T00:00:00.000Z" };
        return remote;
      },
      updateRemote: async (_userId, expected, payload) => {
        calls.update++;
        if (updateResult !== undefined) return updateResult;
        if (!remote || remote.updated_at !== expected) return null;
        remote = { payload, updated_at: "2026-01-01T00:00:01.000Z" };
        return remote;
      },
      applyRemote: async payload => { calls.apply++; calls.applied = payload; }
    })
  };
};

test("fingerprint ignores object property ordering", () => {
  assert.equal(fingerprint({ b: 2, a: 1 }), fingerprint({ a: 1, b: 2 }));
});

test("sync uploads the immutable local snapshot captured before asynchronous reads", async () => {
  const original = vehicleData("MVM", "315");
  let uploaded = null;
  let releaseRead;
  const readGate = new Promise(resolve => { releaseRead = resolve; });
  const running = synchronize({
    userId: "user-1",
    localData: original,
    loadBaseline: async () => null,
    saveBaseline: async () => {},
    readRemote: async () => {
      original.vehicles[0].model = "MUTATED-WHILE-WAITING";
      await readGate;
      return null;
    },
    insertRemote: async (_userId, payload) => {
      uploaded = payload;
      return { payload, updated_at: "2026-01-01T00:00:00.000Z" };
    },
    updateRemote: async () => { throw new Error("unexpected update"); },
    applyRemote: async () => { throw new Error("unexpected restore"); }
  });
  releaseRead();
  const result = await running;
  assert.equal(result.state, "uploaded");
  assert.equal(uploaded.vehicles[0].model, "315");
  assert.equal(original.vehicles[0].model, "MUTATED-WHILE-WAITING");
});

test("first device creates the initial cloud backup", async () => {
  const h = makeHarness({ local: vehicleData(), remote: null });
  const result = await h.run();
  assert.equal(result.state, "uploaded");
  assert.equal(h.calls.insert, 1);
  assert.ok(h.calls.saved.localFingerprint);
});

test("new device with no local records restores existing cloud data", async () => {
  const remote = { payload: vehicleData(), updated_at: "2026-01-01T00:00:00.000Z" };
  const h = makeHarness({ local: empty(), remote });
  const result = await h.run();
  assert.equal(result.state, "downloaded");
  assert.equal(h.calls.apply, 1);
  assert.equal(h.calls.applied.vehicles[0].model, "315");
});

test("same account and same data does not write", async () => {
  const local = vehicleData();
  const remote = { payload: local, updated_at: "2026-01-01T00:00:00.000Z" };
  const baseline = { updatedAt: remote.updated_at, localFingerprint: fingerprint(local) };
  const h = makeHarness({ local, remote, baseline });
  const result = await h.run();
  assert.equal(result.state, "unchanged");
  assert.equal(h.calls.insert, 0);
  assert.equal(h.calls.update, 0);
  assert.equal(h.calls.apply, 0);
});

test("local-only edit uses compare-and-swap upload", async () => {
  const local = vehicleData("MVM", "X22");
  const remote = { payload: vehicleData(), updated_at: "2026-01-01T00:00:00.000Z" };
  const baseline = { updatedAt: remote.updated_at, localFingerprint: fingerprint(vehicleData()) };
  const h = makeHarness({ local, remote, baseline });
  const result = await h.run();
  assert.equal(result.state, "uploaded");
  assert.equal(h.calls.update, 1);
  assert.equal(h.calls.insert, 0);
});

test("remote-only edit is pulled to local device", async () => {
  const baselineData = vehicleData();
  const remote = { payload: vehicleData("MVM", "X33"), updated_at: "2026-01-01T00:00:02.000Z" };
  const baseline = { updatedAt: "2026-01-01T00:00:00.000Z", localFingerprint: fingerprint(baselineData) };
  const h = makeHarness({ local: baselineData, remote, baseline });
  const result = await h.run();
  assert.equal(result.state, "downloaded");
  assert.equal(h.calls.apply, 1);
  assert.equal(h.calls.applied.vehicles[0].model, "X33");
});

test("simultaneous local and remote edits stop with conflict instead of overwriting", async () => {
  const baselineData = vehicleData();
  const local = vehicleData("MVM", "X22");
  const remote = { payload: vehicleData("MVM", "X33"), updated_at: "2026-01-01T00:00:02.000Z" };
  const baseline = { updatedAt: "2026-01-01T00:00:00.000Z", localFingerprint: fingerprint(baselineData) };
  const h = makeHarness({ local, remote, baseline });
  const result = await h.run();
  assert.equal(result.state, "conflict");
  assert.equal(result.reason, "both-changed");
  assert.equal(h.calls.update, 0);
  assert.equal(h.calls.apply, 0);
});

test("race during compare-and-swap stops without claiming sync", async () => {
  const base = vehicleData();
  const local = vehicleData("MVM", "X22");
  const remote = { payload: base, updated_at: "2026-01-01T00:00:00.000Z" };
  const baseline = { updatedAt: remote.updated_at, localFingerprint: fingerprint(base) };
  const h = makeHarness({ local, remote, baseline, updateResult: null });
  const result = await h.run();
  assert.equal(result.state, "conflict");
  assert.equal(result.reason, "compare-and-swap-race");
});

test("unbased non-empty device refuses to overwrite an existing cloud backup", async () => {
  const remote = { payload: vehicleData("MVM", "X33"), updated_at: "2026-01-01T00:00:00.000Z" };
  const h = makeHarness({ local: vehicleData("MVM", "315"), remote });
  const result = await h.run();
  assert.equal(result.state, "conflict");
  assert.equal(result.reason, "no-common-baseline");
  assert.equal(h.calls.apply, 0);
});

test("invalid remote timestamp is rejected", async () => {
  const h = makeHarness({
    local: empty(),
    remote: { payload: vehicleData(), updated_at: "not-a-date" }
  });
  await assert.rejects(h.run(), /invalid payload or timestamp/);
});


test("two devices upload, restore, observe remote edits and stop on simultaneous offline edits", async () => {
  let remote = null;
  let revision = 0;
  const makeDevice = (userId, initialLocal) => {
    let local = initialLocal;
    let baseline = null;
    const sync = () => synchronize({
      userId,
      localData: local,
      loadBaseline: async () => baseline,
      saveBaseline: async (_id, next) => { baseline = { userId, ...next }; },
      readRemote: async () => remote,
      insertRemote: async (_id, payload) => {
        if (remote) return null;
        remote = { payload, updated_at: new Date(Date.UTC(2026, 0, 1, 0, 0, revision++)).toISOString() };
        return remote;
      },
      updateRemote: async (_id, expected, payload) => {
        if (!remote || remote.updated_at !== expected) return null;
        remote = { payload, updated_at: new Date(Date.UTC(2026, 0, 1, 0, 0, revision++)).toISOString() };
        return remote;
      },
      applyRemote: async payload => { local = payload; }
    });
    return { sync, getLocal: () => local, setLocal: value => { local = value; } };
  };

  const laptop = makeDevice("user-1", vehicleData());
  assert.equal((await laptop.sync()).state, "uploaded");

  const phone = makeDevice("user-1", empty());
  assert.equal((await phone.sync()).state, "downloaded");
  assert.equal(phone.getLocal().vehicles[0].model, "315");

  laptop.setLocal(vehicleData("MVM", "X22"));
  assert.equal((await laptop.sync()).state, "uploaded");
  assert.equal(remote.payload.vehicles[0].model, "X22");

  assert.equal((await phone.sync()).state, "downloaded");
  assert.equal(phone.getLocal().vehicles[0].model, "X22");

  laptop.setLocal(vehicleData("MVM", "X33"));
  phone.setLocal(vehicleData("MVM", "X44"));
  assert.equal((await laptop.sync()).state, "uploaded");
  const conflict = await phone.sync();
  assert.equal(conflict.state, "conflict");
  assert.equal(conflict.reason, "both-changed");
  assert.equal(phone.getLocal().vehicles[0].model, "X44");
  assert.equal(remote.payload.vehicles[0].model, "X33");
});

test("saved synchronization baseline cannot be reused under another account", async () => {
  const local = vehicleData();
  const baseline = {
    userId: "another-user",
    updatedAt: "2026-01-01T00:00:00.000Z",
    localFingerprint: fingerprint(local)
  };
  const remote = { payload: local, updated_at: baseline.updatedAt };
  const h = makeHarness({ local, remote, baseline });
  await assert.rejects(h.run(), /belongs to another account/);
});

test("initial upload does not report success when saving its baseline fails", async () => {
  const local = vehicleData();
  let remote = null;
  let inserted = 0;
  await assert.rejects(synchronize({
    userId: "user-1",
    localData: local,
    loadBaseline: async () => null,
    saveBaseline: async () => { throw new Error("baseline storage unavailable"); },
    readRemote: async () => remote,
    insertRemote: async (_userId, payload) => {
      inserted++;
      remote = { payload, updated_at: "2026-01-01T00:00:00.000Z" };
      return remote;
    },
    updateRemote: async () => { throw new Error("unexpected update"); },
    applyRemote: async () => { throw new Error("unexpected restore"); }
  }), /baseline storage unavailable/);
  assert.equal(inserted, 1, "remote insert may already have succeeded");
  assert.ok(remote, "the remote backup remains available for a later explicit reconciliation");
});

test("local update does not report success when saving its baseline fails", async () => {
  const base = vehicleData();
  const local = vehicleData("MVM", "X22");
  const remote = { payload: base, updated_at: "2026-01-01T00:00:00.000Z" };
  let updated = null;
  await assert.rejects(synchronize({
    userId: "user-1",
    localData: local,
    loadBaseline: async () => ({
      userId: "user-1",
      updatedAt: remote.updated_at,
      localFingerprint: fingerprint(base)
    }),
    saveBaseline: async () => { throw new Error("baseline quota exceeded"); },
    readRemote: async () => remote,
    insertRemote: async () => { throw new Error("unexpected insert"); },
    updateRemote: async (_userId, expected, payload) => {
      assert.equal(expected, remote.updated_at);
      updated = { payload, updated_at: "2026-01-01T00:00:01.000Z" };
      return updated;
    },
    applyRemote: async () => { throw new Error("unexpected restore"); }
  }), /baseline quota exceeded/);
  assert.equal(updated.payload.vehicles[0].model, "X22");
  assert.equal(updated.updated_at, "2026-01-01T00:00:01.000Z");
});
