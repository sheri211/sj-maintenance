const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { isLocalOllamaModel, hasInstalledLocalModel } = require("../desktop/local-ai-policy");

const source = fs.readFileSync(require("node:path").join(__dirname, "../app/sj-local-ai.js"), "utf8");

function loadApi(fetchImpl, desktop = null) {
  const window = {};
  if (desktop) window.SJDesktopAI = desktop;
  const context = vm.createContext({
    window, fetch: fetchImpl, URL, AbortController, setTimeout, clearTimeout,
    console
  });
  vm.runInContext(source, context, { filename: "sj-local-ai.js" });
  return window.SJLocalAI;
}

test("discovers locally installed Ollama models", async () => {
  const calls = [];
  const api = loadApi(async (url, init) => {
    calls.push({ url: String(url), init });
    return { ok: true, json: async () => ({ models: [{ name: "qwen3.5:4b", size: 1234 }, { name: "gemma4:cloud", size: 9876 }] }) };
  });
  const models = await api.listModels();
  assert.equal(models.length, 1);
  assert.equal(models[0].name, "qwen3.5:4b");
  assert.equal(models.some(model => model.name.includes(":cloud")), false);
  assert.equal(calls[0].url, "http://127.0.0.1:11434/api/tags");
});

test("sends grounded context only to the loopback Ollama chat endpoint", async () => {
  const calls = [];
  const api = loadApi(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/api/tags")) {
      return { ok: true, json: async () => ({ models: [{ name: "qwen3.5:4b" }] }) };
    }
    return { ok: true, json: async () => ({ model: "qwen3.5:4b", message: { content: "ابتدا فشار روغن را طبق روش ایمن بررسی کن." } }) };
  });
  const result = await api.chat({
    model: "qwen3.5:4b",
    question: "چراغ روغن روشن شده",
    language: "fa",
    vehicle: {
      make: "MVM", model: "315", year: "1392", modelYear: "2013", engine: "SQR477F",
      generation: "Gen 1", platformCode: "PLAT-315", engineCode: "SQR477F",
      transmission: "Manual", transmissionCode: "MT-TEST", trim: "Luxury",
      market: "IR", drivetrain: "FWD", bodyStyle: "hatchback", ecuModule: "ECM", vinWmi: "X9F", km: "120000",
      vin: "VIN_MUST_NOT_LEAVE", plate: "PLATE_MUST_NOT_LEAVE",
      owner: "OWNER_MUST_NOT_LEAVE",
      services: [{ type: "تعویض روغن", date: "2026-01-01", km: "115000", note: "PRIVATE_NOTE" }],
      inspections: [{
        date:"2026-12-20",km:"119000",
        checks:[{item:"ترمزها",status:"repair"},{item:"لاستیک‌ها",status:"good"}],
        notes:"INSPECTION_NOTE_MUST_NOT_LEAVE",owner:"INSPECTION_OWNER_MUST_NOT_LEAVE"
      }]
    },
    knowledge: [{
      id: "oil-light", title: "چراغ فشار روغن", level: "stop",
      causes: ["کمبود روغن"], checks: ["موتور را خاموش کن"],
      advice: "تا مشخص شدن علت موتور را روشن نکن.",
      source: "SJ KB", verification: "general guidance",
      provenance: {
        publisher: "SJ Maintenance editorial knowledge base",
        revision: "2026.12",
        market_scope: "general; market unspecified",
        vehicle_fitment: "not vehicle-specific",
        verification_state: "editorial-general-not-OEM"
      },
      technical_record: {
        record_type: "torque_spec",
        applicability: { make: "Test", model: "Fixture", market: "DE", fitment_status: "exact_oem" },
        data: { fastener_location: "TEST FIXTURE ONLY", torque_nm: 10 }
      }
    }],
    diagnosticCodes: [{
      code: "P0301", title: "Cylinder 1 misfire", system: "powertrain",
      generic: true, description: "Misfire detected in cylinder 1",
      causes: ["Ignition fault"], symptoms: ["Rough running"],
      source: "OBDex · CC0-1.0", verification: "Generic OBD-II reference"
    }],
    diagnosticSessions: [{
      startedAt:"2026-12-28T10:00:00.000Z",endedAt:"2026-12-28T10:01:00.000Z",
      status:"completed",dtcCodes:["P0301"],
      freezeFrame:[{capturedAt:"2026-12-28T10:00:15.000Z",summary:"RPM: 850 rpm"}],
      liveSamples:[{capturedAt:"2026-12-28T10:00:20.000Z",values:{rpm:850,speed:0,voltage:13.8}}],
      raw:"RAW_MUST_NOT_LEAVE",owner:"OWNER_MUST_NOT_LEAVE"
    }],
    history: []
  });
  assert.equal(result.provider, "ollama-local");
  assert.match(result.reply, /فشار روغن/);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, "http://127.0.0.1:11434/api/chat");
  const body = JSON.parse(calls[1].init.body);
  const joined = body.messages.map(message => message.content).join("\n");
  assert.match(joined, /MVM/);
  assert.match(joined, /modelYear/);
  assert.match(joined, /2013/);
  assert.match(joined, /Gen 1/);
  assert.match(joined, /PLAT-315/);
  assert.match(joined, /SQR477F/);
  assert.match(joined, /MT-TEST/);
  assert.match(joined, /"ecuModule":"ECM"/);
  assert.match(joined, /"vinWmi":"X9F"/);
  assert.match(joined, /تعویض روغن/);
  assert.match(joined, /recent_inspection_records/);
  assert.match(joined, /ترمزها/);
  assert.match(joined, /repair/);
  assert.match(joined, /user-recorded checklist states/);
  assert.match(joined, /Vehicle profile fields are user-entered or imported and are not independently OEM-verified/);
  assert.doesNotMatch(joined, /Only the fields shown are confirmed by the local vehicle profile/);
  assert.match(joined, /editorial-general-not-OEM/);
  assert.match(joined, /general; market unspecified/);
  assert.match(joined, /not vehicle-specific/);
  assert.match(joined, /technical_record/);
  assert.match(joined, /TEST FIXTURE ONLY/);
  assert.match(joined, /torque_nm/);
  assert.match(joined, /recent_inspection_records/);
  assert.ok(result.evidence.some(item => item.id === "inspection-record-1" && item.source === "Local vehicle inspection history"));
  assert.doesNotMatch(joined, /INSPECTION_NOTE_MUST_NOT_LEAVE|INSPECTION_OWNER_MUST_NOT_LEAVE/);
  assert.match(joined, /P0301/);
  assert.match(joined, /Misfire detected in cylinder 1/);
  assert.match(joined, /recorded_diagnostic_sessions/);
  assert.match(joined, /RPM: 850 rpm/);
  assert.match(joined, /Historical records for the selected vehicle/);
  assert.ok(result.evidence.some(item =>
    item.id === "oil-light" &&
    item.provenance?.verification_state === "editorial-general-not-OEM" &&
    item.provenance?.vehicle_fitment === "not vehicle-specific" &&
    item.technical_record?.data?.torque_nm === 10
  ));
  assert.ok(result.evidence.some(item => item.id === "inspection-record-1"));
  assert.doesNotMatch(joined, /VIN_MUST_NOT_LEAVE|PLATE_MUST_NOT_LEAVE|OWNER_MUST_NOT_LEAVE|PRIVATE_NOTE|RAW_MUST_NOT_LEAVE/);
});

test("refuses a model that is not installed locally", async () => {
  let chatRequested = false;
  const api = loadApi(async url => ({
    ok: true,
    json: async () => {
      if (String(url).endsWith("/api/chat")) chatRequested = true;
      return { models: [{ name: "other-model" }] };
    }
  }));
  await assert.rejects(() => api.chat({ model: "missing-model", question: "test" }), /نصب نیست/);
  assert.equal(chatRequested, false);
});

test("uses the restricted desktop IPC bridge when available", async () => {
  const calls = [];
  const desktop = {
    models: async () => ({ models: [{ name: "desktop-model" }] }),
    chat: async payload => {
      calls.push(payload);
      return { message: { content: "Local desktop response" }, model: payload.model };
    }
  };
  const api = loadApi(async () => { throw new Error("browser fetch must not be used by desktop bridge"); }, desktop);
  const models = await api.listModels();
  assert.equal(models[0].name, "desktop-model");
  const result = await api.chat({ model: "desktop-model", question: "Explain this symptom", vehicle: null, knowledge: [], history: [] });
  assert.equal(result.reply, "Local desktop response");
  assert.equal(calls.length, 1);
});

test("reports unavailable Ollama instead of fabricating a response", async () => {
  const api = loadApi(async () => { throw new Error("connection refused"); });
  await assert.rejects(() => api.listModels(), /connection refused/);
});

test("Electron main-process policy rejects cloud and remote Ollama models", () => {
  const available = [
    { name: "qwen3.5:4b" },
    { name: "gemma4:cloud" },
    { name: "llama3.2:latest", remote_host: "ollama.com" },
    { model: "mistral:7b" },
    { name: "" },
    null
  ];
  assert.equal(available.filter(isLocalOllamaModel).length, 2);
  assert.equal(hasInstalledLocalModel(available, "qwen3.5:4b"), true);
  assert.equal(hasInstalledLocalModel(available, "gemma4:cloud"), false);
  assert.equal(hasInstalledLocalModel(available, "llama3.2:latest"), false);
  assert.equal(hasInstalledLocalModel(available, "missing-model"), false);
  assert.equal(hasInstalledLocalModel(available, ""), false);
});

test("excludes malformed WMI and full VIN from local vehicle context", async () => {
  const calls = [];
  const api = loadApi(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/api/tags")) {
      return { ok: true, json: async () => ({ models: [{ name: "qwen3.5:4b" }] }) };
    }
    return { ok: true, json: async () => ({ message: { content: "Local response" } }) };
  });

  await api.chat({
    model: "qwen3.5:4b",
    question: "vehicle fitment check",
    vehicle: {
      make: "MVM",
      model: "315",
      ecuModule: "ECM",
      vinWmi: "X9F-PRIVATE-SUFFIX",
      vin: "FULL_VIN_MUST_NOT_LEAVE",
      plate: "PLATE_MUST_NOT_LEAVE"
    },
    knowledge: [],
    diagnosticCodes: [],
    diagnosticSessions: [],
    history: []
  });

  const chatCall = calls.find(call => call.url.endsWith("/api/chat"));
  assert.ok(chatCall, "local chat request must be issued");
  const payload = JSON.parse(chatCall.init.body);
  const joined = payload.messages.map(message => message.content).join("\\n");
  assert.match(joined, /"ecuModule":"ECM"/);
  assert.doesNotMatch(joined, /X9F-PRIVATE-SUFFIX|FULL_VIN_MUST_NOT_LEAVE|PLATE_MUST_NOT_LEAVE/);
});

test("ignores malformed optional context entries instead of crashing the local assistant", async () => {
  const calls = [];
  const api = loadApi(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/api/tags")) return { ok: true, json: async () => ({ models: [{ name: "qwen3.5:4b" }] }) };
    return { ok: true, json: async () => ({ message: { content: "Safe response" } }) };
  });

  const result = await api.chat({
    model: "qwen3.5:4b",
    question: "Check this vehicle",
    vehicle: null,
    knowledge: [null, "invalid", [], { id: "valid", title: "Valid context", source: "SJ test" }],
    externalSources: [null, "invalid", [], { provider: "Test provider", content: { value: "unverified" } }],
    diagnosticCodes: [null, "invalid", [], { code: "P0301", title: "Misfire" }],
    diagnosticSessions: [null, "invalid", []],
    history: [null, "invalid", [], { role: "user", content: "Previous question" }]
  });

  assert.equal(result.reply, "Safe response");
  assert.equal(calls.length, 2);
  assert.ok(result.evidence.some(item => item.id === "valid"));
  assert.ok(result.evidence.some(item => item.id === "external-api-1"));
  assert.ok(result.evidence.some(item => item.id === "P0301"));
  const payload = JSON.parse(calls[1].init.body);
  const joined = payload.messages.map(message => message.content).join("\n");
  assert.match(joined, /Valid context/);
  assert.match(joined, /Test provider/);
  assert.match(joined, /P0301/);
  assert.match(joined, /Previous question/);
});

test("ignores malformed diagnostic session and nested sample entries", async () => {
  const calls = [];
  const api = loadApi(async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/api/tags")) return { ok: true, json: async () => ({ models: [{ name: "qwen3.5:4b" }] }) };
    return { ok: true, json: async () => ({ message: { content: "Diagnostic context safely filtered" } }) };
  });

  const result = await api.chat({
    model: "qwen3.5:4b",
    question: "Review the stored diagnostic session",
    vehicle: null,
    knowledge: [],
    diagnosticCodes: [],
    diagnosticSessions: [
      null,
      "invalid session",
      [],
      {
        status: "completed",
        dtcCodes: ["P0301", null, "not-a-code"],
        freezeFrame: [null, "invalid", [], { capturedAt: "2026-12-31T10:00:00Z", summary: "Stored sample" }],
        liveSamples: [null, "invalid", [], { capturedAt: "2026-12-31T10:00:01Z", values: { rpm: 850, speed: 0 } }]
      }
    ],
    history: []
  });

  assert.equal(result.reply, "Diagnostic context safely filtered");
  assert.equal(calls.length, 2);
  assert.ok(result.evidence.some(item => item.id === "diagnostic-session-1"));
  const payload = JSON.parse(calls[1].init.body);
  const joined = payload.messages.map(message => message.content).join("\\n");
  assert.match(joined, /Stored sample/);
  assert.match(joined, /850/);
  assert.doesNotMatch(joined, /invalid session|not-a-code/);
});
