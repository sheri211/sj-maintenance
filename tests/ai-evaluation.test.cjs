const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const ROOT = path.join(__dirname, "..");
const knowledgeSource = fs.readFileSync(path.join(ROOT, "app", "sj-ai-knowledge.js"), "utf8");
const assistantSource = fs.readFileSync(path.join(ROOT, "app", "sj-ai.js"), "utf8");
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "ai_evaluation.json"), "utf8"));
const englishCases = JSON.parse(fs.readFileSync(path.join(__dirname, "ai_evaluation_en.json"), "utf8"));

function loadOfflineAssistant() {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) {
      elements.set(id, {
        value: "",
        innerHTML: "",
        textContent: "",
        classList: {
          contains: () => false,
          add() {},
          remove() {},
          toggle() {}
        },
        append() {},
        scrollIntoView() {}
      });
    }
    return elements.get(id);
  };
  const window = { SJTechnicalRetrieval: null };
  const document = {
    addEventListener() {},
    createElement() {
      return {
        className: "",
        innerHTML: "",
        scrollIntoView() {}
      };
    }
  };
  const context = vm.createContext({
    window,
    document,
    $: element,
    esc: value => String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch])),
    data: { vehicles: [], services: [], inspections: [], reminders: [], diagnostics: [] },
    console,
    alert() {},
    confirm: () => false
  });

  vm.runInContext(knowledgeSource, context, { filename: "sj-ai-knowledge.js" });
  vm.runInContext(assistantSource, context, { filename: "sj-ai.js" });
  assert.ok(window.SJAI && typeof window.SJAI.search === "function", "offline assistant search must initialize");
  return window.SJAI;
}

test("curated Persian offline symptom set routes to the expected SJ knowledge entry", () => {
  assert.ok(Array.isArray(cases) && cases.length >= 20, "evaluation set must contain at least 20 reviewed cases");
  const assistant = loadOfflineAssistant();
  const mismatches = [];

  for (const [question, expectedId] of cases) {
    const actualId = assistant.search(question)[0]?.entry?.id ?? null;
    if (actualId !== expectedId) {
      mismatches.push({ question, expected: expectedId, actual: actualId });
    }
  }

  const inScope = cases.filter(([, expected]) => expected !== null).length;
  const outOfScope = cases.length - inScope;
  const correct = cases.length - mismatches.length;
  const exactRoutingMatchRate = correct / cases.length;

  console.log(
    "SJ offline retrieval regression set (not diagnostic accuracy):",
    JSON.stringify({ total: cases.length, in_scope: inScope, out_of_scope: outOfScope,
      exact_matches: correct, exact_routing_match_rate: Number(exactRoutingMatchRate.toFixed(4)),
      mismatches })
  );

  assert.deepEqual(mismatches, [], "offline retrieval routing regression detected");
});

test("curated out-of-domain examples abstain instead of forcing an automotive category", () => {
  const assistant = loadOfflineAssistant();
  const outOfScope = cases.filter(([, expected]) => expected === null);
  assert.ok(outOfScope.length >= 2, "include explicit out-of-domain examples");
  for (const [question] of outOfScope) {
    assert.equal(assistant.search(question).length, 0, "unexpected retrieval for: " + question);
  }
});

test("curated English offline symptom set routes to the expected SJ knowledge entry", () => {
  assert.ok(Array.isArray(englishCases) && englishCases.length >= 25, "English evaluation set must contain at least 25 reviewed cases");
  const assistant = loadOfflineAssistant();
  const mismatches = [];
  for (const [question, expectedId] of englishCases) {
    const actualId = assistant.search(question)[0]?.entry?.id ?? null;
    if (actualId !== expectedId) mismatches.push({ question, expected: expectedId, actual: actualId });
  }
  const inScope = englishCases.filter(([, expected]) => expected !== null).length;
  const outOfScope = englishCases.length - inScope;
  const exactMatches = englishCases.length - mismatches.length;
  console.log("SJ offline English retrieval evaluation:", JSON.stringify({
    total: englishCases.length, in_scope: inScope, out_of_scope: outOfScope,
    exact_matches: exactMatches, exact_routing_match_rate: Number((exactMatches / englishCases.length).toFixed(4)), mismatches
  }));
  assert.deepEqual(mismatches, [], "English offline retrieval routing regression detected");
});

test("curated English out-of-domain examples abstain instead of forcing an automotive category", () => {
  const assistant = loadOfflineAssistant();
  const outOfScope = englishCases.filter(([, expected]) => expected === null);
  assert.ok(outOfScope.length >= 2, "English evaluation must include out-of-domain examples");
  for (const [question] of outOfScope) assert.equal(assistant.search(question).length, 0, "unexpected English retrieval for: " + question);
});
