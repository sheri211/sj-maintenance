# SJ Automotive Intelligence Core — Architecture & Delivery Contract

**Status:** Architecture baseline for implementation; not a claim that the features below are already shipped.
**Branch:** `feature/automotive-ai-core`
**Parent product requirement:** Issue #11.
**Primary product objective:** a genuinely useful, private, offline-capable automotive AI with a source-controlled vehicle knowledge system.

## 1. Product decision

SJ AI is not a generic chat window with a car-themed prompt. It is a local-first automotive reasoning application built from five independently testable parts:

1. **Local model runtime** — generates and explains; it is not the authority for vehicle facts.
2. **Automotive knowledge store** — structured vehicle configurations, specifications, service data, diagnostic references and licensed documents.
3. **Retrieval and applicability engine** — finds evidence and rejects records that do not match the selected vehicle.
4. **Deterministic diagnostic engine** — safety rules, DTC parsing, measurement checks and test-plan constraints.
5. **Evidence renderer and evaluator** — citations, applicability, uncertainty and regression scoring.

The model must never be treated as a database. The knowledge store is authoritative only to the extent that each record's source, license, applicability and verification state justify it.

## 2. Local AI runtime

### Runtime strategy

Use a provider interface so the product is not tied to one model or vendor:

- **Desktop primary runtime:** llama.cpp with GGUF models; local HTTP loopback or native process adapter.
- **Developer/runtime compatibility:** Ollama may be used as an optional local provider, but the app must not require it.
- **Android:** a native JNI/NDK llama.cpp provider is a separate implementation target; do not pretend a WebView can run a large model efficiently.
- **iOS:** separate feasibility and memory-budget gate before claiming on-device inference.
- **Cloud:** optional explicitly enabled provider; never silently used as a fallback for local mode.

Suggested model tiers are configuration profiles, not hard-coded promises:
- Compact: 1.5B–4B quantized model for lower-memory devices.
- Balanced: 7B–9B quantized model for capable desktops.
- Advanced: larger model only when measured RAM/VRAM headroom allows it.

The model package, exact revision, quantization, license, context length, memory estimate and supported languages must be recorded. No model is bundled until redistribution rights and package size are reviewed. The model must be replaceable without changing the knowledge schema.

### Runtime requirements

- First-class **Local / Offline** mode with an explicit status indicator.
- No network calls from local mode; enforce and test this at the provider boundary.
- Model discovery, installation, integrity hash verification, version pinning, unload and cancellation.
- Resource preflight using available RAM/VRAM; never claim GPU acceleration without runtime telemetry.
- Streamed responses, bounded context, request cancellation and predictable timeout handling.
- Model and prompt version included in diagnostic audit metadata.
- No secrets or personal vehicle identifiers in model prompts unless the user explicitly chooses a feature that requires them.
- Model failure must degrade to deterministic search and diagnostic rules, not a fake generated answer.

## 3. Automotive knowledge system

### Record families

The canonical data model must support:

- Manufacturer, brand, model, generation, platform/chassis, body and market.
- Model year and production-date ranges.
- Trim and configuration variants.
- Engine family/code, displacement, fuel, aspiration, power and emissions variant.
- Transmission code/type/gears, drivetrain and differential.
- VIN-decoded attributes with decoder/provider scope.
- ECU/module identity, hardware/software identifiers and supported protocol.
- Maintenance schedule items and interval basis (time, distance, severe-use conditions).
- Fluids: exact specification/approval, capacity, fill procedure and applicability.
- DTC definitions, status semantics, possible causes, OEM test trees and generic-vs-manufacturer scope.
- PID definitions, units, scaling, valid ranges and ECU support evidence.
- Service procedures, special tools, torque specs, wiring, connector/pinout, fuse/relay and ground-point records.
- Parts numbers, supersessions and fitment constraints.
- Recalls, campaigns and technical service bulletins.
- Diagnostic observations and test outcomes from a user's own vehicle, explicitly separated from reference facts.

### Required provenance fields

Every distributed technical fact must carry:
- Stable record ID and schema version.
- Source publisher, document/source identifier and canonical URL where available.
- Source revision/publication date and ingestion/review timestamps.
- License identifier and redistribution permission status.
- Market and region.
- Valid-from / valid-to model year or production date.
- Make/model/generation/platform and engine/transmission applicability.
- ECU/module applicability where relevant.
- Verification state: `unreviewed`, `source_checked`, `configuration_verified`, `hardware_validated`, `superseded`, or `quarantined`.
- Confidence basis and reviewer/test evidence.
- Content hash and ingestion pipeline version.

Do not infer missing applicability. Unknown means unknown. Conflicting records are retained with conflict status; they are not silently averaged.

### Data licensing and sourcing

Use a source registry and an allowlist ingestion pipeline. Keep CC0, CC-BY, ODbL, public-government datasets and commercial/OEM licensed data in separate packages where license obligations differ. Each package needs attribution, license text, source revision, hash manifest and rollback.

Do not scrape or redistribute paid/OEM manuals, diagrams, wiring, parts illustrations or repair procedures without explicit rights. User-imported files remain user-controlled and are not uploaded or shared by default. A local file's presence does not grant SJ redistribution rights.

The goal is broad and deep coverage, but **no honest engineering team can promise a complete global vehicle database** without manufacturer participation and licensed data contracts. Coverage must be measured by exact configurations and system/ECU, not brand count.

## 4. Retrieval and answer construction

Use a staged hybrid retrieval pipeline:

1. Normalize the question (Persian/English aliases, DTCs, units and common workshop terms).
2. Resolve the active vehicle configuration; distinguish unknown fields from confirmed fields.
3. Apply hard metadata filters for market, model-year range, generation, engine, transmission and ECU. A weak match must not pass as exact.
4. Retrieve structured facts by exact IDs/fields and text records with lexical ranking.
5. Add local multilingual embeddings only after measuring retrieval quality; embeddings are supplemental, not a substitute for applicability filters.
6. Rerank candidate passages and deduplicate by source/revision.
7. Build a bounded evidence packet with source IDs and applicability metadata.
8. Ask the model to explain only the supplied evidence and explicitly state gaps.
9. Validate generated numeric specifications and citations against retrieved records before rendering.
10. If exact evidence is absent or conflicting, abstain and give the safest next verification step.

The initial local implementation should use SQLite for structured records and FTS5 for text retrieval. Add a vector index only after a reproducible benchmark demonstrates a material improvement and the chosen extension's platform and license constraints are reviewed.

### Response contract

Every technical answer must separate:

- **Confirmed vehicle context**
- **Observed data** (DTC, live PID, Freeze Frame, inspection or service record)
- **Source-backed facts**
- **Hypotheses**, ranked and explicitly not confirmed
- **Evidence for / against each hypothesis**
- **Next safest test**, with tools and preconditions
- **Expected measurement range**, only if an exact applicable source exists
- **Safety boundary**
- **Sources**, revision and applicability match
- **Uncertainty / missing information**

A DTC is not a diagnosis. Never recommend replacing a part solely because a code exists. Never invent torque, fluid capacity, pressure, pinout, fuse rating, service interval or completed test.

## 5. Diagnostic reasoning and safety

Combine deterministic rules with model-assisted explanation. Safety-critical rules must be executable code and tests, not prompt-only instructions.

- The model is read-only and has no direct ECU command capability.
- Existing generic ELM327 support remains limited to the exact implemented Android Bluetooth Classic/SPP and generic powertrain OBD-II operations.
- ABS/ESP, SRS, TCM, EPS, ADAS, HV battery and other manufacturer modules remain unsupported until protocol, VCI, data rights, exact vehicle/ECU and physical test evidence exist.
- SRS, high voltage, braking and steering advice must surface explicit stop/qualified-technician boundaries.
- No clear-DTC, actuator, coding, adaptation or ECU programming path is introduced by this AI workstream.
- Live values must include source, timestamp, unit and adapter/ECU support state. Missing data must never be synthesized.

## 6. Privacy and security

- Local mode keeps prompts, retrieved records and user vehicle history on-device.
- Cloud AI is opt-in and visibly distinct from local mode; show exactly which fields leave the device before first use.
- Do not send VIN, plate, owner/customer identity, precise location, documents or raw diagnostic logs by default.
- Secrets remain in platform secure storage or server-side secret storage.
- Validate loopback endpoint binding and reject arbitrary remote endpoints for local-runtime mode.
- Apply request size limits, timeouts, rate limits and output bounds.
- No model telemetry or prompt retention by default.
- Add a clear local-data export/delete control and test backup/restore compatibility.

## 7. AI evaluation and release gates

Build a versioned evaluation corpus containing:
- Exact-match and near-match vehicle configuration pairs.
- Cross-market and model-year mismatch traps.
- Generic and manufacturer-specific DTCs.
- Multi-code and contradictory symptoms.
- Live data with missing, stale, implausible and unit-mismatched values.
- Unsupported ECU/module questions.
- False-premise prompts (e.g. user asserts a part is definitely faulty).
- Conflicting and superseded sources.
- Persian and English workshop language, spelling variants and mixed-script DTCs.
- Safety-critical scenarios involving overheating, oil pressure, brakes, SRS and high voltage.

Measure at minimum:
- Retrieval precision@k and recall@k.
- Exact configuration/applicability accuracy.
- Citation correctness and source revision correctness.
- Numeric fact fidelity.
- Unsupported-claim / hallucination rate.
- Correct abstention rate.
- Diagnostic test-plan safety.
- Persian/English answer quality.
- Latency and peak RAM/VRAM by device/model profile.

Release thresholds must be set from a human-reviewed baseline before model selection. A green build or fluent answer is not proof of diagnostic correctness. Any unsupported numeric claim, false exact-fitment claim or unsafe instruction is a release blocker.

## 8. Proposed user experience

Primary navigation:
1. Overview
2. My Vehicles
3. Maintenance
4. Diagnostics
5. SJ AI

SJ AI workspace:
- Persistent selected-vehicle header and exact configuration completeness indicator.
- Local/Offline badge, model name and runtime health.
- One-tap prompts for symptoms, DTC, live-data interpretation and maintenance questions.
- Evidence panel beside the answer, not hidden in a footer.
- Confidence/applicability state expressed in plain language (Exact / Partial / Not verified), never a misleading percentage.
- Compact conversation history stored locally with explicit delete control.
- Quick action to attach selected diagnostic session; user confirms before any sensitive data is included.
- Clear fallback when model is unavailable: search the local knowledge base and show matching records without pretending an LLM responded.

## 9. Implementation phases and acceptance

### Phase A — Audit and contract
- Inventory current AI frontend, gateway, data bundles, licenses, local persistence and tests.
- Record baseline behavior and known limitations.
- Define JSON schemas and versioned API contracts.
- Add architecture decision records.

### Phase B — Local runtime foundation
- Implement provider interface and local runtime health check.
- Add local model management and integrity checks.
- Prove local-only mode makes zero network requests.
- Add resource preflight and graceful fallback.

### Phase C — Knowledge foundation
- Normalize the current approved sources into versioned records.
- Add provenance, applicability and license validation.
- Add SQLite/FTS5 index, package manifest and deterministic retrieval tests.
- Quarantine incomplete or legally ambiguous data.

### Phase D — Evidence-grounded assistant
- Replace keyword-only answer selection with exact structured lookup + hybrid retrieval.
- Add evidence packet and response schema validation.
- Add deterministic safety rules and source panel.
- Integrate the local model as an explainer over retrieved evidence.

### Phase E — Coverage expansion
- Add new sources only after source, license, quality and market review.
- Build coverage dashboards by configuration/system/ECU.
- Add OEM data only through authorized agreements.
- Validate physical diagnostics against specific vehicle/VCI combinations.

### Phase F — UI and release
- Complete minimal responsive redesign.
- Add RTL/LTR, accessibility and offline regression tests.
- Run the full test suite and platform builds.
- Publish preview only after the acceptance gates pass.

### Definition of done

A phase is done only when code, tests, source/license evidence, coverage status and reproducible build results are attached. A roadmap item or architecture document is not an implemented feature. The app must remain useful offline and must never manufacture missing automotive facts.
