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

async function launch() {
  const app = await _electron.launch({ executablePath, args: [desktop, "--user-data-dir=" + profile, ...linuxFlags] });
  /* The damaged-file case shows an alert while loading, so dialogs are accepted from the first moment. */
  const accept = window => window.on("dialog", dialog => dialog.accept().catch(() => {}));
  app.windows().forEach(accept);
  app.on("window", accept);
  const page = await app.firstWindow();
  const problems = [];
  page.on("pageerror", e => problems.push(e.message));
  page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
  await page.waitForSelector("#vehicleForm", { state: "attached" });
  return { app, page, problems };
}

let { app, page, problems } = await launch();
assert.equal(page.url(), "sj://app/index.html");
assert.deepEqual(await page.evaluate(() => [typeof require, typeof process]), ["undefined", "undefined"]);
step("loads from sj:// without Node access in the page");
const encrypted = await page.evaluate(() => Boolean(window.SJStore));
await page.click('.side .tab[data-tab="garage"]');
await page.click("#addVehicleBtn");
await page.fill("#vehicleForm [name=make]", "Peugeot");
await page.fill("#vehicleForm [name=model]", "SecretModel207");
await page.click("#vehicleForm button[type=submit]");
const file = path.join(profile, "sj-data.enc");
if (encrypted) {
  assert.ok(fs.existsSync(file), "encrypted file written");
  assert.ok(!fs.readFileSync(file).includes("SecretModel207"), "no plain text on disk");
  assert.equal(await page.evaluate(() => localStorage.getItem("sj-maintenance-v1")), null);
  step("records stored encrypted by the OS keyring");
} else console.log("note - no OS keyring here, encrypted storage not exercised");
assert.deepEqual(problems, []);
await app.close();

({ app, page, problems } = await launch());
await page.click('.side .tab[data-tab="garage"]');
await page.locator("#garage").getByText("SecretModel207").first().waitFor();
step("records survive a restart");
await page.click('.side .tab[data-tab="dtc"]');
await page.fill("#dtcQuery", "P0300");
await page.press("#dtcQuery", "Enter");
await page.waitForFunction(() => document.querySelector("#dtcResults").textContent.includes("Misfire"));
step("offline fault code data loads inside the desktop shell");
assert.deepEqual(problems, []);
await app.close();

if (encrypted) {
  fs.writeFileSync(file, "damaged");
  const damaged = await launch();
  await damaged.page.click('.side .tab[data-tab="garage"]');
  await damaged.page.click("#addVehicleBtn");
  await damaged.page.locator("#vehicleForm [name=model]").waitFor({ timeout: 60000 });
  await damaged.page.fill("#vehicleForm [name=make]", "X");
  await damaged.page.fill("#vehicleForm [name=model]", "Y");
  await damaged.page.click("#vehicleForm button[type=submit]");
  await damaged.page.waitForTimeout(500);
  assert.equal(fs.readFileSync(file, "utf8"), "damaged");
  step("an unreadable data file is never overwritten");
  await damaged.app.close();
}
