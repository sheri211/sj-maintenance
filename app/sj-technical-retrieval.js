/*
 * SJ Maintenance technical-record retrieval.
 * Fail-closed: only verified, source-registered records with explicit distribution
 * rights and exact vehicle applicability (or clearly generic OBD references) are returned.
 */
(() => {
  "use strict";

  const bundle = window.SJTechnicalCatalog || {};
  const catalog = bundle.catalog && typeof bundle.catalog === "object" ? bundle.catalog : {};
  const registry = bundle.source_registry && typeof bundle.source_registry === "object" ? bundle.source_registry : {};
  const records = Array.isArray(catalog.records) ? catalog.records : [];
  const sources = new Map((Array.isArray(registry.sources) ? registry.sources : [])
    .filter(x => x && typeof x.id === "string")
    .map(x => [x.id, x]));
  const EXACT_FITMENT = new Set(["exact_oem", "manufacturer_bulletin", "verified_secondary"]);
  const LOCAL_LICENSES = new Set(["licensed_private_access", "user_owned_local_only"]);
  const SCOPE_BY_TYPE = {
    engine_spec: "engine_transmission_specs",
    transmission_spec: "engine_transmission_specs",
    service_procedure: "service_procedures",
    fluid_capacity: "service_fluids",
    torque_spec: "torque_specs",
    pid_definition: "PIDs",
    wiring_diagram: "wiring_connectors_fuses",
    connector_pinout: "wiring_connectors_fuses",
    fuse_assignment: "wiring_connectors_fuses",
    exploded_view: "exploded_parts_views",
    parts_fitment: "parts_fitment"
  };
  const CONFIG_FIELDS = [
    ["generation", ["generation"]],
    ["platform_code", ["platformCode", "platform_code"]],
    ["engine_code", ["engineCode", "engine_code"]],
    ["engine_family", ["engineFamily", "engine_family"]],
    ["transmission_code", ["transmissionCode", "transmission_code"]],
    ["ecu_module", ["ecuModule", "ecu_module"]],
    ["trim", ["trim"]],
    ["drivetrain", ["drivetrain"]],
    ["body_style", ["bodyStyle", "body_style"]],
    ["engine_displacement_cc", ["engineDisplacementCc", "engine_displacement_cc"]],
    ["cylinder_count", ["cylinderCount", "cylinder_count"]],
    ["fuel_type", ["fuelType", "fuel_type"]],
    ["induction", ["induction"]],
    ["power_kw", ["powerKw", "power_kw"]],
    ["torque_nm", ["torqueNm", "torque_nm"]],
    ["transmission_type", ["transmissionType", "transmission_type"]],
    ["gear_count", ["gearCount", "gear_count"]],
    ["emissions_standard", ["emissionsStandard", "emissions_standard"]],
    ["drive_layout", ["driveLayout", "drive_layout"]]
  ];

  function normalize(value) {
    return String(value == null ? "" : value).normalize("NFKC").toLowerCase()
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[ً-ْٔ]/g, "")
      .replace(/[\u200c\u200f\u202a-\u202e]/g, " ")
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function text(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function hostOf(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.hostname.toLowerCase() : "";
    } catch {
      return "";
    }
  }

  function expectedScope(record) {
    if (record.record_type === "dtc_definition") {
      if (record.data && record.data.diagnostic_scope === "generic_obd") return "generic_SAE_J2012_DTC";
      if (record.data && record.data.diagnostic_scope === "manufacturer_specific") return "manufacturer_dtc";
      return "";
    }
    return SCOPE_BY_TYPE[record.record_type] || "";
  }

  function provenanceIsEligible(record) {
    if (!record || record.schema_version !== 2 || !text(record.record_id) ||
        !record.data || typeof record.data !== "object" || Array.isArray(record.data)) return false;
    if (JSON.stringify(record.data).length > 5000) return false;

    const verification = record.verification || {};
    if (verification.status !== "verified" || !text(verification.reviewer) ||
        !Array.isArray(verification.evidence_ids) || !verification.evidence_ids.length ||
        !text(verification.review_method) ||
        ["user_import", "automated_structure_only"].includes(verification.review_method)) return false;

    const source = record.source || {};
    const definition = sources.get(source.source_id);
    if (!definition || !text(source.source_url) || !hostOf(source.source_url)) return false;

    const allowedHosts = [definition.url, definition.artifact].map(hostOf).filter(Boolean);
    if (allowedHosts.length && !allowedHosts.includes(hostOf(source.source_url))) return false;

    const requiredScope = expectedScope(record);
    if (!requiredScope || !Array.isArray(definition.scope) || !definition.scope.includes(requiredScope)) return false;

    if (record.distribution === "shippable") {
      if (source.license_status !== "redistribution_approved" ||
          definition.status !== "approved_for_redistribution" ||
          !text(source.publisher) || !text(source.document_revision) ||
          !text(source.license_name) || !text(source.license_url) ||
          !text(source.attribution) || !/^[a-f0-9]{64}$/i.test(source.content_sha256 || "")) return false;
    } else if (record.distribution === "local_only") {
      if (!LOCAL_LICENSES.has(source.license_status) || source.source_id === "user_import") return false;
    } else {
      return false;
    }
    return true;
  }

  function firstValue(object, names) {
    for (const name of names) {
      const value = object && object[name];
      if (value !== undefined && value !== null && String(value).trim() !== "") return value;
    }
    return "";
  }

  function exactVehicleMatch(app, vehicle) {
    if (!vehicle || typeof vehicle !== "object") return false;
    if (normalize(app.make) !== normalize(vehicle.make) ||
        normalize(app.model) !== normalize(vehicle.model)) return false;

    const year = Number(firstValue(vehicle, ["modelYear", "model_year", "year"]));
    // Values below 1700 may be non-Gregorian (for example Solar Hijri).
    // Never compare them with Gregorian OEM model-year ranges.
    if (!Number.isInteger(year) || year < 1700 || year > 2200) return false;
    const start = Number(app.model_year_start);
    const end = app.model_year_end == null ? start : Number(app.model_year_end);
    if (!Number.isInteger(start) || !Number.isInteger(end) || year < start || year > end) return false;
    if (!text(vehicle.market) || normalize(app.market) !== normalize(vehicle.market)) return false;

    let configurationMatches = 0;
    for (const [appKey, vehicleKeys] of CONFIG_FIELDS) {
      if (app[appKey] == null || app[appKey] === "") continue;
      const vehicleValue = firstValue(vehicle, vehicleKeys);
      if (!vehicleValue || normalize(vehicleValue) !== normalize(app[appKey])) return false;
      configurationMatches += 1;
    }
    if (configurationMatches === 0) return false;

    if (Array.isArray(app.vin_wmi) && app.vin_wmi.length) {
      const wmi = normalize(firstValue(vehicle, ["vinWmi", "vin_wmi"]));
      if (!wmi || !app.vin_wmi.map(normalize).includes(wmi)) return false;
    }
    return true;
  }

  function isGenericReference(record) {
    const app = record.vehicle_applicability || {};
    if (app.fitment_status !== "generic_reference") return false;
    if (record.record_type === "dtc_definition") {
      return record.data && record.data.diagnostic_scope === "generic_obd";
    }
    return record.record_type === "pid_definition";
  }

  function flattenValues(value, output, depth = 0) {
    if (depth > 4 || value == null) return;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      output.push(String(value));
      return;
    }
    if (Array.isArray(value)) {
      value.slice(0, 40).forEach(item => flattenValues(item, output, depth + 1));
      return;
    }
    if (typeof value === "object") {
      Object.entries(value).slice(0, 60).forEach(([key, item]) => {
        output.push(key);
        flattenValues(item, output, depth + 1);
      });
    }
  }

  function queryScore(record, question) {
    const query = normalize(question);
    if (!query) return 0;
    const code = query.match(/\b[pcbu][0-3][0-9a-f]{3}\b/);
    const dataCode = normalize(record.data && record.data.code);
    if (code && dataCode === code[0]) return 100;

    const values = [record.record_id, record.record_type];
    flattenValues(record.data, values);
    const haystack = normalize(values.join(" "));
    if (haystack.includes(query)) return 50 + Math.min(query.length, 20);

    const terms = [...new Set(query.split(" ").filter(term => term.length >= 2))];
    if (!terms.length) return 0;
    const matched = terms.filter(term => haystack.includes(term)).length;
    return matched >= Math.max(1, Math.ceil(terms.length * 0.6)) ? matched * 5 : 0;
  }

  function applicabilityLabel(record, generic) {
    if (generic) return "generic-reference-not-vehicle-specific";
    return "exact-fitment:" + (record.vehicle_applicability || {}).fitment_status;
  }

  function search(question, vehicle, limit = 3) {
    if (!text(question) || !Array.isArray(records)) return [];
    const maximum = Math.max(1, Math.min(5, Number.isInteger(limit) ? limit : 3));
    const hits = [];
    for (const record of records) {
      if (!provenanceIsEligible(record)) continue;
      const app = record.vehicle_applicability || {};
      const generic = isGenericReference(record);
      if (generic) {
        if (app.fitment_status !== "generic_reference") continue;
      } else if (!EXACT_FITMENT.has(app.fitment_status) || !exactVehicleMatch(app, vehicle)) {
        continue;
      }
      const score = queryScore(record, question);
      if (score > 0) hits.push({ record, score, generic, applicability: applicabilityLabel(record, generic) });
    }
    return hits.sort((a, b) => b.score - a.score ||
      String(a.record.record_id).localeCompare(String(b.record.record_id))).slice(0, maximum);
  }

  function toKnowledge(hit) {
    if (!hit || !hit.record) return null;
    const record = hit.record;
    const source = record.source || {};
    const app = record.vehicle_applicability || {};
    const verification = record.verification || {};
    const title = firstValue(record.data, ["title", "name", "operation", "description", "code"]) || record.record_id;
    const publisher = source.publisher || source.source_id || "Registered technical source";
    const provenance = {
      record_id: record.record_id,
      record_type: record.record_type,
      publisher,
      source_url: source.source_url,
      document_id: source.document_id || "",
      document_revision: source.document_revision || "",
      revision: source.document_revision || "",
      retrieved_at: source.retrieved_at || "",
      license_status: source.license_status || "",
      license_name: source.license_name || "",
      attribution: source.attribution || "",
      content_sha256: source.content_sha256 || "",
      reviewed_at: verification.reviewed_at || "",
      review_method: verification.review_method || "",
      reviewer: verification.reviewer || "",
      evidence_ids: Array.isArray(verification.evidence_ids) ? verification.evidence_ids.slice(0, 8) : [],
      market_scope: app.market || "",
      model_year_start: app.model_year_start,
      model_year_end: app.model_year_end,
      generation: app.generation || "",
      platform_code: app.platform_code || "",
      engine_code: app.engine_code || "",
      transmission_code: app.transmission_code || "",
      ecu_module: app.ecu_module || "",
      trim: app.trim || "",
      drivetrain: app.drivetrain || "",
      body_style: app.body_style || "",
      engine_displacement_cc: app.engine_displacement_cc ?? null,
      cylinder_count: app.cylinder_count ?? null,
      fuel_type: app.fuel_type || "", induction: app.induction || "",
      power_kw: app.power_kw ?? null, torque_nm: app.torque_nm ?? null,
      transmission_type: app.transmission_type || "", gear_count: app.gear_count ?? null,
      emissions_standard: app.emissions_standard || "", drive_layout: app.drive_layout || "",
      vin_wmi: Array.isArray(app.vin_wmi) ? app.vin_wmi.slice(0, 8) : [],
      vehicle_fitment: hit.applicability,
      verification_state: verification.status || "unknown",
      distribution: record.distribution
    };
    return {
      id: record.record_id,
      title,
      source: publisher,
      verification: verification.status + " · " + hit.applicability,
      provenance,
      technical_record: {
        record_type: record.record_type,
        applicability: {
          make: app.make, model: app.model, market: app.market,
          model_year_start: app.model_year_start, model_year_end: app.model_year_end,
          generation: app.generation || "", platform_code: app.platform_code || "",
          engine_code: app.engine_code || "", transmission_code: app.transmission_code || "",
          ecu_module: app.ecu_module || "", trim: app.trim || "",
          drivetrain: app.drivetrain || "", body_style: app.body_style || "",
          fitment_status: app.fitment_status
        },
        data: record.data
      }
    };
  }

  window.SJTechnicalRetrieval = Object.freeze({
    search,
    toKnowledge,
    get status() {
      return {
        schemaVersion: catalog.schema_version || null,
        records: records.length,
        eligibleSources: sources.size,
        available: records.length > 0
      };
    }
  });
})();
