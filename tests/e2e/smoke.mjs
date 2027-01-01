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
const evidenceDir = process.env.UI_EVIDENCE_DIR || path.join(root, "ui-evidence");
fs.mkdirSync(evidenceDir, { recursive: true });
/* The data packs are exported when scripts/build_open_data_bundle.py has been run. */
const hasData = fs.existsSync("app/src/main/assets/data/obdex.sqlite");
execFileSync("python3", ["scripts/prepare_web_assets.py", root, ...(hasData ? ["--with-data"] : [])]);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  if (url === "/api/health") return res.end('{"database_installed":false}');
  const file = path.join(root, path.normalize(url === "/" ? "/index.html" : url));
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(0);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
const page = await context.newPage();
const problems = [];
const step = name => console.log("ok -", name);
page.on("pageerror", e => problems.push(e.message));
page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
page.on("dialog", d => d.accept());
await page.goto(`http://localhost:${server.address().port}/`);
await page.keyboard.press("Tab");
assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("skip-link")), true);
await page.keyboard.press("Enter");
assert.equal(new URL(page.url()).hash, "#mainContent");
step("keyboard skip link moves focus to the main content");
await page.evaluate(() => document.activeElement?.blur());
await page.emulateMedia({ reducedMotion: "reduce" });
const motionDuration = await page.locator(".page.active").evaluate(el => getComputedStyle(el).animationDuration);
assert.equal(motionDuration, "0s", "reduced-motion preference disables page animation");
step("reduced-motion preference disables non-essential animation");
await page.screenshot({ path: path.join(evidenceDir, "dashboard-desktop-1280.png"), fullPage: true });
const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}"));
const tab = async id => {
  const button = page.locator(`.side .tab[data-tab="${id}"]`);
  const isVisibleGroup = await button.evaluate(el => !el.closest("details") || el.closest("details").open);
  if (!isVisibleGroup) await page.locator(`.side details:has(.tab[data-tab="${id}"]) > summary`).click();
  await button.click();
};
const submit = form => page.click(`${form} button[type=submit]`);

await tab("garage");
await page.click("#addVehicleBtn");
await page.fill("#vehicleForm [name=make]", "Peugeot");
await page.fill("#vehicleForm [name=model]", "207i");
await page.fill("#vehicleForm [name=odometer]", "40000");
await submit("#vehicleForm");
const vehicleId = (await stored()).vehicles[0].id;
step("vehicle saved");

await tab("service");
await page.click("#addServiceBtn");
await page.selectOption("#serviceForm [name=vehicleId]", vehicleId);
const dateBoxes = page.locator("#serviceForm .jdate select");
await dateBoxes.nth(2).selectOption("1405");
await dateBoxes.nth(1).selectOption("1");
await dateBoxes.nth(0).selectOption("1");
await page.fill("#serviceForm [name=odometer]", "41000");
await submit("#serviceForm");
assert.equal((await stored()).services[0].date, "2026-03-21", "1 Farvardin 1405 is 21 March 2026");
step("Jalali date is stored as the matching ISO date");

await tab("technical");
await page.fill("#technicalSearch", "wheel torque");
await page.click("#technicalSearchSubmit");
assert.match(await page.locator("#technicalSearchStatus").textContent(), /هیچ رکورد فنی تأییدشده|No verified technical record/i);
assert.equal(await page.locator("#technicalSearchResults .technical-evidence").count(), 0);
step("technical search abstains when no verified redistributable OEM catalog records are present");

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

await tab("fuel");
for (const [km, litres] of [["42000", "40"], ["42500", "35"]]) {
  await page.click("#addFuelBtn");
  await page.selectOption("#fuelForm [name=vehicleId]", vehicleId);
  await page.fill("#fuelForm [name=odometer]", km);
  await page.fill("#fuelForm [name=liters]", litres);
  await submit("#fuelForm");
}
assert.match(await page.textContent("#fuelStats"), /۷/);
step("fuel consumption is calculated (7 L/100km)");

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

// CI-only ELM327 protocol fixture: it validates app recording logic, not real-vehicle compatibility.
await tab("obd");
await page.selectOption("#obdVehicle", vehicleId);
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
    "03": "43 01 33",
    "0202": "42 02 01 33",
    "020C": "42 0C 1A F8",
    "020D": "42 0D 32",
    "0205": "42 05 5A",
    "0204": "42 04 80"
  };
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

await page.click("#readDtc");
await page.waitForFunction(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}").diagnostics.length >= 2);
await page.click("#readFreezeFrame");
await page.waitForFunction(() => JSON.parse(localStorage.getItem("sj-maintenance-v1") || "{}").diagnostics.length >= 3);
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
assert.equal(await page.locator("html").getAttribute("lang"), "en");
assert.equal(await page.locator("html").getAttribute("dir"), "ltr");
assert.equal((await page.locator(".hero h2").textContent()).trim(), "Your car, precisely managed");
await page.evaluate(() => window.SJUI.go("dashboard"));
assert.match(await page.textContent("#insights"), /overdue/i, "dashboard insights are translated to English");
assert.match(await page.locator("#dashboard .metrics").textContent(), /Registered vehicles/);
assert.match(await page.textContent("#recent"), /Oil change/);
assert.match(await page.textContent("#dbState"), /Vehicle generation\/engine database|Database ready/);

// The workshop is a full customer-facing workflow and must follow the selected UI language.
await tab("workshop");
assert.equal((await page.locator('#wsTabs [data-ws="orders"]').textContent()).trim(), "Work orders");
assert.equal((await page.locator("#wsTabs").evaluate(el => el.previousElementSibling?.textContent.trim())).replace(/\s+/g, " "), "Workshop management");
assert.match(await page.textContent("#wsBody"), /Open or unpaid/);
assert.match(await page.textContent("#wsBody"), /Received/);

await page.click('[data-ws="customers"]');
assert.equal((await page.locator('#wsTabs [data-ws="customers"]').textContent()).trim(), "Customers");
await page.click('[data-ws-act="new"]');
assert.match(await page.textContent("#wsBody"), /Name/);
assert.match(await page.textContent("#wsBody"), /Phone/);
assert.match(await page.textContent("#wsBody"), /Save customer/);
await page.click('[data-ws-act="cancel"]');

await page.click('[data-ws="parts"]');
assert.equal((await page.locator('#wsTabs [data-ws="parts"]').textContent()).trim(), "Parts inventory");
await page.click('[data-ws-act="new"]');
assert.match(await page.textContent("#wsBody"), /Part name/);
assert.match(await page.textContent("#wsBody"), /Minimum stock/);
assert.match(await page.textContent("#wsBody"), /Purchase price/);
assert.match(await page.textContent("#wsBody"), /Save part/);
await page.click('[data-ws-act="cancel"]');

await page.click('[data-ws="reports"]');
assert.equal((await page.locator('#wsTabs [data-ws="reports"]').textContent()).trim(), "Financial reports");
assert.match(await page.textContent("#wsBody"), /Total sales/);
assert.match(await page.textContent("#wsBody"), /Payments received/);
assert.match(await page.textContent("#wsBody"), /Outstanding balance/);
assert.match(await page.textContent("#wsBody"), /Gross profit/);

await page.click('[data-ws="orders"]');
await page.locator('#wsBody [data-ws-act="open"]').first().click();
assert.match(await page.textContent("#wsBody"), /Description/);
assert.match(await page.textContent("#wsBody"), /Unit price/);
assert.match(await page.textContent("#wsBody"), /Add line/);
assert.match(await page.textContent("#wsBody"), /Save status/);
await page.locator('#wsBody [data-ws-act="invoice"]').first().click();
assert.match(await page.textContent(".invoice"), /Invoice #/);
assert.match(await page.textContent(".invoice"), /Total due:/);
assert.match(await page.textContent(".invoice"), /Print \/ Save PDF/);
await page.click('[data-inv="close"]');
step("workshop navigation, customer/parts forms, financial reports, work-order details and invoice are localized in English");

// Garage workflows must translate labels and hints without changing stored service-type values.
await tab("garage");
assert.equal((await page.locator("#garage .section-head h2").textContent()).trim(), "My Vehicles");
await page.click("#addVehicleBtn");
const vehicleFormCopy = await page.textContent("#vehicleForm");
for (const label of ["Make", "Model", "Model year", "Engine code", "Registration / ID", "Current odometer", "Workshop customer (optional)", "Save Vehicle", "Cancel"]) {
  assert.ok(vehicleFormCopy.includes(label), "vehicle form is missing English label: " + label);
}
assert.equal(await page.inputValue('#vehicleForm [name="make"]'), "");
assert.equal(await page.locator('#vehicleForm [name="make"]').getAttribute("placeholder"), "e.g. BMW");
await page.click('[data-cancel="vehicleForm"]');
step("vehicle registration form and placeholders are localized in English");

await tab("service");
assert.equal((await page.locator("#service .section-head h2").textContent()).trim(), "Service & Repair History");
await page.click("#addServiceBtn");
const serviceFormCopy = await page.textContent("#serviceForm");
for (const label of ["Vehicle", "Date", "Service type", "Odometer", "Cost (your chosen currency)", "Work performed", "Save Record", "Cancel"]) {
  assert.ok(serviceFormCopy.includes(label), "service form is missing English label: " + label);
}
assert.deepEqual(await page.locator('#serviceForm [name="type"] option').allTextContents(), [
  "Oil change", "Scheduled maintenance", "Repair", "Technical inspection", "Parts replacement", "Other"
]);
assert.equal(await page.locator('#serviceForm [name="type"] option[value="تعویض روغن"]').count(), 1,
  "service type storage key must remain stable when its visible label is translated");
await page.click('[data-cancel="serviceForm"]');
step("service form and operation types are localized without changing stored type keys");

await tab("reminders");
assert.equal((await page.locator("#reminders .section-head h2").textContent()).trim(), "Reminders");
await page.click("#addReminderBtn");
const reminderFormCopy = await page.textContent("#reminderForm");
for (const label of ["Vehicle", "Title", "Due date", "Due odometer", "Save Reminder", "Cancel"]) {
  assert.ok(reminderFormCopy.includes(label), "reminder form is missing English label: " + label);
}
assert.equal(await page.locator('#reminderForm [name="title"]').getAttribute("placeholder"), "e.g. Oil change");
await page.click('[data-cancel="reminderForm"]');
step("reminder form and example text are localized in English");

await tab("inspection");
assert.equal((await page.locator("#inspection .section-head h2").textContent()).trim(), "Vehicle Condition Inspection");
await page.click("#addInspectionBtn");
const inspectionFormCopy = await page.textContent("#inspectionForm");
for (const label of ["Vehicle", "Inspection date", "Vehicle odometer", "Braking system", "Tires & tread", "Lights & signals", "Fluids & oils", "Leaks", "Battery & connections", "Steering & suspension", "Safety equipment & visibility", "Inspection notes", "Save Inspection", "Cancel"]) {
  assert.ok(inspectionFormCopy.includes(label), "inspection form is missing English label: " + label);
}
assert.deepEqual(await page.locator('#inspectionForm [name="brakes"] option').allTextContents(), [
  "Not checked", "Good", "Monitor", "Action required"
]);
assert.match(await page.locator("#inspection > p.muted").textContent(), /does not certify component health/);
await page.selectOption('#inspectionForm [name="vehicleId"]', vehicleId);
await page.fill('#inspectionForm [name="date"]', "2026-03-22");
await page.fill('#inspectionForm [name="odometer"]', "42000");
await page.selectOption('#inspectionForm [name="brakes"]', "repair");
await page.selectOption('#inspectionForm [name="tires"]', "good");
await page.fill('#inspectionForm [name="notes"]', "Brake pad wear observed");
await submit("#inspectionForm");
assert.match(await page.textContent("#inspectionList"), /Brakes: Action required/);
assert.match(await page.textContent("#inspectionList"), /Tires and tread: Good/);
assert.match(await page.textContent("#inspectionList"), /Brake pad wear observed/);
step("inspection form, safety notice, saved statuses and inspection history are localized in English");

await tab("fuel");
assert.equal((await page.locator("#fuel .section-head h2").textContent()).trim(), "Fuel & Consumption");
await page.click("#addFuelBtn");
const fuelFormCopy = await page.textContent("#fuelForm");
for (const label of ["Vehicle", "Date", "Odometer at refuelling", "Litres", "Cost", "Full tank (used for consumption calculation)", "Save", "Cancel"]) {
  assert.ok(fuelFormCopy.includes(label), "fuel form is missing English label: " + label);
}
assert.equal(await page.locator('#fuelForm [name="full"]').isChecked(), true);
await page.click('[data-cancel="fuelForm"]');
step("fuel log form and full-tank calculation hint are localized in English");



await page.click("#language");
assert.equal(await page.locator("html").getAttribute("lang"), "fa");
assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
step("language switch updates document locale, direction and dashboard copy");

// The same forms and the newly saved inspection must return to Persian/RTL cleanly.
await tab("garage");
assert.equal((await page.locator("#garage .section-head h2").textContent()).trim(), "خودروهای من");
await page.click("#addVehicleBtn");
assert.match(await page.textContent("#vehicleForm"), /برند/);
assert.match(await page.textContent("#vehicleForm"), /ذخیره خودرو/);
assert.equal(await page.locator('#vehicleForm [name="make"]').getAttribute("placeholder"), "مثلاً BMW");
await page.click('[data-cancel="vehicleForm"]');

await tab("service");
await page.click("#addServiceBtn");
assert.match(await page.textContent("#serviceForm"), /نوع عملیات/);
assert.equal(await page.locator('#serviceForm [name="type"] option[value="تعویض روغن"]').textContent(), "تعویض روغن");
await page.click('[data-cancel="serviceForm"]');

await tab("reminders");
await page.click("#addReminderBtn");
assert.match(await page.textContent("#reminderForm"), /تاریخ سررسید/);
assert.equal(await page.locator('#reminderForm [name="title"]').getAttribute("placeholder"), "مثلاً تعویض روغن");
await page.click('[data-cancel="reminderForm"]');

await tab("inspection");
assert.match(await page.textContent("#inspectionList"), /ترمزها: نیازمند اقدام/);
assert.match(await page.textContent("#inspectionList"), /لاستیک‌ها: سالم/);
await page.click("#addInspectionBtn");
assert.match(await page.textContent("#inspectionForm"), /سیستم ترمز/);
assert.equal(await page.locator('#inspectionForm [name="brakes"] option[value="repair"]').textContent(), "نیازمند اقدام");
await page.click('[data-cancel="inspectionForm"]');

await tab("fuel");
await page.click("#addFuelBtn");
assert.match(await page.textContent("#fuelForm"), /کیلومتر هنگام سوخت‌گیری/);
assert.match(await page.textContent("#fuelForm"), /باک کامل پر شد/);
await page.click('[data-cancel="fuelForm"]');
step("garage, service, reminder, inspection and fuel forms return to Persian/RTL; saved user notes remain unchanged");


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

const pageIds = await page.locator(".side .tab").evaluateAll(tabs => tabs.map(t => t.dataset.tab));
for (const width of [360, 390, 768, 1440]) {
  await page.setViewportSize({ width, height: width < 600 ? 800 : 900 });
  for (const id of pageIds) {
    await page.evaluate(i => window.SJUI.go(i), id);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 1, `page ${id} overflows by ${overflow}px at ${width}px`);
  }
  await page.evaluate(() => window.SJUI.go("dashboard"));
  if (width === 360 || width === 390) {
    await page.screenshot({ path: path.join(evidenceDir, `dashboard-mobile-${width}.png`), fullPage: false });
  }
}
step("every page fits 360px, 390px, 768px and 1440px viewports");

/* Design quality floor: touch targets, accessible names, text size and WCAG AA contrast, in both themes. */
function qualityFindings() {
  const parse = v => { const m = v.match(/[\d.]+/g).map(Number); return { c: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 } };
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
  for (const id of await page.locator(".side .tab").evaluateAll(tabs => tabs.map(t => t.dataset.tab))) {
    await page.evaluate(i => window.SJUI.go(i), id);
    issues.push(...(await page.evaluate(qualityFindings)).map(f => `${theme}/${id}: ${f}`));
  }
  assert.deepEqual([...new Set(issues)], [], "design quality floor");
}
step("touch targets, labels, text size and contrast pass in both themes");

await page.evaluate(() => window.SJUI.go("garage"));
await page.locator("[data-delete-vehicle]").first().click();
const afterVehicleDelete = await stored();
assert.equal(afterVehicleDelete.vehicles.length, 0);
assert.equal(afterVehicleDelete.services.length, 0);
assert.equal(afterVehicleDelete.reminders.length, 0);
assert.equal(afterVehicleDelete.fuel.length, 0);
assert.equal(afterVehicleDelete.inspections.length, 0, "vehicle deletion removes linked inspection records");
assert.equal(afterVehicleDelete.orders.length, 1, "workshop financial history must be preserved");
assert.ok(afterVehicleDelete.diagnostics.length >= 3, "diagnostic history must be preserved");
step("vehicle deletion removes linked maintenance records but preserves workshop and diagnostic history");

assert.deepEqual(problems, []);
await browser.close();
server.close();
