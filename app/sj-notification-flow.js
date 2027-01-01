/* Coordinates notification preference persistence with device subscription side effects. */
(function (root) {
  "use strict";

  async function save(options) {
    if (!options || typeof options !== "object") throw new TypeError("options_required");
    const {
      pushEnabled,
      previousPushEnabled,
      preparePush,
      persistPreferences,
      cleanupPush
    } = options;

    if (typeof pushEnabled !== "boolean" || typeof previousPushEnabled !== "boolean") {
      throw new TypeError("push_state_required");
    }
    if (typeof persistPreferences !== "function") throw new TypeError("persist_callback_required");
    if (pushEnabled && typeof preparePush !== "function") throw new TypeError("prepare_callback_required");
    if (!pushEnabled && typeof cleanupPush !== "function") throw new TypeError("cleanup_callback_required");

    // Enabling push prepares the endpoint first, but the server will not enqueue
    // notifications until the user's preference row is persisted as enabled.
    const prepared = pushEnabled ? await preparePush() : null;
    let value;
    try {
      value = await persistPreferences();
    } catch (error) {
      // Preserve an already-enabled device if the user was only changing email
      // or refreshing the preference row. Roll back only a newly enabled state.
      if (pushEnabled && !previousPushEnabled && typeof prepared?.rollback === "function") {
        try {
          await prepared.rollback();
        } catch (rollbackError) {
          if (error && typeof error === "object") error.rollbackError = rollbackError;
        }
      }
      throw error;
    }

    // Disabling is committed in the database first. A failed device cleanup
    // must never reactivate server-side delivery because push_enabled is false.
    if (!pushEnabled && previousPushEnabled) {
      try {
        await cleanupPush();
      } catch (cleanupError) {
        return { saved: true, cleanupPending: true, cleanupError, value };
      }
    }

    return { saved: true, cleanupPending: false, value };
  }

  root.SJNotificationFlow = Object.freeze({ save });
})(typeof window !== "undefined" ? window : globalThis);
