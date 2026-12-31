/*
 * Send a single-use SJ Maintenance workshop invitation through Resend.
 * The invitation token exists only in this function's memory and in the emailed URL fragment.
 * It is never returned to the browser or written to logs.
 */
const MAX_BODY_BYTES = 8 * 1024;
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = new Set(["admin", "technician", "fleet_manager", "viewer"]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Max-Age": "86400"
};

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Pragma": "no-cache",
      "Referrer-Policy": "no-referrer"
    }
  });
}

function normalizeEnvironment(env) {
  const supabaseUrl = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = String(env.SUPABASE_ANON_KEY || "");
  const resendKey = String(env.RESEND_API_KEY || "");
  const sender = String(env.SJ_EMAIL_FROM || "").trim();
  const appUrl = String(env.SJ_APP_URL || "").trim();

  let supabase;
  let application;
  try {
    supabase = new URL(supabaseUrl);
    application = new URL(appUrl);
  } catch {
    return null;
  }
  if (supabase.protocol !== "https:" || application.protocol !== "https:" ||
      !anonKey || !resendKey || !sender || sender.length > 254 || /[\r\n]/.test(sender) ||
      supabase.username || supabase.password || supabase.search || supabase.hash ||
      application.username || application.password || application.search || application.hash) return null;
  return { supabaseUrl: supabase.origin, anonKey, resendKey, sender, appUrl: application.toString() };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function invitationMessage({ locale, inviteUrl, expiresAt }) {
  const fa = locale === "fa";
  const safeUrl = escapeHtml(inviteUrl);
  const expiry = new Date(expiresAt).toISOString();
  if (fa) {
    return {
      subject: "دعوت به تعمیرگاه در SJ Maintenance",
      text: "شما به یک تعمیرگاه در SJ Maintenance دعوت شده‌اید. برای پذیرش دعوت، این پیوند را باز کنید:\n" +
        inviteUrl + "\nاین دعوت یک‌بارمصرف است و در " + expiry + " منقضی می‌شود. اگر انتظار این دعوت را نداشتید، این پیام را نادیده بگیرید.",
      html: '<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.8;color:#20242a"><h2>دعوت به تعمیرگاه در SJ Maintenance</h2><p>برای پذیرش دعوت و پیوستن به تعمیرگاه، روی پیوند زیر بزنید:</p><p><a href="' +
        safeUrl + '">پذیرش دعوت‌نامه</a></p><p>این پیوند یک‌بارمصرف است و در ' + escapeHtml(expiry) +
        ' منقضی می‌شود.</p><p>اگر انتظار این دعوت را نداشتید، این پیام را نادیده بگیرید.</p></div>'
    };
  }
  return {
    subject: "You're invited to a workshop on SJ Maintenance",
    text: "You have been invited to join a workshop on SJ Maintenance. Accept the invitation here:\n" +
      inviteUrl + "\nThis single-use invitation expires at " + expiry +
      ". If you were not expecting this invitation, you can ignore this email.",
    html: '<div style="font-family:Arial,sans-serif;line-height:1.7;color:#20242a"><h2>Workshop invitation</h2><p>You have been invited to join a workshop on SJ Maintenance.</p><p><a href="' +
      safeUrl + '">Accept invitation</a></p><p>This single-use link expires at ' + escapeHtml(expiry) +
      '. If you were not expecting this invitation, you can ignore this email.</p></div>'
  };
}

async function readJsonBody(request) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^(0|[1-9]\d*)$/.test(declared) ||
      !Number.isSafeInteger(Number(declared)) || Number(declared) > MAX_BODY_BYTES)) {
    return { error: "invalid_body_size" };
  }
  if (!request.body) return { error: "invalid_json" };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) return { error: "invalid_body" };
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        try { await reader.cancel(); } catch { /* best-effort cancellation */ }
        return { error: "invalid_body_size" };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "invalid_body" };
  } finally {
    try { reader.releaseLock(); } catch { /* stream may already be released */ }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let raw;
  try { raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return { error: "invalid_json" }; }
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "invalid_body" };
    return { value };
  } catch {
    return { error: "invalid_json" };
  }
}

async function supabaseRequest(fetcher, config, path, token, body) {
  const response = await fetcher(config.supabaseUrl + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: config.anonKey,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000)
  });
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
  return { response, payload };
}

async function revokeInvitation(fetcher, config, token, invitationId) {
  if (!invitationId) return false;
  try {
    const result = await supabaseRequest(fetcher, config, "/rest/v1/rpc/sj_revoke_org_invitation",
      token, { invitation_id: invitationId });
    return result.response.ok;
  } catch {
    return false;
  }
}

export async function handle(request, env = {}, dependencies = {}) {
  const fetcher = dependencies.fetcher || fetch;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

  const config = normalizeEnvironment(env);
  if (!config) return json(503, { error: "email_service_not_configured" });

  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
  if (!match) return json(401, { error: "authentication_required" });
  const accessToken = match[1];

  const parsed = await readJsonBody(request);
  if (parsed.error) return json(400, { error: parsed.error });
  const body = parsed.value;
  const allowedKeys = new Set(["organization_id", "email", "role", "locale"]);
  if (Object.keys(body).some(key => !allowedKeys.has(key))) return json(400, { error: "unsupported_request_field" });

  const organizationId = String(body.organization_id || "");
  const email = String(body.email || "").trim().toLowerCase();
  const role = String(body.role || "").trim().toLowerCase();
  const locale = body.locale === "fa" ? "fa" : "en";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId) ||
      email.length > 254 || !EMAIL_PATTERN.test(email) || !ROLES.has(role)) {
    return json(400, { error: "invalid_invitation_request" });
  }

  let auth;
  try {
    auth = await supabaseRequest(fetcher, config, "/auth/v1/user", accessToken);
  } catch {
    return json(503, { error: "authentication_service_unavailable" });
  }
  if (!auth.response.ok || !auth.payload || !auth.payload.id || !auth.payload.email) {
    return json(401, { error: "invalid_session" });
  }
  if (!auth.payload.email_confirmed_at) return json(403, { error: "email_confirmation_required" });

  let created;
  try {
    created = await supabaseRequest(fetcher, config, "/rest/v1/rpc/sj_create_org_invitation",
      accessToken, {
        target_organization_id: organizationId,
        invited_email: email,
        requested_role: role
      });
  } catch {
    return json(503, { error: "invitation_service_unavailable" });
  }
  if (!created.response.ok || !created.payload || typeof created.payload !== "object") {
    const status = created.response.status === 401 ? 401 :
      created.response.status === 403 ? 403 :
      created.response.status === 429 ? 429 : 400;
    return json(status, { error: "invitation_creation_failed" });
  }

  const invitation = created.payload;
  const invitationId = String(invitation.invitation_id || "");
  const token = String(invitation.token || "");
  const invitedEmail = String(invitation.email || "").trim().toLowerCase();
  const expiresAt = String(invitation.expires_at || "");
  if (!invitationId || !TOKEN_PATTERN.test(token) || invitedEmail !== email ||
      !Number.isFinite(Date.parse(expiresAt))) {
    await revokeInvitation(fetcher, config, accessToken, invitationId);
    return json(502, { error: "invalid_invitation_response" });
  }

  const inviteUrl = new URL(config.appUrl);
  inviteUrl.hash = "invite=" + token;
  const message = invitationMessage({ locale, inviteUrl: inviteUrl.toString(), expiresAt });

  let delivery;
  try {
    delivery = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.resendKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: config.sender,
        to: [email],
        subject: message.subject,
        html: message.html,
        text: message.text
      }),
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    const revoked = await revokeInvitation(fetcher, config, accessToken, invitationId);
    return json(502, { error: "email_delivery_failed", invitation_revoked: revoked });
  }

  if (!delivery.ok) {
    const revoked = await revokeInvitation(fetcher, config, accessToken, invitationId);
    return json(502, { error: "email_delivery_failed", invitation_revoked: revoked });
  }

  let providerMessageId = null;
  try {
    const result = await delivery.json();
    if (result && typeof result.id === "string") providerMessageId = result.id;
  } catch { /* Resend may return an empty success body; HTTP success is authoritative. */ }

  return json(200, {
    sent: true,
    invitation_id: invitationId,
    email,
    expires_at: expiresAt,
    provider_message_id: providerMessageId
  });
}
