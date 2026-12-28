/* SJ Local Automotive AI — Ollama loopback provider.
 * The desktop bridge talks only to 127.0.0.1. The PWA fallback uses the same loopback API.
 * No cloud fallback is performed by this module.
 */
(() => {
  "use strict";
  const BASE = "http://127.0.0.1:11434";
  const MAX_HISTORY = 6;
  const MAX_TEXT = 12000;

  function cleanText(value, limit = 1600) {
    return String(value == null ? "" : value).slice(0, limit);
  }

  function safeKnowledgeProvenance(item) {
    const raw = item && item.provenance && typeof item.provenance === "object" && !Array.isArray(item.provenance)
      ? item.provenance
      : {};
    return {
      publisher: cleanText(raw.publisher || item.source || "SJ curated general automotive guidance", 160),
      revision: cleanText(raw.revision || "unknown", 80),
      market_scope: cleanText(raw.market_scope || "unspecified", 120),
      vehicle_fitment: cleanText(raw.vehicle_fitment || "not vehicle-specific", 120),
      verification_state: cleanText(raw.verification_state || item.verification || "not OEM-verified", 120)
    };
  }

  function safeVehicle(vehicle) {
    if (!vehicle || typeof vehicle !== "object") return null;
    // Explicit allowlist: never send VIN, plate, owner identity, address or customer details.
    const keys = ["make", "model", "year", "engine", "transmission", "trim", "market", "km"];
    const out = {};
    for (const key of keys) {
      if (vehicle[key] !== undefined && vehicle[key] !== null && String(vehicle[key]).trim()) {
        out[key] = cleanText(vehicle[key], 120);
      }
    }
    if (Array.isArray(vehicle.services)) {
      out.recent_service_records = vehicle.services.slice(0, 6).filter(item => item && typeof item === "object").map(item => ({
        type: cleanText(item.type, 100), date: cleanText(item.date, 32), odometer_km: cleanText(item.km, 32)
      }));
    }
    const inspectionStates = new Set(["not_checked", "good", "monitor", "repair"]);
    if (Array.isArray(vehicle.inspections)) {
      out.recent_inspection_records = vehicle.inspections.slice(0, 3).filter(item => item && typeof item === "object").map(item => ({
        date: cleanText(item.date, 32),
        odometer_km: cleanText(item.km, 32),
        checks: (Array.isArray(item.checks) ? item.checks : []).slice(0, 8)
          .filter(check => check && typeof check === "object" && inspectionStates.has(check.status))
          .map(check => ({ item: cleanText(check.item, 100), status: check.status }))
          .filter(check => check.item)
      }));
    }
    return Object.keys(out).length ? out : null;
  }

  async function localRequest(path, init = {}) {
    const url = new URL(path, BASE);
    if (url.origin !== BASE || !url.pathname.startsWith("/api/")) {
      throw new Error("درخواست فقط به سرویس محلی Ollama مجاز است.");
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(url.href, {
        ...init,
        signal: controller.signal,
        headers: { Accept: "application/json", ...(init.headers || {}) },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("Ollama پاسخ معتبر نداد (HTTP " + response.status + ").");
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function listModels() {
    let payload;
    if (window.SJDesktopAI && typeof window.SJDesktopAI.models === "function") {
      payload = await window.SJDesktopAI.models();
    } else {
      payload = await localRequest("/api/tags");
    }
    const rows = Array.isArray(payload && payload.models) ? payload.models : [];
    return rows.filter(row => {
      const name = String(row.name || row.model || "");
      // Ollama cloud models are not accepted in the local-only provider.
      return name && !/:cloud(?:$|:)/i.test(name) && !row.remote_host;
    }).map(row => ({
      name: cleanText(row.name || row.model, 160),
      size: Number(row.size || 0),
      modifiedAt: cleanText(row.modified_at || "", 80)
    })).filter(row => row.name);
  }

  function safeDiagnosticSessions(sessions) {
    const keys=["rpm","speed","coolant","load","map","intakeAir","throttle","voltage"];
    const bounds={rpm:[0,8000],speed:[0,260],coolant:[-40,215],load:[0,100],map:[0,255],intakeAir:[-40,215],throttle:[0,100],voltage:[0,20]};
    const pattern=/^[PBCU][0-3][0-9A-F]{3}$/;
    return (Array.isArray(sessions)?sessions:[]).slice(-3).filter(x=>x&&typeof x==="object").map(x=>({
      startedAt:cleanText(x.startedAt,40),endedAt:cleanText(x.endedAt,40),
      status:["running","completed","stopped","failed","sample_limit"].includes(x.status)?x.status:"unknown",
      dtcCodes:(Array.isArray(x.dtcCodes)?x.dtcCodes:[]).filter(code=>typeof code==="string"&&pattern.test(code)).slice(0,8),
      freezeFrame:(Array.isArray(x.freezeFrame)?x.freezeFrame:[]).slice(-1).map(f=>({capturedAt:cleanText(f.capturedAt,40),summary:cleanText(f.summary,1200)})),
      liveSamples:(Array.isArray(x.liveSamples)?x.liveSamples:[]).slice(-5).map(sample=>{
        const values={};
        for(const key of keys){const value=sample&&sample.values&&sample.values[key];if(typeof value==="number"&&Number.isFinite(value)&&value>=bounds[key][0]&&value<=bounds[key][1])values[key]=value;}
        return {capturedAt:cleanText(sample&&sample.capturedAt,40),values};
      }).filter(sample=>Object.keys(sample.values).length)
    }));
  }

  function buildMessages(input) {
    const language = input.language === "en" ? "English" : "Persian";
    const vehicle = safeVehicle(input.vehicle);
    const diagnosticCodes = (Array.isArray(input.diagnosticCodes) ? input.diagnosticCodes : []).slice(0, 6).map(item => ({
      code: cleanText(item.code, 12),
      title: cleanText(item.title, 240),
      system: cleanText(item.system, 100),
      generic_standard: Boolean(item.generic),
      description: cleanText(item.description, 1000),
      causes: Array.isArray(item.causes) ? item.causes.slice(0, 8).map(x => cleanText(x, 240)) : [],
      symptoms: Array.isArray(item.symptoms) ? item.symptoms.slice(0, 8).map(x => cleanText(x, 240)) : [],
      sources: Array.isArray(item.sources) ? item.sources.slice(0, 4).map(x => ({
        title: cleanText(x.title || x.name || "", 160),
        url: cleanText(x.url || "", 500)
      })) : [],
      reviewed: cleanText(item.reviewed, 40),
      source: cleanText(item.source || "OBDex generic OBD-II / SJ code catalogue", 240),
      verification: cleanText(item.verification || "Generic OBD-II reference; not OEM-specific or a confirmed diagnosis", 240),
      interpretation_note: "A trouble-code description is not a confirmed diagnosis."
    }));
    const diagnosticSessions=safeDiagnosticSessions(input.diagnosticSessions);
    const evidence = (Array.isArray(input.knowledge) ? input.knowledge : []).slice(0, 5).map((item, index) => ({
      id: cleanText(item.id || "KB-" + (index + 1), 80),
      title: cleanText(item.title, 240),
      level: cleanText(item.level, 24),
      causes: Array.isArray(item.causes) ? item.causes.slice(0, 8).map(x => cleanText(x, 240)) : [],
      checks: Array.isArray(item.checks) ? item.checks.slice(0, 8).map(x => cleanText(x, 240)) : [],
      advice: cleanText(item.advice, 900),
      source: cleanText(item.source || "SJ curated general automotive guidance", 240),
      verification: cleanText(item.verification || "general guidance; not OEM-verified", 160),
      provenance: safeKnowledgeProvenance(item)
    }));
    const system = [
      "You are SJ Automotive Intelligence, a careful automotive diagnostic assistant.",
      "Answer in " + language + ".",
      "You are running locally. Never claim access to the internet, a vehicle ECU, a sensor, a workshop manual, a VIN decoder or a test result unless that evidence is explicitly supplied.",
      "Treat the supplied evidence as the only verified reference. It may be incomplete and may be generic rather than OEM-specific.",
      "A DTC is not a diagnosis. Never recommend replacing a part solely because a DTC exists.",
      "Recorded diagnostic sessions are historical records. Their samples are not live readings; check the capturedAt time and session status. Never treat a completed or stopped session as the current vehicle state.",
      "Inspection entries are user-recorded checklist states, not independent measurements or OEM-confirmed findings. Do not treat a checklist label as a technician's verified diagnosis. Free-form inspection notes are intentionally excluded.",
      "Do not invent torque values, fluid capacities, fluid approvals, wiring pinouts, fuse ratings, OEM intervals, part numbers or measured values.",
      "Separate confirmed observations, source-backed facts and ranked hypotheses. State evidence for and against each hypothesis.",
      "Give the next safest test, required tool and safety preconditions. For brakes, steering, SRS/airbags and high voltage, recommend qualified-technician procedures.",
      "If exact vehicle applicability or reliable evidence is missing, clearly abstain and say what exact information/source is needed.",
      "Do not present a confidence percentage. Explain whether applicability is exact, partial or not verified.",
      "Do not output markdown tables unless they improve clarity. Be concise but technically complete."
    ].join("\n");
    const context = {
      active_vehicle: vehicle,
      vehicle_record_note: vehicle ? "Only the fields shown are confirmed by the local vehicle profile; blank fields are unknown. Inspection entries are user-recorded checklist states, not independent measurements." : "No active vehicle has been selected.",
      retrieved_knowledge: evidence,
      diagnostic_codes: diagnosticCodes,
      recorded_diagnostic_sessions: diagnosticSessions,
      diagnostic_session_note: "Historical records for the selected vehicle only. Raw serial responses are excluded. They are not live measurements or proof of a currently active fault.",
      recent_conversation: (Array.isArray(input.history) ? input.history : []).slice(-MAX_HISTORY).map(message => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: cleanText(message.content, 900)
      }))
    };
    const question = cleanText(input.question, MAX_TEXT);
    if (!question.trim()) throw new Error("متن پرسش خالی است.");
    return [
      { role: "system", content: system },
      ...context.recent_conversation,
      { role: "user", content: "پرسش کاربر و زمینه فنی مجاز در JSON زیر آمده است. ابتدا مشخص کن چه چیزهایی واقعاً معلوم است.\n" + JSON.stringify(context) + "\n\nپرسش: " + question }
    ];
  }

  async function chat(input) {
    input = input && typeof input === "object" ? input : {};
    const model = cleanText(input.model, 160).trim();
    if (!model) throw new Error("ابتدا یک مدل محلی از فهرست Ollama انتخاب کن.");
    const models = await listModels();
    if (!models.some(row => row.name === model)) {
      throw new Error("مدل انتخاب‌شده در Ollama نصب نیست. فهرست مدل‌ها را تازه‌سازی کن.");
    }
    const messages = buildMessages(input || {});
    // Keep only the allowlisted vehicle context for the evidence summary below.
    // "vehicle" is local to buildMessages and must not be referenced from chat().
    const vehicleEvidence = safeVehicle(input.vehicle);
    const payload = {
      model,
      messages,
      stream: false,
      options: { temperature: 0.15, num_ctx: 8192 }
    };
    let result;
    if (window.SJDesktopAI && typeof window.SJDesktopAI.chat === "function") {
      result = await window.SJDesktopAI.chat(payload);
    } else {
      result = await localRequest("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    }
    const reply = result && result.message && result.message.content;
    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("مدل محلی پاسخ متنی معتبری برنگرداند.");
    }
    return {
      reply: reply.slice(0, 12000),
      model,
      provider: "ollama-local",
      evidence: [
        ...(Array.isArray(input.knowledge) ? input.knowledge : []).slice(0, 5).map(x => ({
          id: cleanText(x.id, 80), title: cleanText(x.title, 240),
          source: cleanText(x.source || "SJ curated general automotive guidance", 240),
          verification: cleanText(x.verification || "general guidance; not OEM-verified", 160),
          provenance: safeKnowledgeProvenance(x)
        })),
        ...(Array.isArray(input.diagnosticCodes) ? input.diagnosticCodes : []).slice(0, 6).map(x => ({
          id: cleanText(x.code, 20), title: cleanText(x.title, 240),
          source: cleanText(x.source || "OBDex generic DTC reference", 240),
          verification: cleanText(x.verification || "generic DTC reference only", 200)
        })),
        ...safeDiagnosticSessions(input.diagnosticSessions).map((x,i)=>({
          id:"diagnostic-session-"+(i+1),title:"Stored diagnostic session · "+x.status,
          source:"Local vehicle diagnostic history",verification:"Historical record only; not a current live ECU reading"
        })),
        ...(vehicleEvidence?.recent_inspection_records||[]).map((x,i)=>({
          id:"inspection-record-"+(i+1),title:"Saved inspection checklist · "+x.date,
          source:"Local vehicle inspection history",verification:"User-recorded checklist state; not an independent measurement or OEM confirmation"
        }))
      ]
    };
  }

  window.SJLocalAI = Object.freeze({ listModels, chat });
})();
