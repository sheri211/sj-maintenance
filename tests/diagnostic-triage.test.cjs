const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../app/sj-diagnostic-triage.js"), "utf8");
function load() {
  const window = {};
  vm.runInNewContext(source, { window, String, Map, Array, Boolean, Object, RegExp });
  return window.SJDiagnosticTriage;
}
test("prioritizes engine oil pressure and over-temperature safety codes", () => {
  const result = load().assess("قرائت خطا P0700 و P0524 و P0217", []);
  assert.deepEqual(Array.from(result, x => x.code), ["P0524", "P0217", "P0700"]);
  assert.equal(result[0].severity, "stop");
  assert.equal(result[0].historical, false);
});
test("marks codes from saved diagnostic sessions as historical", () => {
  const result = load().assess("", [{ startedAt: "2026-12-20T10:00:00Z", dtcCodes: ["P0524", "P0562"] }]);
  assert.equal(result.length, 2);
  assert.ok(result.every(x => x.historical));
  assert.equal(result[0].capturedAt, "2026-12-20T10:00:00Z");
});
test("a code typed by the user is not incorrectly downgraded by an older session", () => {
  const result = load().assess("P0524", [{ startedAt: "2026-12-20", dtcCodes: ["P0524"] }]);
  assert.equal(result[0].historical, false);
});
test("does not invent a diagnosis for unsupported codes or arbitrary text", () => {
  assert.equal(load().assess("P0301 U0100 no codes", []).length, 0);
});

const aiSource = fs.readFileSync(require("node:path").join(__dirname, "../app/sj-ai.js"), "utf8");
test("historical safety triage is treated as answer evidence", () => {
  assert.match(
    aiSource,
    /else if\\(!a\\.codes\\.length&&!\\(a\\.technicalEvidence\\|\\|\\[\\]\\)\\.length&&!\\(a\\.diagnosticTriage\\|\\|\\[\\]\\)\\.length\\)/
  );
});
