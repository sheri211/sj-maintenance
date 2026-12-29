(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SJCloudSyncCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function stableStringify(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
    const keys = Object.keys(value).sort();
    return "{" + keys.map(key => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  }

  // This fingerprint detects local edits; it is not a cryptographic integrity check.
  function fingerprint(value) {
    const input = stableStringify(value);
    let a = 0x811c9dc5;
    let b = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      a = Math.imul(a ^ code, 0x01000193);
      b = Math.imul(b ^ (code + i), 0x85ebca6b);
    }
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }

  function isEmptyData(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const collections = Object.keys(value).filter(key => Array.isArray(value[key]));
    return collections.length > 0 && collections.every(key => value[key].length === 0);
  }

  function validRemote(row) {
    return Boolean(
      row &&
      row.payload &&
      typeof row.payload === "object" &&
      !Array.isArray(row.payload) &&
      typeof row.updated_at === "string" &&
      Number.isFinite(Date.parse(row.updated_at))
    );
  }

  async function synchronize(options) {
    const {
      userId,
      localData,
      loadBaseline,
      saveBaseline,
      readRemote,
      insertRemote,
      updateRemote,
      applyRemote,
      onStatus = () => {}
    } = options || {};

    if (!userId || !localData || typeof localData !== "object") {
      throw new TypeError("userId and localData are required");
    }
    for (const [name, fn] of Object.entries({
      loadBaseline, saveBaseline, readRemote, insertRemote, updateRemote, applyRemote
    })) {
      if (typeof fn !== "function") throw new TypeError(name + " must be a function");
    }

    // Capture one immutable JSON snapshot before the first await. Callers may mutate
    // their live application state while network requests are pending; hashing one
    // value and uploading another would create a false synchronization baseline.
    let localSnapshot;
    try {
      localSnapshot = JSON.parse(JSON.stringify(localData));
    } catch (error) {
      throw new TypeError("localData must be JSON-serializable: " + error.message);
    }
    if (!localSnapshot || typeof localSnapshot !== "object" || Array.isArray(localSnapshot)) {
      throw new TypeError("localData must serialize to a JSON object");
    }
    const localHash = fingerprint(localSnapshot);
    const baseline = await loadBaseline(userId) || null;
    const remote = await readRemote(userId);

    if (remote !== null && !validRemote(remote)) {
      throw new Error("Remote backup has an invalid payload or timestamp");
    }

    if (!baseline) {
      if (!remote) {
        const inserted = await insertRemote(userId, localSnapshot);
        if (!validRemote(inserted)) {
          onStatus("conflict", "A different device created the first cloud backup at the same time.");
          return { state: "conflict", reason: "initial-insert-race" };
        }
        await saveBaseline(userId, {
          updatedAt: inserted.updated_at,
          localFingerprint: localHash
        });
        onStatus("uploaded", "Initial device backup uploaded.");
        return { state: "uploaded", updatedAt: inserted.updated_at };
      }

      if (isEmptyData(localData)) {
        await applyRemote(remote.payload);
        const restoredHash = fingerprint(remote.payload);
        await saveBaseline(userId, { updatedAt: remote.updated_at, localFingerprint: restoredHash });
        onStatus("downloaded", "Cloud data restored to this new device.");
        return { state: "downloaded", updatedAt: remote.updated_at };
      }

      if (localHash === fingerprint(remote.payload)) {
        await saveBaseline(userId, { updatedAt: remote.updated_at, localFingerprint: localHash });
        onStatus("unchanged", "Local and cloud records already match.");
        return { state: "unchanged", updatedAt: remote.updated_at };
      }

      onStatus("conflict", "This device and the cloud both contain data. Choose which copy to keep.");
      return { state: "conflict", reason: "no-common-baseline" };
    }

    if (baseline.userId && baseline.userId !== userId) {
      throw new Error("Cloud sync baseline belongs to another account");
    }
    if (!baseline.updatedAt || !Number.isFinite(Date.parse(baseline.updatedAt)) ||
        typeof baseline.localFingerprint !== "string") {
      throw new Error("Saved sync baseline is invalid; refusing an automatic overwrite");
    }
    if (!remote) {
      onStatus("conflict", "The cloud backup was deleted or is unavailable; local data was not uploaded automatically.");
      return { state: "conflict", reason: "remote-missing" };
    }

    const localChanged = localHash !== baseline.localFingerprint;
    const remoteChanged = remote.updated_at !== baseline.updatedAt;

    if (localChanged && remoteChanged) {
      onStatus("conflict", "Both this device and another device changed data. No copy was overwritten.");
      return { state: "conflict", reason: "both-changed" };
    }

    if (remoteChanged) {
      await applyRemote(remote.payload);
      const restoredHash = fingerprint(remote.payload);
      await saveBaseline(userId, { updatedAt: remote.updated_at, localFingerprint: restoredHash });
      onStatus("downloaded", "Changes from another device were synchronized.");
      return { state: "downloaded", updatedAt: remote.updated_at };
    }

    if (localChanged) {
      const updated = await updateRemote(userId, baseline.updatedAt, localSnapshot);
      if (!validRemote(updated)) {
        onStatus("conflict", "The cloud changed during upload. No data was overwritten; synchronization will retry.");
        return { state: "conflict", reason: "compare-and-swap-race" };
      }
      await saveBaseline(userId, {
        updatedAt: updated.updated_at,
        localFingerprint: fingerprint(localData)
      });
      onStatus("uploaded", "Local changes synchronized to the cloud.");
      return { state: "uploaded", updatedAt: updated.updated_at };
    }

    await saveBaseline(userId, { updatedAt: remote.updated_at, localFingerprint: localHash });
    onStatus("unchanged", "All devices are synchronized.");
    return { state: "unchanged", updatedAt: remote.updated_at };
  }

  return { stableStringify, fingerprint, isEmptyData, synchronize };
});
