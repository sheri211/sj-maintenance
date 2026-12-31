import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../backend/supabase/functions/sj-send-org-invitation/handler.mjs";

const ENV = {
  SUPABASE_URL: "https://sj-project.supabase.co",
  SUPABASE_ANON_KEY: "public-anon-key",
  RESEND_API_KEY: "re_test_only",
  SJ_EMAIL_FROM: "SJ Maintenance <invites@mail.example.com>",
  SJ_APP_URL: "https://app.example.com/"
};
const ACCESS_TOKEN = "user-access-token";
const ORG_ID = "11111111-1111-4111-8111-111111111111";
const INVITATION_ID = "22222222-2222-4222-8222-222222222222";
const RAW_TOKEN = "a".repeat(64);

function request(body = {}) {
  return new Request("https://function.example.test/sj-send-org-invitation", {
    method: "POST",
    headers: { Authorization: "Bearer " + ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function okJson(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
}

function mockFetch({ emailStatus = 200, authStatus = 200, rpcStatus = 200 } = {}) {
  const calls = [];
  const fetcher = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/auth/v1/user")) {
      return okJson({ id: "33333333-3333-4333-8333-333333333333", email: "owner@example.com", email_confirmed_at: "2026-01-01T00:00:00Z" }, authStatus);
    }
    if (String(url).endsWith("/rest/v1/rpc/sj_create_org_invitation")) {
      return okJson({
        invitation_id: INVITATION_ID,
        token: RAW_TOKEN,
        email: "mechanic@example.com",
        role: "technician",
        expires_at: "2027-01-07T12:00:00.000Z"
      }, rpcStatus);
    }
    if (String(url).endsWith("/rest/v1/rpc/sj_revoke_org_invitation")) return new Response(null, { status: 204 });
    if (String(url) === "https://api.resend.com/emails") {
      return emailStatus === 200
        ? okJson({ id: "resend-message-123" })
        : okJson({ message: "provider failure; do not expose this detail" }, emailStatus);
    }
    throw new Error("Unexpected outbound request: " + url);
  };
  return { fetcher, calls };
}

test("sends a single-use invitation email without returning the raw token to the browser", async () => {
  const { fetcher, calls } = mockFetch();
  const response = await handle(request({
    organization_id: ORG_ID, email: "Mechanic@Example.com", role: "technician", locale: "en"
  }), ENV, { fetcher });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.sent, true);
  assert.equal(body.email, "mechanic@example.com");
  assert.equal(body.invitation_id, INVITATION_ID);
  assert.equal(body.provider_message_id, "resend-message-123");
  assert.equal(JSON.stringify(body).includes(RAW_TOKEN), false);

  const rpc = calls.find(call => call.url.endsWith("/sj_create_org_invitation"));
  assert.equal(rpc.options.headers.Authorization, "Bearer " + ACCESS_TOKEN);
  assert.deepEqual(JSON.parse(rpc.options.body), {
    target_organization_id: ORG_ID,
    invited_email: "mechanic@example.com",
    requested_role: "technician"
  });

  const email = calls.find(call => call.url === "https://api.resend.com/emails");
  assert.equal(email.options.headers.Authorization, "Bearer re_test_only");
  const payload = JSON.parse(email.options.body);
  assert.deepEqual(payload.to, ["mechanic@example.com"]);
  assert.match(payload.text, /#invite=\w{64}/);
  assert.match(payload.html, /#invite=\w{64}/);
  assert.equal(payload.text.includes("?invite="), false);
  assert.equal(calls.some(call => call.url.endsWith("/sj_revoke_org_invitation")), false);
});

test("revokes the newly created invitation if the email provider rejects delivery", async () => {
  const { fetcher, calls } = mockFetch({ emailStatus: 503 });
  const response = await handle(request({
    organization_id: ORG_ID, email: "mechanic@example.com", role: "technician"
  }), ENV, { fetcher });
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error, "email_delivery_failed");
  assert.equal(body.invitation_revoked, true);
  assert.equal(JSON.stringify(body).includes(RAW_TOKEN), false);
  const revoke = calls.find(call => call.url.endsWith("/sj_revoke_org_invitation"));
  assert.ok(revoke);
  assert.deepEqual(JSON.parse(revoke.options.body), { invitation_id: INVITATION_ID });
});

test("rejects malformed or unexpected client input before contacting Supabase", async () => {
  const { fetcher, calls } = mockFetch();
  const response = await handle(request({
    organization_id: ORG_ID,
    email: "mechanic@example.com",
    role: "technician",
    token: RAW_TOKEN
  }), ENV, { fetcher });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "unsupported_request_field");
  assert.equal(calls.length, 0);
});

test("fails closed when email secrets or HTTPS app URL are missing", async () => {
  const { fetcher, calls } = mockFetch();
  const response = await handle(request({
    organization_id: ORG_ID, email: "mechanic@example.com", role: "technician"
  }), { ...ENV, RESEND_API_KEY: "", SJ_APP_URL: "http://app.example.com" }, { fetcher });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "email_service_not_configured");
  assert.equal(calls.length, 0);
});

test("rejects invalid Supabase sessions and never creates an invitation", async () => {
  const { fetcher, calls } = mockFetch({ authStatus: 401 });
  const response = await handle(request({
    organization_id: ORG_ID, email: "mechanic@example.com", role: "technician"
  }), ENV, { fetcher });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "invalid_session");
  assert.equal(calls.some(call => call.url.endsWith("/sj_create_org_invitation")), false);
});

test("refuses to create invitations from an unconfirmed owner account", async () => {
  const { fetcher, calls } = mockFetch();
  const unconfirmed = async (url, options) => {
    if (String(url).endsWith("/auth/v1/user")) {
      calls.push({ url: String(url), options });
      return okJson({ id: "33333333-3333-4333-8333-333333333333", email: "owner@example.com", email_confirmed_at: null });
    }
    return fetcher(url, options);
  };
  const response = await handle(request({
    organization_id: ORG_ID, email: "mechanic@example.com", role: "technician"
  }), ENV, { fetcher: unconfirmed });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "email_confirmation_required");
  assert.equal(calls.some(call => call.url.endsWith("/sj_create_org_invitation")), false);
});

test("enforces the request byte limit while streaming a body without Content-Length", async () => {
  const { fetcher, calls } = mockFetch();
  const requestWithLargeStream = new Request("https://function.example.test/sj-send-org-invitation", {
    method: "POST",
    headers: { Authorization: "Bearer " + ACCESS_TOKEN, "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(" ".repeat(9000)));
        controller.close();
      }
    }),
    duplex: "half"
  });
  const response = await handle(requestWithLargeStream, ENV, { fetcher });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "invalid_body_size");
  assert.equal(calls.length, 0);
});

test("requires bearer authentication and allows CORS preflight without invoking services", async () => {
  const { fetcher, calls } = mockFetch();
  const noAuth = new Request("https://function.example.test/sj-send-org-invitation", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
  });
  assert.equal((await handle(noAuth, ENV, { fetcher })).status, 401);
  const preflight = await handle(new Request("https://function.example.test", { method: "OPTIONS" }), ENV, { fetcher });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Headers"), "authorization, apikey, content-type");
  assert.equal(calls.length, 0);
});
