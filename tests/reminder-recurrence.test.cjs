const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../app/sj-reminders.js"), "utf8");
function load() { const window = {}; vm.runInNewContext(source, { window, Number, Date, String, Object, RegExp }); return window.SJReminders; }
test("accepts day-only, kilometre-only and combined user-defined intervals", () => {
  assert.deepEqual({ ...load().normalizeIntervals("180", "") }, { intervalDays: 180, intervalKm: 0 });
  assert.deepEqual({ ...load().normalizeIntervals("", "10000") }, { intervalDays: 0, intervalKm: 10000 });
  assert.deepEqual({ ...load().normalizeIntervals("365", "15000") }, { intervalDays: 365, intervalKm: 15000 });
});
test("rejects decimals, negative values and intervals above the documented bounds", () => {
  for (const [days, km] of [["1.5", ""], ["-1", ""], ["3651", ""], ["", "1000001"], ["", "2.5"]]) assert.throws(() => load().normalizeIntervals(days, km));
});
test("creates the next occurrence from completion date and latest odometer", () => {
  const next = load().createNext({ id: "source-1", vehicleId: "car-1", title: "Oil service", intervalDays: 180, intervalKm: 10000 }, { id: "next-1", today: "2026-12-29", currentOdometer: 41000 });
  assert.deepEqual({ ...next }, { id: "next-1", vehicleId: "car-1", title: "Oil service", dueDate: "2027-06-27", dueKm: "51000", intervalDays: 180, intervalKm: 10000, done: false, parentReminderId: "source-1" });
});
test("supports either interval independently and never invents the missing dimension", () => {
  const api = load();
  const byDate = api.createNext({ id: "a", vehicleId: "v", title: "Inspection", intervalDays: 30, intervalKm: 0 }, { id: "b", today: "2026-12-29", currentOdometer: 0 });
  assert.equal(byDate.dueDate, "2027-01-28"); assert.equal(byDate.dueKm, "");
  const byDistance = api.createNext({ id: "a", vehicleId: "v", title: "Oil", intervalDays: 0, intervalKm: 5000 }, { id: "c", today: "invalid", currentOdometer: 40000 });
  assert.equal(byDistance.dueDate, ""); assert.equal(byDistance.dueKm, "45000");
});
test("does not create a next reminder without recurrence and rejects invalid dates or odometers", () => {
  const api = load();
  assert.equal(api.createNext({ id: "a", vehicleId: "v", title: "One-off" }, { id: "b", today: "2026-12-29", currentOdometer: 1000 }), null);
  assert.throws(() => api.createNext({ id: "a", vehicleId: "v", title: "Date", intervalDays: 2 }, { id: "b", today: "2026-02-30", currentOdometer: 1000 }));
  assert.throws(() => api.createNext({ id: "a", vehicleId: "v", title: "Distance", intervalKm: 1000 }, { id: "b", today: "2026-12-29", currentOdometer: 0 }));
});
