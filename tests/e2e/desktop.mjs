/* Launches the real Electron shell. Run after `npm install` and `npm run prepare-web` in desktop/:
 *   node tests/e2e/desktop.mjs        (Linux: under xvfb-run with an unlocked keyring to test encryption) */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { _electron } = require("playwright");
const desktop = path.resolve("desktop");
const executablePath = createRequire(path.join(desktop, "package.json"))("electron");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "sj-desktop-"));
const linuxFlags = process.platform === "linux" ? ["--no-sandbox", "--password-store=gnome-libsecret"] : [];
const step = name => console.log("ok -", name);

async function openTab(page, id) {
  const target = page.locator('.side .tab[data-tab="' + id + '"]');
  const section = target.locator("xpath=ancestor::details[1]");
  if (await section.count() && !(await section.evaluate(node => node.open))) {
    await section.locator("summary").click();
  }
  await target.click();
}

/* On failure, print what the page looked like so a CI-only problem can be diagnosed from the log. */
async function fillField(page, selector, value, state) {
  try {
    await page.fill(selector, value, { timeout: 20000 });
  } catch (error) {
    const snapshot = await Promise.race([
      page.evaluate(() => ({ url: location.href, ready: document.readyState, fields: [...document.querySelectorAll("#vehicleForm [name]")].map(el => el.name + ":" + el.tagName + ":" + (el.offsetParent ? "shown" : "hidden")), active: document.activeElement?.outerHTML.slice(0, 120) })),
      new Promise(resolve => setTimeout(() => resolve("page did not answer within 5s"), 5000)),
    ]).catch(e => "evaluate failed: " + e.message);
    console.log("DIAGNOSTICS for", selector, JSON.stringify({ closed: page.isClosed(), crashed: state.crashed, snapshot, errors: state.problems.slice(-5) }));
    throw error;
  }
}

async function launch() {
  const app = await _electron.launch({ executablePath, args: [desktop, "--user-data-dir=" + profile, ...linuxFlags] });
  /* The damaged-file case shows an alert while loading, so dialogs are accepted from the first moment. */
  const accept = window => window.on("dialog", dialog => dialog.accept().catch(() => {}));
  app.windows().forEach(accept);
  app.on("window", accept);
  const page = await app.firstWindow();
  // Desktop encryption/session tests must not call the linked production Supabase project.
  // The persisted CI-only session intentionally has no valid backend token; return the
  // neutral "no saved preferences" result for this read-only startup request.
  const mockedSupabaseRequests = [];
  await page.route("**/rest/v1/sj_notification_preferences**", async route => {
    mockedSupabaseRequests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
  const problems = [];
  const state = { crashed: false, problems };
  page.on("crash", () => { state.crashed = true; });
  page.on("pageerror", e => problems.push(e.message));
  page.on("console", m => { if (m.type() === "error") problems.push(m.text() + " [" + JSON.stringify(m.location()) + "]"); });
  page.on("response", response => {
    if (response.status() >= 400) problems.push("HTTP " + response.status() + " " + response.url());
  });
  await page.waitForSelector("#vehicleForm", { state: "attached" });
  return { app, page, problems, state, mockedSupabaseRequests };
}

let { app, page, problems, state, mockedSupabaseRequests } = await launch();
assert.equal(page.url(), "sj://app/index.html");
assert.deepEqual(await page.evaluate(() => [typeof require, typeof process]), ["undefined", "undefined"]);
step("loads from sj:// without Node access in the page");
const encrypted = await page.evaluate(() => Boolean(window.SJStore));
await openTab(page, "garage");
await page.click("#addVehicleBtn");
await fillField(page, "#vehicleForm [name=make]", "Peugeot", state);
await fillField(page, "#vehicleForm [name=model]", "SecretModel207", state);
await page.click("#vehicleForm button[type=submit]");
const vehicleId = await page.locator("#activeVehicle").inputValue();
assert.ok(vehicleId, "first registered vehicle becomes active");
await page.click("#addVehicleBtn");
await page.fill("#vehicleForm [name=make]", "Skoda");
await page.fill("#vehicleForm [name=model]", "Octavia");
await page.click("#vehicleForm button[type=submit]");
const secondVehicleId = await page.locator("#activeVehicle").locator("option").nth(2).getAttribute("value");
assert.ok(secondVehicleId && secondVehicleId !== vehicleId, "second vehicle is available in the global selector");
await page.selectOption("#activeVehicle", secondVehicleId);
assert.equal(await page.locator("#serviceForm [name=vehicleId]").inputValue(), secondVehicleId);
await page.selectOption("#activeVehicle", vehicleId);
const file = path.join(profile, "sj-data.enc");
if (encrypted) {
  const testSession = JSON.stringify({
    user: { id: "desktop-session-test" },
    access_token: "ci-only-access-token",
    refresh_token: "ci-only-refresh-token",
    expires_at: Date.now() + 3600000
  });
  assert.equal(await page.evaluate(text => window.SJSessionStore.save(text), testSession), true);
  assert.deepEqual(await page.evaluate(() => window.SJSessionStore.load()), { ok: true, data: testSession });
  step("cloud refresh token stored in the separate OS-encrypted session file");
  assert.ok(fs.existsSync(file), "encrypted file written");
  assert.ok(!fs.readFileSync(file).includes("SecretModel207"), "no plain text on disk");
  assert.equal(await page.evaluate(() => localStorage.getItem("sj-maintenance-v1")), null);
  step("records stored encrypted by the OS keyring");
} else console.log("note - no OS keyring here, encrypted storage not exercised");
assert.deepEqual(problems, []);
await app.close();

({ app, page, problems, state, mockedSupabaseRequests } = await launch());
await openTab(page, "garage");
await page.locator("#garage").getByText("SecretModel207").first().waitFor();
assert.equal(await page.locator("#activeVehicle").inputValue(), vehicleId, "active vehicle selection survives encrypted desktop restart");
assert.equal(await page.locator("#aiVehicle").inputValue(), vehicleId, "AI assistant restores the active vehicle context");
step("records and active vehicle context survive a restart");
assert.ok(mockedSupabaseRequests.length >= 1, "notification preferences are served by the deterministic CI mock, not live Supabase");
step("restored CI session does not call the production Supabase backend");
if (encrypted) {
  const loadedSession = await page.evaluate(() => window.SJSessionStore.load());
  assert.equal(loadedSession.ok, true);
  assert.match(loadedSession.data, /desktop-session-test/);
  assert.match(loadedSession.data, /ci-only-refresh-token/);
  assert.equal(await page.evaluate(() => window.SJSessionStore.save("")), true);
  assert.deepEqual(await page.evaluate(() => window.SJSessionStore.load()), { ok: true, data: "" });
  step("cloud session survives restart and logout removes the encrypted session");
}
await openTab(page, "dtc");
await page.fill("#dtcQuery", "P0300");
await page.press("#dtcQuery", "Enter");
await page.waitForFunction(() => document.querySelector("#dtcResults").textContent.includes("Misfire"));
step("offline fault code data loads inside the desktop shell");
assert.deepEqual(problems, []);
await app.close();

if (encrypted) {
  fs.writeFileSync(file, "damaged");
  const damaged = await launch();
  await openTab(damaged.page, "garage");
  await damaged.page.click("#addVehicleBtn");
  await damaged.page.locator("#vehicleForm [name=model]").waitFor({ timeout: 60000 });
  await fillField(damaged.page, "#vehicleForm [name=make]", "X", damaged.state);
  await fillField(damaged.page, "#vehicleForm [name=model]", "Y", damaged.state);
  await damaged.page.click("#vehicleForm button[type=submit]");
  await damaged.page.waitForTimeout(500);
  assert.equal(fs.readFileSync(file, "utf8"), "damaged");
  step("an unreadable data file is never overwritten");
  await damaged.app.close();
}
