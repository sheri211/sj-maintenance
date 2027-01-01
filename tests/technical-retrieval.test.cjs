const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const source = fs.readFileSync(path.join(__dirname, "../app/sj-technical-retrieval.js"), "utf8");

function sourceRegistry() {
  return {
    sources: [{
      id: "test_oem_source",
      name: "Test OEM Source",
      url: "https://oem.example.test",
      artifact: "https://oem.example.test/docs",
      status: "approved_for_redistribution",
      scope: ["torque_specs", "generic_SAE_J2012_DTC"],
      license: "OEM Redistribution Agreement",
      license_url: "https://oem.example.test/license",
      attribution: "Test fixture only"
    }]
  };
}

function torqueRecord(overrides = {}) {
  const base = {
    schema_version: 2,
    record_id: "test:torque:wheel:001",
    record_type: "torque_spec",
    vehicle_applicability: {
      make: "Example Motors", model: "Model A", generation: "Gen 2",
      model_year_start: 2022, model_year_end: 2025, market: "DE",
      engine_code: "ENG-A", fitment_status: "exact_oem"
    },
    source: {
      source_id: "test_oem_source", source_url: "https://oem.example.test/docs/wheel-fasteners",
      publisher: "Test OEM Source", document_id: "TEST-DOC-001", document_revision: "Rev A",
      license_status: "redistribution_approved", license_name: "OEM Redistribution Agreement",
      license_url: "https://oem.example.test/license", attribution: "Test fixture only",
      retrieved_at: "2026-12-28T10:00:00Z", content_sha256: "a".repeat(64)
    },
    verification: {
      status: "verified", reviewed_at: "2026-12-28T10:30:00Z",
      review_method: "oem_document", reviewer: "Test Reviewer",
      evidence_ids: ["TEST-EVIDENCE-001"]
    },
    distribution: "shippable",
    data: {
      fastener_location: "TEST FIXTURE ONLY", thread_size: "M-test", torque_nm: 10,
      tightening_stages: [{ stage: 1, torque_nm: 10 }],
      fastener_reuse_rule: "test fixture", lubrication_condition: "test fixture"
    }
  };
  return Object.assign(base, overrides);
}

function genericDtcRecord() {
  return torqueRecord({
    record_id: "test:dtc:P0420",
    record_type: "dtc_definition",
    vehicle_applicability: {
      make: "Generic", model: "OBD-II", model_year_start: 1996,
      model_year_end: null, market: "GLOBAL", fitment_status: "generic_reference"
    },
    source: {
      source_id: "test_oem_source", source_url: "https://oem.example.test/docs/generic-dtc",
      publisher: "Test OEM Source", document_id: "TEST-DTC-001", document_revision: "Rev A",
      license_status: "redistribution_approved", license_name: "OEM Redistribution Agreement",
      license_url: "https://oem.example.test/license", attribution: "Test fixture only",
      retrieved_at: "2026-12-28T10:00:00Z", content_sha256: "b".repeat(64)
    },
    data: {
      code: "P0420", diagnostic_scope: "generic_obd",
      description: "Catalyst system efficiency below threshold"
    }
  });
}

function load(records) {
  const window = {
    SJTechnicalCatalog: {
      catalog: { schema_version: 2, records },
      source_registry: sourceRegistry()
    }
  };
  vm.runInNewContext(source, { window, URL, Map, Set, Number, String, Array, Object, JSON, Math, RegExp });
  return window.SJTechnicalRetrieval;
}

const exactVehicle = {
  make: "Example Motors", model: "Model A", modelYear: 2023,
  market: "DE", generation: "Gen 2", engineCode: "ENG-A"
};

test("retrieves only verified exact-configuration technical records", () => {
  const api = load([torqueRecord()]);
  const hits = api.search("wheel torque", exactVehicle);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].record.data.torque_nm, 10);
  assert.equal(hits[0].applicability, "exact-fitment:exact_oem");
});

test("rejects mismatched year, market, engine and incomplete vehicle context", () => {
  const api = load([torqueRecord()]);
  assert.equal(api.search("wheel torque", { ...exactVehicle, modelYear: 2026 }).length, 0);
  assert.equal(api.search("wheel torque", { ...exactVehicle, market: "US" }).length, 0);
  assert.equal(api.search("wheel torque", { ...exactVehicle, engineCode: "ENG-B" }).length, 0);
  assert.equal(api.search("wheel torque", { ...exactVehicle, engineCode: "" }).length, 0);
  assert.equal(api.search("wheel torque", { ...exactVehicle, modelYear: 1392 }).length, 0);
  assert.equal(api.search("wheel torque", null).length, 0);
});

test("requires every declared configuration field and honors VIN WMI without a full VIN", () => {
  const base = torqueRecord();
  const app = {
    ...base.vehicle_applicability,
    platform_code: "PLAT-A", ecu_module: "ECM-A", trim: "Sport",
    drivetrain: "FWD", body_style: "Hatchback", vin_wmi: ["WBA"]
  };
  const api = load([torqueRecord({ vehicle_applicability: app })]);
  const vehicle = { ...exactVehicle, platformCode: "PLAT-A", ecuModule: "ECM-A", trim: "Sport",
    drivetrain: "FWD", bodyStyle: "Hatchback", vinWmi: "WBA" };
  assert.equal(api.search("wheel torque", vehicle).length, 1);
  const evidence = api.toKnowledge(api.search("wheel torque", vehicle)[0]);
  assert.equal(evidence.provenance.platform_code, "PLAT-A");
  assert.equal(evidence.provenance.ecu_module, "ECM-A");
  assert.equal(evidence.technical_record.applicability.trim, "Sport");
  assert.equal(api.search("wheel torque", { ...vehicle, ecuModule: "ECM-B" }).length, 0);
  assert.equal(api.search("wheel torque", { ...vehicle, vinWmi: "WBB" }).length, 0);
  assert.equal(api.search("wheel torque", { ...vehicle, bodyStyle: "" }).length, 0);
});

test("rejects records without verified provenance or distribution rights", () => {
  const unverified = torqueRecord();
  unverified.verification.status = "unverified";
  const unlicensed = torqueRecord();
  unlicensed.source.license_status = "permission_required";
  const quarantined = torqueRecord({ distribution: "quarantined" });
  const wrongHost = torqueRecord();
  wrongHost.source.source_url = "https://unrelated.example.test/fake";
  const api = load([unverified, unlicensed, quarantined, wrongHost]);
  assert.equal(api.search("wheel torque", exactVehicle).length, 0);
});

test("rejects source scope that does not authorize the record type", () => {
  const registry = sourceRegistry();
  registry.sources[0].scope = ["service_fluids"];
  const window = {
    SJTechnicalCatalog: { catalog: { schema_version: 2, records: [torqueRecord()] }, source_registry: registry }
  };
  vm.runInNewContext(source, { window, URL, Map, Set, Number, String, Array, Object, JSON, Math, RegExp });
  assert.equal(window.SJTechnicalRetrieval.search("wheel torque", exactVehicle).length, 0);
});

test("generic OBD references remain explicitly non-vehicle-specific", () => {
  const api = load([genericDtcRecord()]);
  const hits = api.search("P0420", null);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].generic, true);
  assert.equal(hits[0].applicability, "generic-reference-not-vehicle-specific");
  const evidence = api.toKnowledge(hits[0]);
  assert.equal(evidence.technical_record.data.code, "P0420");
  assert.equal(evidence.provenance.verification_state, "verified");
});

test("returns bounded citation and fitment metadata with technical evidence", () => {
  const api = load([torqueRecord()]);
  const result = api.toKnowledge(api.search("wheel torque", exactVehicle)[0]);
  assert.equal(result.provenance.publisher, "Test OEM Source");
  assert.equal(result.provenance.document_revision, "Rev A");
  assert.equal(result.provenance.market_scope, "DE");
  assert.equal(result.provenance.engine_code, "ENG-A");
  assert.equal(result.provenance.vehicle_fitment, "exact-fitment:exact_oem");
});
