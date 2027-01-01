/* End-to-end checks of the real UI in Chromium. Run: node tests/e2e/smoke.mjs  (needs the playwright package). */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import os from "node:os";

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require("playwright");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "sj-web-"));
/* The data packs are exported when scripts/build_open_data_bundle.py has been run. */
const hasData = fs.existsSync("app/src/main/assets/data/obdex.sqlite");
execFileSync("python3", ["scripts/prepare_web_assets.py", root, ...(hasData ? ["--with-data"] : [])]);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  if (url === "/api/health") return res.end('{"database_installed":false}');
  if (url === "/api/search") { res.writeHead(200, { "content-type": "application/json" }); return res.end('{"items":[]}'); }
  const file = path.join(root, path.normalize(url === "/" ? "/index.html" : url));
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(0);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
const page = await context.newPage();
const problems = [];
page.on("pageerror", e => problems.push(e.message));
page.on("response", response => { if (response.status() >= 400) console.log("http-error", response.status(), response.url()); });
page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
page.on("dialog", d => d.accept());
await page.goto(`http://localhost:${server.address().port}/`);
assert.deepEqual(problems, [], "application loads without browser errors: " + problems.join("; "));
assert.equal(await page.locator("#dbState").getAttribute("role"), "status");
assert.equal(await page.locator("#dbState").getAttribute("aria-live"), "polite");
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}"));
const tab = async id => {
  const target = page.locator('.side .tab[data-tab="' + id + '"]');
  const section = target.locator("xpath=ancestor::details[1]");
  if (await section.count() && !(await section.evaluate(node => node.open))) {
    await section.locator("summary").click();
  }
  await target.click();
};
const submit = form => page.click(`${form} button[type=submit]`);
const step = name => console.log("ok -", name);

assert.equal(await page.locator(".side .nav-section[open]").count(), 0, "secondary navigation starts collapsed");
await tab("reminders");
assert.equal(await page.locator("#reminders").evaluate(node => node.classList.contains("active")), true,
  "expanding a secondary group must expose and open its page");
step("collapsible secondary navigation opens nested pages");

await tab("garage");
await page.click("#addVehicleBtn");
await page.fill("#vehicleForm [name=make]", "Peugeot");
await page.fill("#vehicleForm [name=model]", "207i");
await page.fill("#vehicleForm [name=odometer]", "40000");
await submit("#vehicleForm");
const vehicleId = (await stored()).vehicles[0].id;
assert.equal(await page.locator("#activeVehicle").inputValue(), vehicleId, "first registered vehicle becomes the active vehicle");
await page.click("#addVehicleBtn");
await page.fill("#vehicleForm [name=make]", "BMW");
await page.fill("#vehicleForm [name=model]", "320i");
await submit("#vehicleForm");
const secondVehicleId = (await stored()).vehicles[1].id;
await page.selectOption("#activeVehicle", secondVehicleId);
assert.equal(await page.locator("#serviceForm [name=vehicleId]").inputValue(), secondVehicleId, "changing the global vehicle updates maintenance forms");
await page.selectOption("#activeVehicle", vehicleId);
await page.reload();
assert.equal(await page.locator("#activeVehicle").inputValue(), vehicleId, "active vehicle selection survives a reload");
assert.equal((await stored()).selectedVehicleId, vehicleId, "active vehicle ID is persisted with local records");
assert.equal(await page.locator("#aiVehicle").inputValue(), vehicleId, "AI assistant follows the active vehicle");
step("global active vehicle selection, form context and reload persistence");

await tab("service");
await page.click("#addServiceBtn");
await page.selectOption("#serviceForm [name=vehicleId]", secondVehicleId);
assert.equal(await page.locator("#activeVehicle").inputValue(), secondVehicleId, "a form-level vehicle change updates the global context");
await page.selectOption("#serviceForm [name=vehicleId]", vehicleId);
assert.equal(await page.locator("#activeVehicle").inputValue(), vehicleId, "the global context follows the form selection");
const dateBoxes = page.locator("#serviceForm .jdate select");
await dateBoxes.nth(2).selectOption("1405");
await dateBoxes.nth(1).selectOption("1");
await dateBoxes.nth(0).selectOption("1");
await page.fill("#serviceForm [name=odometer]", "41000");
await page.fill("#serviceForm [name=cost]", "200");
await submit("#serviceForm");
assert.equal((await stored()).services[0].date, "2026-03-21", "1 Farvardin 1405 is 21 March 2026");
step("Jalali date is stored as the matching ISO date");

await tab("reminders");
await page.click("#addReminderBtn");
await page.selectOption("#reminderForm [name=vehicleId]", vehicleId);
await page.fill("#reminderForm [name=title]", "تسمه تایم");
await page.fill("#reminderForm [name=dueKm]", "40500");
await submit("#reminderForm");
assert.equal((await stored()).reminders[0].dueDate, "", "optional due date stays empty");
await tab("dashboard");
assert.match(await page.textContent("#insights"), /از موعد گذشته/);
step("overdue reminder appears on the dashboard");

await tab("reminders");
await page.click("#addReminderBtn");
await page.selectOption("#reminderForm [name=vehicleId]", vehicleId);
await page.fill("#reminderForm [name=title]", "فیلتر هوا");
const reminderDateBoxes = page.locator("#reminderForm .jdate select");
await reminderDateBoxes.nth(2).selectOption("1405");
await reminderDateBoxes.nth(1).selectOption("10");
await reminderDateBoxes.nth(0).selectOption("25");
assert.equal(await page.locator("#reminderForm [name=dueDate]").inputValue(), "2027-01-15", "Jalali reminder date picker stores the expected ISO date");
await page.fill("#reminderForm [name=dueKm]", "50000");
await page.fill("#reminderForm [name=intervalDays]", "180");
await page.fill("#reminderForm [name=intervalKm]", "10000");
await submit("#reminderForm");
let recurrenceData = await stored();
const recurringSource = recurrenceData.reminders.find(x => x.title === "فیلتر هوا");
assert.ok(recurringSource, "recurring reminder is saved");
await page.locator(`[data-toggle-reminder="${recurringSource.id}"]`).click();
recurrenceData = await stored();
const nextOccurrence = recurrenceData.reminders.find(x => x.parentReminderId === recurringSource.id);
assert.ok(nextOccurrence, "completing a recurring reminder creates the next occurrence");
const expectedDate = await page.evaluate(() => { const d = new Date(window.SJUI.today() + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 180); return d.toISOString().slice(0, 10); });
assert.equal(nextOccurrence.dueDate, expectedDate);
assert.equal(Number(nextOccurrence.dueKm), 51000, "next kilometre target is based on the latest saved odometer plus the interval");
assert.equal(nextOccurrence.intervalDays, 180);
assert.equal(nextOccurrence.intervalKm, 10000);
await page.locator(`[data-toggle-reminder="${recurringSource.id}"]`).click();
await page.locator(`[data-toggle-reminder="${recurringSource.id}"]`).click();
assert.equal((await stored()).reminders.filter(x => x.parentReminderId === recurringSource.id).length, 1, "reopening and completing the same reminder does not duplicate its next occurrence");
step("recurring date-and-odometer reminders generate exactly one persisted next occurrence");

await tab("fuel");
for (const [km, litres, cost, date] of [["42000", "40", "50", "2026-03-22"], ["42500", "35", "45", "2026-03-23"]]) {
  await page.click("#addFuelBtn");
  await page.selectOption("#fuelForm [name=vehicleId]", vehicleId);
  await page.fill("#fuelForm [name=odometer]", km);
  await page.fill("#fuelForm [name=liters]", litres);
  await page.fill("#fuelForm [name=cost]", cost);
  await page.locator("#fuelForm [name=date]").fill(date, { force: true });
  await submit("#fuelForm");
}
assert.match(await page.textContent("#fuelStats"), /۷/);
step("fuel consumption is calculated (7 L/100km)");

await tab("costs");
const ownershipReport = await page.evaluate(() => window.SJCostsCore.build(JSON.parse(localStorage.getItem("sj-maintenance-v1")), {}));
assert.equal(ownershipReport.serviceTotal, 200);
assert.equal(ownershipReport.fuelTotal, 95);
assert.equal(ownershipReport.total, 295);
assert.equal(ownershipReport.distanceKm, 1500);
assert.ok(Math.abs(ownershipReport.costPerKm - (295 / 1500)) < 1e-10);
const csvDownload = page.waitForEvent("download");
await page.click("#costCsv");
assert.equal((await csvDownload).suggestedFilename(), "sj-ownership-costs.csv");
step("ownership cost report calculates recorded spend, distance, unit cost and exports CSV");

await tab("workshop");
await page.click('[data-ws="customers"]');
await page.click('[data-ws-act="new"]');
await page.fill('[data-ws-form="customer"] [name=name]', "علی <img src=x>");
await submit('[data-ws-form="customer"]');
assert.equal(await page.locator("#wsBody img").count(), 0, "names are never parsed as markup");
await page.click('[data-ws="parts"]');
await page.click('[data-ws-act="new"]');
await page.fill('[data-ws-form="part"] [name=name]', "لنت");
await page.fill('[data-ws-form="part"] [name=stock]', "3");
await page.fill('[data-ws-form="part"] [name=sell]', "500");
await submit('[data-ws-form="part"]');
await page.click('[data-ws="orders"]');
await page.click('[data-ws-act="new"]');
await page.selectOption('[data-ws-form="order"] [name=customerId]', { index: 1 });
await page.selectOption('[data-ws-form="order"] [name=vehicleId]', vehicleId);
await page.fill('[data-ws-form="order"] [name=symptoms]', "صدای ترمز");
await submit('[data-ws-form="order"]');
await page.selectOption('[data-ws-form="line"] [name=partId]', { index: 1 });
await page.fill('[data-ws-form="line"] [name=qty]', "2");
await submit('[data-ws-form="line"]');
let data = await stored();
assert.equal(data.parts[0].stock, 1, "stock is consumed");
assert.equal(data.orders[0].lines[0].price, 500);
await page.fill('[data-ws-form="money"] [name=paid]', "400");
await submit('[data-ws-form="money"]');
assert.match(await page.textContent("#wsBody"), /مانده: ۶۰۰/);
await page.click('[data-ws-act="invoice"]');
assert.match(await page.textContent(".invoice"), /۱٬۰۰۰/);
await page.click('[data-inv="close"]');
step("work order, stock, payment and invoice");

await tab("workshop-team");
assert.equal(await page.locator("#workshop-team").evaluate(node => node.classList.contains("active")), true);
assert.equal(await page.locator("#teamAcceptForm").isVisible(), true, "invite acceptance must be available before the user belongs to an organization");
assert.equal(await page.locator("#teamAdminPanel").isVisible(), false, "member directory must stay hidden while signed out");
assert.match(await page.locator("#teamAccountStatus").textContent(), /وارد شوید|Sign in/);
await tab("cloud");
assert.equal(await page.locator("#cloudConfig").isVisible(), true);
assert.equal(await page.locator("#cloudAuth").isVisible(), true);
step("workshop team page, pre-membership invite acceptance and signed-out access boundary");

/* Mock the Supabase public API boundary to exercise the real workshop UI without owner credentials. */
const mockOrgId = "11111111-1111-4111-8111-111111111111";
const mockTechId = "22222222-2222-4222-8222-222222222222";
const mockInviteId = "33333333-3333-4333-8333-333333333333";
const mockToken = "a".repeat(64);
let mockUser = { id: "owner-id", email: "owner@test.invalid" };
let mockAccepted = false;
let mockOrgs = [{ id: mockOrgId, name: "SJ Test Workshop", created_at: "2026-01-01T00:00:00Z" }];
let mockMembers = [
  { member_user_id: "owner-id", member_email: "owner@test.invalid", member_role: "owner", member_since: "2026-01-01T00:00:00Z" },
  { member_user_id: mockTechId, member_email: "tech@test.invalid", member_role: "technician", member_since: "2026-01-02T00:00:00Z" }
];
let mockInvitations = [
  { invitation_id: mockInviteId, invited_email: "pending@test.invalid", invited_role: "viewer", expires_at: "2030-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }
];
const rpcCalls = [];
await page.route("https://team-test.supabase.co/**", async route => {
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname;
  const body = request.postDataJSON?.() || {};
  const corsHeaders = {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
    "access-control-allow-headers": "apikey, authorization, content-type, prefer"
  };
  if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: corsHeaders });
  const json = value => route.fulfill({ status: 200, headers: { ...corsHeaders, "content-type": "application/json" }, body: JSON.stringify(value) });
  if (path === "/rest/v1/sj_notification_preferences" && request.method() === "GET") return json([]);
  if (path === "/functions/v1/sj-reminder-worker" && request.method() === "GET" && url.searchParams.get("action") === "public-config") return json({ pushEnabled: false, vapidPublicKey: "" });
  if (path === "/rest/v1/sj_organizations" && request.method() === "GET") {
    return json(mockUser.id === "owner-id" ? mockOrgs : mockAccepted ? mockOrgs.filter(org => org.id === mockOrgId) : []);
  }
  if (path === "/rest/v1/sj_organization_members" && request.method() === "GET") {
    return json(mockUser.id === "owner-id" ? [{ role: "owner" }] : mockAccepted ? [{ role: "technician" }] : []);
  }
  if (path === "/rest/v1/rpc/sj_list_org_members") return json(mockMembers);
  if (path === "/rest/v1/rpc/sj_list_org_invitations") return json(mockInvitations);
  if (path === "/rest/v1/rpc/sj_create_organization") {
    rpcCalls.push("create-organization");
    const id = "44444444-4444-4444-8444-444444444444";
    mockOrgs.unshift({ id, name: body.organization_name, created_at: "2026-01-03T00:00:00Z" });
    return json(id);
  }
  if (path === "/functions/v1/sj-send-org-invitation") {
    rpcCalls.push("send-invitation-email");
    assert.equal(body.organization_id, mockOrgId);
    assert.equal(body.email, "new-tech@test.invalid");
    assert.equal(body.role, "technician");
    return json({ sent: true, invitation_id: "55555555-5555-4555-8555-555555555555", email: body.email, expires_at: "2030-01-01T00:00:00Z", provider_message_id: "resend-ci-message" });
  }
  if (path === "/rest/v1/rpc/sj_set_org_member_role") {
    rpcCalls.push("set-role");
    const member = mockMembers.find(item => item.member_user_id === body.target_user_id);
    if (member) member.member_role = body.requested_role;
    return json(null);
  }
  if (path === "/rest/v1/rpc/sj_remove_org_member") {
    rpcCalls.push("remove-member");
    mockMembers = mockMembers.filter(item => item.member_user_id !== body.target_user_id);
    return json(null);
  }
  if (path === "/rest/v1/rpc/sj_revoke_org_invitation") {
    rpcCalls.push("revoke-invitation");
    mockInvitations = mockInvitations.filter(item => item.invitation_id !== body.invitation_id);
    return json(null);
  }
  if (path === "/rest/v1/rpc/sj_accept_org_invitation") {
    rpcCalls.push("accept-invitation");
    mockAccepted = true;
    return json(mockOrgId);
  }
  return route.fulfill({ status: 404, headers: { ...corsHeaders, "content-type": "application/json" }, body: JSON.stringify({ message: "Unexpected test API request: " + request.method() + " " + path }) });
});
await page.evaluate(() => {
  localStorage.setItem("sj-cloud-config-v1", JSON.stringify({ url: "https://team-test.supabase.co", key: "public-test-key", autoSync: false }));
  sessionStorage.setItem("sj-cloud-session", JSON.stringify({
    access_token: "mock-owner-access", refresh_token: "mock-owner-refresh",
    expires_at: Date.now() + 3600000, user: { id: "owner-id", email: "owner@test.invalid" }
  }));
});
await page.reload();
await tab("workshop-team");
await page.locator("#teamMembers").getByText("tech@test.invalid").waitFor();
assert.match(await page.locator("#teamStatus").textContent(), /SJ Test Workshop/);
await page.locator('[data-team-role="' + mockTechId + '"]').selectOption("fleet_manager");
await page.locator('[data-team-act="role"][data-id="' + mockTechId + '"]').click();
await page.locator("#teamMembers .badge").filter({ hasText: "مدیر ناوگان" }).waitFor();
assert.equal(mockMembers.find(member => member.member_user_id === mockTechId).member_role, "fleet_manager");
await page.locator('[data-team-act="remove"][data-id="' + mockTechId + '"]').click();
await page.waitForFunction(() => document.querySelectorAll("#teamMembers .item").length === 1);
assert.equal(mockMembers.some(member => member.member_user_id === mockTechId), false);
await page.locator('[data-team-act="revoke-invite"][data-id="' + mockInviteId + '"]').click();
await page.locator("#teamInvitations").getByText("دعوت‌نامه فعالی وجود ندارد.").waitFor();
assert.equal(mockInvitations.length, 0);
await page.fill('#teamInviteForm [name="email"]', "new-tech@test.invalid");
await page.selectOption('#teamInviteForm [name="role"]', "technician");
await submit("#teamInviteForm");
await page.locator("#teamDeliveryStatus").waitFor();
assert.match(await page.locator("#teamDeliveryStatus").textContent(), /new-tech@test.invalid/);
assert.equal((await page.locator("#teamDeliveryStatus").textContent()).includes(mockToken), false);
await page.fill('#teamOrgCreate [name="organization_name"]', "Second SJ Workshop");
await submit("#teamOrgCreate");
await page.waitForFunction(() => document.querySelector("#teamOrgSelect").value === "44444444-4444-4444-8444-444444444444");
assert.equal(await page.locator("#teamOrgSelect").inputValue(), "44444444-4444-4444-8444-444444444444");
assert.deepEqual(rpcCalls, ["set-role", "remove-member", "revoke-invitation", "send-invitation-email", "create-organization"]);
step("owner can list members, change roles, remove access, revoke and email invitations, and create organizations");

mockUser = { id: "invitee-id", email: "new-tech@test.invalid" };
mockAccepted = false;
await page.evaluate(token => {
  sessionStorage.setItem("sj-cloud-session", JSON.stringify({
    access_token: "mock-invitee-access", refresh_token: "mock-invitee-refresh",
    expires_at: Date.now() + 3600000, user: { id: "invitee-id", email: "new-tech@test.invalid" }
  }));
  location.hash = "invite=" + token;
}, mockToken);
await page.reload();
assert.equal(await page.locator("#teamAcceptForm").isVisible(), true);
assert.equal(await page.locator("#teamAdminPanel").isVisible(), false);
await page.waitForFunction(token => document.querySelector('#teamAcceptForm [name="token"]')?.value === token, mockToken);
assert.equal(await page.evaluate(() => location.hash), "", "invitation token must be removed from browser history");
await submit("#teamAcceptForm");
await page.waitForFunction(() => document.querySelector("#teamStatus").textContent.includes("عضویت تعمیرگاه") || document.querySelector("#teamStatus").textContent.includes("membership"));
assert.equal(await page.locator("#teamAdminPanel").isVisible(), false, "ordinary technicians must not see the admin-only member directory");
assert.ok(rpcCalls.includes("accept-invitation"));
step("invited account accepts its single-use token and remains restricted to its assigned technician role");

await tab("ai");
await page.fill("#aiInput", "ماشینم جوش میاره");
await submit("#aiForm");
assert.match(await page.locator(".msg.bot").last().textContent(), /جوش آوردن/);
await page.fill("#aiInput", "کد P0420 یعنی چی");
await submit("#aiForm");
await page.locator(".msg.bot", { hasText: "کاتالیزور" }).last().waitFor();
step("assistant answers a symptom and a fault code offline");

const evaluation = JSON.parse(fs.readFileSync("tests/ai_evaluation.json", "utf8"));
const results = await page.evaluate(cases => cases.map(([q, id]) => [q, id, window.SJAI.answer(q, "").entry?.id ?? null]), evaluation);
const wrong = results.filter(([, expected, got]) => expected !== got);
console.log(`assistant evaluation: ${results.length - wrong.length}/${results.length}`);
assert.deepEqual(wrong, []);
step("assistant evaluation set");

// CI-only ELM327 protocol fixture: it validates identity/PID recording logic, not real-vehicle compatibility.
const testVins={first:"WBA8E9G50GNU12345",second:"WVWZZZ1JZXW000001"};
await page.evaluate(({vehicleId,secondVehicleId,testVins})=>{
 sessionStorage.removeItem("sj-cloud-session");
 const d=JSON.parse(localStorage.getItem("sj-maintenance-v1")||"{}");
 d.vehicles.find(v=>v.id===vehicleId).vin=testVins.first;
 d.vehicles.find(v=>v.id===secondVehicleId).vin=testVins.second;
 localStorage.setItem("sj-maintenance-v1",JSON.stringify(d));
},{vehicleId,secondVehicleId,testVins});
await page.reload();
await tab("obd");
await page.evaluate(() => {
  const adapter = document.querySelector("#obdDevices");
  adapter.innerHTML = '<option value="00:00:00:00:00:00">Mock ELM327 · CI fixture</option>';
  adapter.value = "00:00:00:00:00:00";
  const values = {
    "010C": "41 0C 1A F8",
    "010D": "41 0D 32",
    "0105": "41 05 5A",
    "0104": "41 04 80",
    "010B": "41 0B 64",
    "010F": "41 0F 50",
    "0111": "41 11 80",
    "0142": "41 42 2E E0",
    "0902": "49 02 01 57 42 41 38 45 39 47 35 30 47 4E 55 31 32 33 34 35",
    "0100": "41 00 04 00 00 00",
    "0106": "41 06 42",
    "03": "43 01 33",
    "0202": "42 02 01 33",
    "020C": "42 0C 1A F8",
    "020D": "42 0D 32",
    "0205": "42 05 5A",
    "0204": "42 04 80"
  };
  window.__obdFixtureValues = values;
  window.SJBridge = {
    secureSave(text) { localStorage.setItem("sj-maintenance-v1", text); return true; },
    secureLoad() { return JSON.stringify({ ok: true, data: localStorage.getItem("sj-maintenance-v1") || "" }); },
    secureSessionLoad() { return JSON.stringify({ ok: true, data: "" }); },
    secureSessionSave() { return true; },
    status() { return JSON.stringify({ database_installed: false, diagnostic_database_installed: false }); },
    sendObdCommand(command, callbackName) {
      const response = values[command];
      window[callbackName](JSON.stringify(response
        ? { ok: true, response }
        : { ok: false, error: "unsupported test fixture command" }));
    },
    disconnectObd() {},
    copyBackup() {}
  };
  window.SJObdConnectionResult(JSON.stringify({
    ok: true, protocolReady: true, state: "CI fixture only",
    device: "Mock ELM327", address: "00:00:00:00:00:00"
  }));
});
await page.waitForFunction(() => document.querySelector("#obdIdentityStatus").textContent.includes("به‌صورت خودکار"));
assert.equal(await page.locator("#obdVehicle").inputValue(), vehicleId, "ECU VIN must automatically select the matching vehicle");
await page.click("#readObd");
await page.waitForFunction(() => {
  const data = JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}");
  return Array.isArray(data.diagnostics) && data.diagnostics.length >= 1;
});
let diagnosticData = await stored();
assert.equal(diagnosticData.diagnostics[0].vehicleId, vehicleId);
assert.equal(diagnosticData.diagnostics[0].lines.filter(x => x.eventType === "sample").length, 1);
assert.ok(Date.parse(diagnosticData.diagnostics[0].startedAt));
assert.ok(Date.parse(diagnosticData.diagnostics[0].lines[0].capturedAt));
assert.equal(diagnosticData.diagnostics[0].lines[0].map, 100);
assert.equal(diagnosticData.diagnostics[0].lines[0].intakeAir, 40);
assert.ok(diagnosticData.diagnostics[0].lines[0].throttle > 50);
assert.equal(diagnosticData.diagnostics[0].lines[0].voltage, 12);
assert.equal(diagnosticData.diagnostics[0].vehicleVin,testVins.first);
assert.equal(diagnosticData.diagnostics[0].identityMethod,"obd_mode09_vin");
step("OBD VIN auto-matches the correct vehicle before diagnostic capture");

await page.click("#scanSupportedPids");
await page.waitForFunction(() => document.querySelector("#obdCapabilityStatus").textContent.includes("1 PID استاندارد"));
assert.equal(await page.locator("#readSupportedPids").isEnabled(),true);
await page.click("#readSupportedPids");
await page.waitForFunction(() => document.querySelector("#obdCapabilityStatus").textContent.includes("1 مقدار واقعی"));
diagnosticData=await stored();
const capabilitySession=diagnosticData.diagnostics.find(x=>x.status==="capability_scan_completed");
const extendedSession=diagnosticData.diagnostics.find(x=>x.status==="supported_pid_read_completed");
assert.ok(capabilitySession.lines.some(x=>x.eventType==="supported-pid-discovery"&&x.supportedPids.includes("06")));
assert.ok(extendedSession.lines.some(x=>x.eventType==="supported-pid-sample"&&x.pid==="06"));
step("ECU supported-PID bitmap discovery and extended live-data capture");

await page.evaluate(() => {
 window.__obdFixtureValues["0902"]="49 02 01 57 56 57 5A 5A 5A 31 4A 5A 58 57 30 30 30 30 30 31";
 window.SJObdConnectionResult(JSON.stringify({ok:true,protocolReady:true,state:"Reconnected to same adapter, second vehicle",device:"Mock ELM327",address:"00:00:00:00:00:00"}));
});
await page.waitForFunction(id => document.querySelector("#obdVehicle").value===id, secondVehicleId);
assert.equal(await page.locator("#activeVehicle").inputValue(),secondVehicleId);
assert.equal((await stored()).selectedVehicleId,secondVehicleId);
assert.equal(await page.locator("#readSupportedPids").isEnabled(),false,"PID capabilities must be rescanned for the newly identified vehicle");
step("same Bluetooth adapter re-identifies a different vehicle without carrying over the previous car");

await page.click("#readDtc");
await page.waitForFunction(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}").diagnostics.some(x => x.lines?.some(line => line.eventType === "dtc-read")));
await page.click("#readFreezeFrame");
await page.waitForFunction(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}").diagnostics.some(x => x.lines?.some(line => line.eventType === "freeze-frame")));
diagnosticData = await stored();
assert.ok(diagnosticData.diagnostics.some(x => x.lines.some(line => line.eventType === "dtc-read" && line.codes === "P0133")));
assert.ok(diagnosticData.diagnostics.some(x => x.lines.some(line => line.eventType === "freeze-frame")));
assert.match(await page.textContent("#diagnosticHistory"), /Mock ELM327/);
step("timestamped OBD snapshot, DTC and Freeze Frame sessions persist in the selected vehicle record (mock protocol fixture)");

await tab("backup");
const [download] = await Promise.all([page.waitForEvent("download"), page.click("#downloadBackupBtn")]);
const backupFile = await download.path();
const before = await stored();
await page.evaluate(() => localStorage.clear());
await page.reload();
await tab("backup");
await page.setInputFiles("#importFile", backupFile);
await page.waitForFunction(() => document.querySelector("#backupStatus").textContent.includes("انجام"));
assert.deepEqual(await stored(), before);
step("backup and restore keep every collection");

const tampered = JSON.parse(fs.readFileSync(backupFile, "utf8"));
tampered.data.vehicles[0].id = '"><img src=x>';
const tamperedFile = path.join(root, "tampered.json");
fs.writeFileSync(tamperedFile, JSON.stringify(tampered));
await page.setInputFiles("#importFile", tamperedFile);
await page.waitForFunction(() => document.querySelector("#backupStatus").textContent.includes("ناموفق"));
assert.deepEqual(await stored(), before);
step("tampered backup is rejected");

await page.click("#themeBtn");
await page.click("#language");
if (hasData) {
  const results = async (tabId, input, value, output, expected) => {
    await tab(tabId);
    await page.fill(input, value);
    await page.press(input, "Enter");
    await page.waitForFunction(([sel, text]) => document.querySelector(sel).textContent.includes(text), [output, expected]);
  };
  await results("catalog", "#query", "peugeot 206", "#items", "VehiclesDB");
  await results("catalog", "#query", "سمند", "#items", "Iran Khodro");
  step("vehicle catalog search includes the open taxonomy and Iranian names");
  await results("dtc", "#dtcQuery", "P0300", "#dtcResults", "Misfire");
  assert.match(await page.textContent("#dtcResults"), /Spark|spark|coil|ignition/i);
  await results("dtc", "#dtcQuery", "catalyst efficiency", "#dtcResults", "P0420");
  await results("dtc", "#pidQuery", "0C", "#pidResults", "PID 0C");
  step("fault code and PID search work without Android");
} else console.log("note - data packs not built; catalog and code search not exercised");

if (hasData) {
  await tab("garage");
  await page.click("#addVehicleBtn");
  await page.fill('#vehicleForm [name=make]', "ایران");
  await page.locator("#sj-suggest-make li", { hasText: "ایران‌خودرو" }).first().click();
  assert.match(await page.inputValue('#vehicleForm [name=make]'), /ایران‌خودرو/);
  await page.focus('#vehicleForm [name=model]');
  await page.locator("#sj-suggest-model li").first().waitFor();
  await page.fill('#vehicleForm [name=model]', "سم");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.match(await page.inputValue('#vehicleForm [name=model]'), /سمند/);
  assert.equal(await page.locator("#sj-suggest-model").isHidden(), true);
  step("make and model suggestions work with mouse and keyboard");
  await page.click("#addVehicleBtn");
}

await page.setViewportSize({ width: 360, height: 740 });
for (const id of await page.$$eval(".side .tab", tabs => tabs.map(t => t.dataset.tab))) {
  await page.evaluate(i => window.SJUI.go(i), id);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, `page ${id} overflows by ${overflow}px on a narrow phone`);
}
await page.evaluate(() => window.SJI18N?.apply("en"));
await page.evaluate(() => window.SJUI.go("dashboard"));
const mobileTitle = await page.locator("#pageTitle").evaluate(el => ({ text: el.textContent, width: el.clientWidth, scroll: el.scrollWidth }));
assert.equal(mobileTitle.text, "Overview");
assert.ok(mobileTitle.scroll <= mobileTitle.width + 1, `mobile page title is clipped: ${JSON.stringify(mobileTitle)}`);
step("every page fits a 360px phone");

/* Design quality floor: touch targets, accessible names, text size and WCAG AA contrast, in both themes. */
function qualityFindings() {
  const parse = v => {
    // Chromium serializes color-mix() backgrounds as color(srgb r g b / a).
    // Those channels are normalized to 0..1, unlike rgb()'s 0..255 values.
    const srgb = v.match(/color\(\s*srgb\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)(?:\s*\/\s*([-+]?\d*\.?\d+))?\s*\)/i);
    if (srgb) return { c: srgb.slice(1, 4).map(Number).map(x => x * 255), a: srgb[4] === undefined ? 1 : Number(srgb[4]) };
    const m = v.match(/[-+]?\d*\.?\d+/g)?.map(Number) ?? [];
    if (m.length < 3) throw new Error(`Unsupported computed CSS color: ${v}`);
    return { c: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 };
  };
  const mix = (top, bottom) => ({ c: top.c.map((x, i) => x * top.a + bottom.c[i] * (1 - top.a)), a: 1 });
  const L = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) };
  const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
  const background = el => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== "none") return null;
      layers.push(parse(cs.backgroundColor));
      if (layers.at(-1).a === 1) break;
    }
    return layers.reverse().reduce((under, layer) => mix(layer, under), { c: [255, 255, 255], a: 1 });
  };
  const shown = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && +cs.opacity > 0 && !el.closest(".page:not(.active), [hidden], .hidden, .brand, .invoice"); };
  const found = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!shown(el)) continue;
    const name = `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${el.className || ""}`;
    const cs = getComputedStyle(el);
    if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      const px = parseFloat(cs.fontSize);
      if (px < 12) found.push(`${name} text is ${px}px`);
      const bg = background(el);
      if (bg) {
        const need = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5;
        const r = ratio(mix(parse(cs.color), bg).c, bg.c);
        if (r < need) found.push(`${name} contrast ${r.toFixed(2)} "${el.textContent.trim().slice(0, 20)}"`);
      }
    }
    if (el.matches("button, a[href], input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, .chip") && !el.closest(".side, footer p")) {
      const r = el.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) found.push(`${name} target ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    if (el.matches("input:not([type=hidden]), select, textarea") && !el.labels?.length && !el.closest("label") && !el.getAttribute("aria-label")) found.push(`${name} has no label`);
  }
  return found;
}
/* Colours are measured at rest, not halfway through a theme or page transition. */
await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
for (const theme of ["dark", "light"]) {
  await page.evaluate(t => { localStorage.setItem("sj-theme", t); document.documentElement.dataset.theme = t; }, theme);
  const issues = [];
  for (const id of await page.$$eval(".side .tab", tabs => tabs.map(t => t.dataset.tab))) {
    await page.evaluate(i => window.SJUI.go(i), id);
    if (theme === "light" && id === "garage") assert.equal(await page.locator("#addVehicleBtn").evaluate(el => getComputedStyle(el).color), "rgb(255, 255, 255)");
    if (theme === "light" && id === "dashboard") assert.equal(await page.locator("#dashboard .hero .primary").evaluate(el => getComputedStyle(el).color), "rgb(17, 20, 19)");
    issues.push(...(await page.evaluate(qualityFindings)).map(f => `${theme}/${id}: ${f}`));
  }
  assert.deepEqual([...new Set(issues)], [], "design quality floor");
}
step("touch targets, labels, text size and contrast pass in both themes");


/* Capture every real top-level page across RTL/LTR, dark/light and desktop/mobile profiles. */
const visualDir = path.join(process.cwd(), "out", "ui-visual-qa");
fs.mkdirSync(visualDir, { recursive: true });
const visualPages = await page.$$eval(".side .tab", tabs => [...new Set(tabs.map(tab => tab.dataset.tab).filter(Boolean))]);
assert.equal(visualPages.length, 20, "visual QA must cover all 20 top-level pages");
const visualProfiles = [
  { name: "desktop-rtl-dark", theme: "dark", language: "fa", viewport: { width: 1440, height: 1000 } },
  { name: "desktop-ltr-light", theme: "light", language: "en", viewport: { width: 1440, height: 1000 } },
  { name: "mobile-rtl-dark", theme: "dark", language: "fa", viewport: { width: 390, height: 844 } },
  { name: "mobile-ltr-light", theme: "light", language: "en", viewport: { width: 390, height: 844 } }
];
for (const profile of visualProfiles) {
  await page.setViewportSize(profile.viewport);
  await page.evaluate(({ theme }) => {
    localStorage.setItem("sj-theme", theme);
    document.documentElement.dataset.theme = theme;
  }, profile);
  const currentLanguage = await page.evaluate(() => document.documentElement.lang || "fa");
  if ((currentLanguage === "en" ? "en" : "fa") !== profile.language) await page.click("#language");
  const actualLanguage = await page.evaluate(() => document.documentElement.lang || "fa");
  assert.equal(actualLanguage === "en" ? "en" : "fa", profile.language, `language profile ${profile.name} must be applied`);
  if (profile.viewport.width < 600) {
    const mobileBreakpoint = await page.evaluate(() => window.matchMedia("(max-width: 980px)").matches);
    assert.equal(mobileBreakpoint, true, `mobile breakpoint must be active in ${profile.name}`);
    await page.locator("#menuBtn").click();
    // Verify the real control state first, then wait for the CSS transition geometry.
    await page.waitForFunction(() => {
      const drawer = document.querySelector("#side");
      const button = document.querySelector("#menuBtn");
      return Boolean(drawer && button &&
        drawer.classList.contains("open") &&
        button.getAttribute("aria-expanded") === "true");
    }, null, { timeout: 3000 });
    await page.waitForFunction(() => {
      const drawer = document.querySelector("#side");
      if (!drawer) return false;
      const bounds = drawer.getBoundingClientRect();
      return bounds.left >= -1 && bounds.right <= window.innerWidth + 1;
    }, null, { timeout: 3000 });
    const drawerBounds = await page.locator("#side").boundingBox();
    assert.ok(drawerBounds && drawerBounds.x >= 0 && drawerBounds.x + drawerBounds.width <= profile.viewport.width + 1, `mobile drawer must remain fully inside ${profile.name}: ${JSON.stringify(drawerBounds)}`);
    const dismissX = profile.language === "fa" ? 6 : profile.viewport.width - 6;
    await page.mouse.click(dismissX, Math.round(profile.viewport.height / 2));
    assert.equal(await page.locator("#side").evaluate(el => el.classList.contains("open")), false, `mobile drawer must close from scrim in ${profile.name}`);
  }
  for (const pageId of visualPages) {
    await page.evaluate(id => window.SJUI.go(id), pageId);
    assert.equal(await page.locator(`#${pageId}.page.active`).count(), 1, `requested page ${pageId} must be active before screenshot capture`);
    await page.waitForTimeout(80);
    await page.screenshot({
      path: path.join(visualDir, `${profile.name}-${pageId}.png`),
      fullPage: true,
      animations: "disabled"
    });
  }
}
console.log(`ok - ${visualPages.length * visualProfiles.length} review screenshots captured across all top-level pages`);

/* English UI smoke assertions: verify actual copy, not only the lang attribute. */
await page.evaluate(() => window.SJI18N?.apply("en"));
assert.equal(await page.locator('.side .tab[data-tab="garage"] span').textContent(), "Vehicles");
await page.evaluate(() => window.SJUI.go("dashboard"));
assert.equal(await page.locator("#dashboard .metric span").first().textContent(), "Registered vehicles");
assert.equal(await page.locator("#dashboard>.metrics").evaluate(el => getComputedStyle(el, "::before").content), '"OVERVIEW"');
await page.evaluate(() => window.SJUI.go("garage"));
assert.equal(await page.locator("#vehicleForm label").first().evaluate(el => el.childNodes[0].textContent.trim()), "Make");
assert.equal(await page.locator("#vehicleForm button[type=submit]").textContent(), "Save vehicle");
await page.evaluate(() => window.SJUI.go("inspection"));
assert.equal(await page.locator("#inspectionForm label").first().evaluate(el => el.childNodes[0].textContent.trim()), "Vehicle");
await page.evaluate(() => window.SJUI.go("costs"));
assert.equal(await page.locator("#costFilters label").first().evaluate(el => el.childNodes[0].textContent.trim()), "Vehicle");
await page.evaluate(() => window.SJUI.go("workshop"));
assert.equal(await page.locator('#wsBody [data-ws-act="new"]').textContent(), "＋ Receive vehicle");
assert.equal(await page.locator("#wsBody .chips button").first().textContent(), "Open or unpaid");
await page.evaluate(() => window.SJUI.go("ai"));
assert.equal(await page.locator("#aiChips .chip").first().textContent(), "Engine overheating");
await page.evaluate(() => window.SJI18N?.apply("fa"));
assert.equal(await page.locator('.side .tab[data-tab="garage"] span').textContent(), "خودروها");
await page.evaluate(() => window.SJUI.go("dashboard"));
assert.equal(await page.locator("#dashboard .metric span").first().textContent(), "خودروهای ثبت‌شده");
step("core form labels and dashboard metrics translate both ways between Persian and English");


const keyboardPage = await context.newPage();
await keyboardPage.goto(`http://localhost:${server.address().port}/`);
assert.equal(await keyboardPage.locator("a.skip-link").getAttribute("href"), "#mainContent");
assert.equal(await keyboardPage.locator("#mainContent").getAttribute("tabindex"), "-1");
await keyboardPage.keyboard.press("Tab");
assert.equal(await keyboardPage.locator("a.skip-link").evaluate(el => el === document.activeElement), true, "skip link is the first keyboard focus target on a fresh page load");
await keyboardPage.keyboard.press("Enter");
assert.equal(await keyboardPage.evaluate(() => location.hash), "#mainContent");
assert.equal(await keyboardPage.locator("#mainContent").evaluate(el => el === document.activeElement), true, "skip link moves focus to the main content landmark");
step("keyboard skip link is first and reaches the main content landmark");
await keyboardPage.close();

assert.deepEqual(problems, []);
await browser.close();
server.close();
