const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

export function buildReminderEmail(item) {
  const fa = String(item?.payload?.locale || "en").toLowerCase().startsWith("fa");
  const title = String(item?.payload?.title || (fa ? "یادآور سرویس خودرو" : "Vehicle maintenance reminder"));
  const vehicle = String(item?.payload?.vehicle || "");
  const date = String(item?.payload?.due_date || "");
  const dueKm = item?.payload?.due_odometer_km == null ? "" : String(item.payload.due_odometer_km);
  const currentKm = item?.payload?.current_odometer_km == null ? "" : String(item.payload.current_odometer_km);
  const reasons = [
    item?.payload?.date_due ? (fa ? "موعد زمانی فرا رسیده است." : "The scheduled date has been reached.") : "",
    item?.payload?.km_due ? (fa ? "آستانه کیلومتر طی شده است." : "The odometer threshold has been reached.") : ""
  ].filter(Boolean);
  const subjectTitle = [...title].map((char) => { const code = char.charCodeAt(0); return code < 32 || code === 127 ? " " : char; }).join("").replace(/ +/g, " ").trim().slice(0, 140) || (fa ? "یادآور سرویس خودرو" : "Vehicle maintenance reminder");
  const subject = fa ? `یادآور سرویس: ${subjectTitle}` : `Maintenance reminder: ${subjectTitle}`;
  const lines = [
    fa ? "یادآور نگهداری خودرو" : "Vehicle maintenance reminder",
    title,
    vehicle,
    date ? (fa ? `تاریخ سررسید: ${date}` : `Due date: ${date}`) : "",
    dueKm ? (fa ? `کیلومتر سررسید: ${dueKm} km` : `Due odometer: ${dueKm} km`) : "",
    currentKm ? (fa ? `آخرین کیلومتر همگام‌شده: ${currentKm} km` : `Latest synced odometer: ${currentKm} km`) : "",
    ...reasons,
    fa ? "این پیام بر اساس اطلاعات همگام‌شده حساب شما تولید شده است." : "This message is based on the latest data synced to your account."
  ].filter(Boolean);
  const html = `<!doctype html><html lang="${fa ? "fa" : "en"}"><meta charset="utf-8"><body style="font-family:Arial,sans-serif;line-height:1.7;color:#222"><main style="max-width:560px;margin:24px auto;padding:24px;border:1px solid #ddd;border-radius:12px"><h2>${fa ? "یادآور نگهداری خودرو" : "Vehicle maintenance reminder"}</h2><h3>${escapeHtml(title)}</h3><p>${escapeHtml(vehicle)}</p><ul>${date ? `<li>${fa ? "تاریخ سررسید" : "Due date"}: ${escapeHtml(date)}</li>` : ""}${dueKm ? `<li>${fa ? "کیلومتر سررسید" : "Due odometer"}: ${escapeHtml(dueKm)} km</li>` : ""}${currentKm ? `<li>${fa ? "آخرین کیلومتر همگام‌شده" : "Latest synced odometer"}: ${escapeHtml(currentKm)} km</li>` : ""}</ul><p>${reasons.map(escapeHtml).join("<br>")}</p><small>${escapeHtml(lines.at(-1))}</small></main></body></html>`;
  return { subject, html, text: lines.join("\n") };
}

export function normalizePushSubscription(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_subscription");
  const endpoint = String(value.endpoint || "");
  let parsed;
  try { parsed = new URL(endpoint); } catch { throw new Error("invalid_endpoint"); }
  const host = parsed.hostname.toLowerCase();
  const allowedHosts = new Set([
    "fcm.googleapis.com",
    "updates.push.services.mozilla.com",
    "push.services.mozilla.com",
    "web.push.apple.com",
    "notify.windows.com",
    "wns.windows.com"
  ]);
  if (
    parsed.protocol !== "https:" ||
    parsed.port !== "" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.hash !== "" ||
    endpoint.length > 2048 ||
    !(allowedHosts.has(host) || host.endsWith(".notify.windows.com"))
  ) throw new Error("invalid_endpoint");
  const p256dh = String(value.keys?.p256dh || "");
  const auth = String(value.keys?.auth || "");
  if (!/^[A-Za-z0-9_-]{40,200}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,100}$/.test(auth)) {
    throw new Error("invalid_subscription_keys");
  }
  const expirationTime = value.expirationTime == null ? null : Number(value.expirationTime);
  if (expirationTime !== null && (!Number.isSafeInteger(expirationTime) || expirationTime < 0)) {
    throw new Error("invalid_expiration");
  }
  return { endpoint, p256dh, auth_secret: auth, expiration_time: expirationTime };
}

export function pushSubscriptionOwnerAction(existingRows, userId) {
  if (!Array.isArray(existingRows) || existingRows.length === 0) return "insert";
  return existingRows[0]?.user_id === userId ? "update" : "conflict";
}

export function retryableHttpStatus(status) {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

export function safeProviderError(status) {
  if (status === 401 || status === 403) return "provider_auth";
  if (status === 429) return "provider_rate_limited";
  if (status >= 500) return "provider_unavailable";
  if (status >= 400) return "provider_rejected";
  return "provider_unknown";
}
