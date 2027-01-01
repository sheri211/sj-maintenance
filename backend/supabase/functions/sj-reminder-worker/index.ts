import webpush from "npm:web-push@3.6.7";
import { buildReminderEmail, normalizePushSubscription, pushSubscriptionOwnerAction, safeProviderError } from "./handler.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
function defaultKey(name: string) {
  try {
    const raw = Deno.env.get(name);
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return typeof parsed?.default === "string" ? parsed.default : "";
  } catch { return ""; }
}
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultKey("SUPABASE_SECRET_KEYS");
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? defaultKey("SUPABASE_PUBLISHABLE_KEYS");
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const EMAIL_FROM = Deno.env.get("SJ_EMAIL_FROM") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "";
const APP_ORIGIN = Deno.env.get("SJ_APP_ORIGIN") ?? "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-sj-cron-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function requireServerConfig() {
  if (!SUPABASE_URL.startsWith("https://") || !SERVICE_KEY || !ANON_KEY) {
    throw new Error("server_configuration_missing");
  }
}

async function serviceRequest(path: string, init: RequestInit = {}) {
  requireServerConfig();
  const result = await fetch(SUPABASE_URL + path, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      ...(SERVICE_KEY.startsWith("eyJ") ? { Authorization: "Bearer " + SERVICE_KEY } : {}),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const raw = await result.text();
  let body: any = null;
  try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
  if (!result.ok) {
    const error = new Error("database_request_failed") as Error & { status?: number };
    error.status = result.status;
    throw error;
  }
  return body;
}

async function rpc(name: string, args: Record<string, unknown> = {}) {
  return await serviceRequest("/rest/v1/rpc/" + encodeURIComponent(name), {
    method: "POST",
    body: JSON.stringify(args),
  });
}

async function getVapidKeys() {
  const rows = await serviceRequest("/rest/v1/sj_notification_secrets?select=secret_name,secret_value");
  const values = new Map((Array.isArray(rows) ? rows : []).map((row: any) => [row.secret_name, row.secret_value]));
  let publicKey = values.get("vapid_public_key") as string | undefined;
  let privateKey = values.get("vapid_private_key") as string | undefined;
  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys();
    await serviceRequest("/rest/v1/sj_notification_secrets?on_conflict=secret_name", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify([
        { secret_name: "vapid_public_key", secret_value: generated.publicKey, updated_at: new Date().toISOString() },
        { secret_name: "vapid_private_key", secret_value: generated.privateKey, updated_at: new Date().toISOString() },
      ]),
    });
    const saved = await serviceRequest("/rest/v1/sj_notification_secrets?select=secret_name,secret_value");
    const canonical = new Map((Array.isArray(saved) ? saved : []).map((row: any) => [row.secret_name, row.secret_value]));
    publicKey = canonical.get("vapid_public_key") as string | undefined;
    privateKey = canonical.get("vapid_private_key") as string | undefined;
  }
  if (!publicKey || !privateKey) throw new Error("vapid_key_initialization_failed");
  return { publicKey, privateKey };
}

async function authenticateUser(req: Request) {
  const authorization = req.headers.get("authorization") ?? "";
  if (!/^Bearer\s+\S+$/i.test(authorization)) return null;
  const result = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: ANON_KEY, Authorization: authorization },
  });
  if (!result.ok) return null;
  const user = await result.json();
  return user && typeof user.id === "string" ? user : null;
}

async function handleSubscription(req: Request, body: any, user: any) {
  if (body.action === "subscribe") {
    const subscription = normalizePushSubscription(body.subscription);
    const existing = await serviceRequest(
      "/rest/v1/sj_push_subscriptions?select=user_id&endpoint=eq." + encodeURIComponent(subscription.endpoint)
    );
    const action = pushSubscriptionOwnerAction(existing, user.id);
    if (action === "conflict") return response({ error: "subscription_already_bound" }, 409);
    const payload = {
      user_id: user.id,
      ...subscription,
      revoked_at: null,
      updated_at: new Date().toISOString(),
    };
    if (action === "update") {
      await serviceRequest(
        "/rest/v1/sj_push_subscriptions?user_id=eq." + encodeURIComponent(user.id) +
        "&endpoint=eq." + encodeURIComponent(subscription.endpoint),
        { method: "PATCH", body: JSON.stringify(payload) },
      );
      return response({ ok: true, subscribed: true });
    }
    try {
      await serviceRequest("/rest/v1/sj_push_subscriptions", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      // A concurrent insert may win after the ownership read. Never upsert and reassign
      // an endpoint to a different account; require the caller to retry ownership lookup.
      if (Number((error as any)?.status) === 409) {
        return response({ error: "subscription_conflict_retry" }, 409);
      }
      throw error;
    }
    return response({ ok: true, subscribed: true });
  }
  if (body.action === "unsubscribe") {
    const endpoint = String(body.endpoint ?? "");
    let parsed: URL;
    try { parsed = new URL(endpoint); } catch { return response({ error: "invalid_endpoint" }, 400); }
    const host = parsed.hostname.toLowerCase();
    const allowedHosts = new Set([
      "fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com",
      "web.push.apple.com", "notify.windows.com", "wns.windows.com"
    ]);
    if (parsed.protocol !== "https:" || parsed.port !== "" || parsed.username !== "" ||
        parsed.password !== "" || parsed.hash !== "" || endpoint.length > 2048 || !(allowedHosts.has(host) || host.endsWith(".notify.windows.com"))) {
      return response({ error: "invalid_endpoint" }, 400);
    }
    await serviceRequest(
      "/rest/v1/sj_push_subscriptions?user_id=eq." + encodeURIComponent(user.id) +
      "&endpoint=eq." + encodeURIComponent(endpoint),
      { method: "PATCH", body: JSON.stringify({ revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() }) },
    );
    return response({ ok: true, subscribed: false });
  }
  return response({ error: "unsupported_action" }, 400);
}

async function sendEmail(delivery: any) {
  if (!RESEND_API_KEY || !EMAIL_FROM || /[\r\n]/.test(EMAIL_FROM)) {
    throw new Error("email_provider_not_configured");
  }
  const email = buildReminderEmail(delivery);
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "sj-reminder-" + delivery.id,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [delivery.recipient_email],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(12000),
  });
  const raw = await result.text();
  let body: any = {};
  try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
  if (!result.ok) throw new Error(safeProviderError(result.status));
  return String(body.id ?? "");
}

async function sendPush(delivery: any, vapid: { publicKey: string; privateKey: string }) {
  if (!VAPID_SUBJECT || !/^mailto:|^https:\/\//.test(VAPID_SUBJECT)) {
    throw new Error("push_vapid_subject_not_configured");
  }
  webpush.setVapidDetails(VAPID_SUBJECT, vapid.publicKey, vapid.privateKey);
  const subscriptions = await serviceRequest(
    "/rest/v1/sj_push_subscriptions?select=id,endpoint,p256dh,auth_secret&user_id=eq." +
    encodeURIComponent(delivery.user_id) + "&revoked_at=is.null"
  );
  if (!Array.isArray(subscriptions) || subscriptions.length === 0) throw new Error("no_active_push_subscription");
  let sent = 0;
  let lastError = "push_delivery_failed";
  await Promise.all(subscriptions.map(async (item: any) => {
    try {
      await webpush.sendNotification({
        endpoint: item.endpoint,
        keys: { p256dh: item.p256dh, auth: item.auth_secret },
      }, JSON.stringify({
        title: String(delivery.payload?.title || "SJ Maintenance"),
        body: String(delivery.payload?.vehicle || "Vehicle maintenance reminder") +
          (delivery.payload?.date_due ? " · " + String(delivery.payload?.due_date || "") : "") +
          (delivery.payload?.km_due ? " · " + String(delivery.payload?.due_odometer_km || "") + " km" : ""),
        url: "/#reminders",
        tag: "sj-reminder-" + delivery.id,
        deliveryId: delivery.id,
      }), { TTL: 3600, timeout: 8000 });
      sent++;
      // Provider acceptance is authoritative; a metadata update failure must not
      // cause the whole notification to be retried and delivered twice.
      try {
        await serviceRequest(
          "/rest/v1/sj_push_subscriptions?id=eq." + encodeURIComponent(item.id),
          { method: "PATCH", body: JSON.stringify({ last_success_at: new Date().toISOString() }) },
        );
      } catch { /* delivery already accepted by the push provider */ }
    } catch (error) {
      const status = Number((error as any)?.statusCode ?? 0);
      if (status === 404 || status === 410) {
        try {
          await serviceRequest(
            "/rest/v1/sj_push_subscriptions?id=eq." + encodeURIComponent(item.id),
            { method: "PATCH", body: JSON.stringify({ revoked_at: new Date().toISOString() }) },
          );
        } catch { /* keep the delivery failure retryable */ }
      } else {
        lastError = status === 429 ? "push_rate_limited" : "push_provider_unavailable";
      }
    }
  }));
  if (!sent) throw new Error(lastError);
  return "webpush:" + sent;
}

async function runScheduledWorker(req: Request, cronTokenVerified = false) {
  if (!cronTokenVerified) {
    const token = req.headers.get("x-sj-cron-token") ?? "";
    if (!token) return response({ error: "unauthorized" }, 401);
    const authorized = await rpc("sj_verify_reminder_cron_token", { candidate: token });
    if (authorized !== true) return response({ error: "unauthorized" }, 401);
  }

  const enqueued = await rpc("sj_enqueue_due_reminder_notifications");
  // Sweep opt-outs even while delivery providers are not yet configured.
  const cancelledBeforeDispatch = Number(await rpc("sj_cancel_ineligible_reminder_notifications", {
    p_channels: ["email", "push"],
  })) || 0;
  const channels: string[] = [];
  if (RESEND_API_KEY && EMAIL_FROM && !/[\r\n]/.test(EMAIL_FROM)) channels.push("email");
  let vapid: { publicKey: string; privateKey: string } | null = null;
  if (VAPID_SUBJECT && (/^mailto:|^https:\/\//.test(VAPID_SUBJECT))) {
    vapid = await getVapidKeys();
    channels.push("push");
  }
  if (!channels.length) {
    return response({ ok: true, enqueued: Number(enqueued) || 0, claimed: 0, sent: 0, failed: 0, cancelled: cancelledBeforeDispatch, unresolved: 0, providersConfigured: false });
  }

  const claimed = await rpc("sj_claim_reminder_notifications", { p_limit: 5, p_channels: channels });
  const items = Array.isArray(claimed) ? claimed : [];
  let sent = 0;
  let failed = 0;
  let cancelled = cancelledBeforeDispatch;
  let unresolved = 0;
  for (const item of items) {
    try {
      // Consent can change after a row is claimed. Re-check immediately before
      // contacting the external provider; the claim function also filters stale rows.
      const eligible = await rpc("sj_is_reminder_notification_eligible", { p_delivery_id: item.id });
      if (eligible !== true) {
        await rpc("sj_cancel_reminder_notification", { p_delivery_id: item.id });
        cancelled++;
        continue;
      }
      const providerId = item.channel === "email"
        ? await sendEmail(item)
        : await sendPush(item, vapid!);
      const completed = await rpc("sj_complete_reminder_notification", {
        p_delivery_id: item.id,
        p_provider_message_id: providerId,
      });
      if (completed !== true) throw new Error("delivery_completion_not_confirmed");
      sent++;
    } catch (error) {
      const code = error instanceof Error ? error.message : "delivery_failed";
      const transitioned = await rpc("sj_fail_reminder_notification", {
        p_delivery_id: item.id,
        p_error_code: /^[a-z0-9_]{1,80}$/.test(code) ? code : "delivery_failed",
      });
      if (transitioned === true) failed++;
      else unresolved++;
    }
  }
  return response({ ok: true, enqueued: Number(enqueued) || 0, claimed: items.length, sent, failed, cancelled, unresolved });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    requireServerConfig();
    if (req.method === "GET") {
      const url = new URL(req.url);
      if (url.searchParams.get("action") !== "public-config") return response({ error: "not_found" }, 404);
      const keys = await getVapidKeys();
      return response({ vapidPublicKey: keys.publicKey, pushEnabled: Boolean(VAPID_SUBJECT) });
    }
    if (req.method !== "POST") return response({ error: "method_not_allowed" }, 405);
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 16384) return response({ error: "request_too_large" }, 413);
    const raw = await req.text();
    if (raw.length > 16384) return response({ error: "request_too_large" }, 413);
    let body: any;
    try { body = JSON.parse(raw || "{}"); } catch { return response({ error: "invalid_json" }, 400); }

    if (req.headers.has("x-sj-cron-token")) {
      const token = req.headers.get("x-sj-cron-token") ?? "";
      if (!token) return response({ error: "unauthorized" }, 401);
      const authorized = await rpc("sj_verify_reminder_cron_token", { candidate: token });
      if (authorized !== true) return response({ error: "unauthorized" }, 401);
      const runtime = (globalThis as any).EdgeRuntime;
      if (typeof runtime?.waitUntil !== "function") {
        return response({ error: "background_tasks_unavailable" }, 503);
      }
      const backgroundTask = runScheduledWorker(req, true).then(async (result) => {
        let payload: any = {};
        try { payload = await result.clone().json(); } catch { payload = {}; }
        if (!result.ok) {
          console.error("sj_reminder_worker_background_failed", { status: result.status, error: payload.error ?? "worker_failed" });
        } else {
          console.log("sj_reminder_worker_background_completed", {
            enqueued: Number(payload.enqueued) || 0,
            claimed: Number(payload.claimed) || 0,
            sent: Number(payload.sent) || 0,
            failed: Number(payload.failed) || 0,
            cancelled: Number(payload.cancelled) || 0,
            unresolved: Number(payload.unresolved) || 0,
            providersConfigured: Boolean(payload.providersConfigured),
          });
        }
      }).catch(() => {
        console.error("sj_reminder_worker_background_failed");
      });
      runtime.waitUntil(backgroundTask);
      return response({ ok: true, accepted: true }, 202);
    }

    const user = await authenticateUser(req);
    if (!user) return response({ error: "unauthorized" }, 401);
    return await handleSubscription(req, body, user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "internal_error";
    const status = message === "invalid_subscription" || message === "invalid_endpoint" ||
      message === "invalid_subscription_keys" || message === "invalid_expiration" ? 400 : 500;
    return response({ error: status === 400 ? message : "notification_service_unavailable" }, status);
  }
});
