# SJ Maintenance AI retrieval evaluation

## Evaluation scope

The deterministic offline keyword retriever is tested separately from model output. Fixture matches validate expected routing/abstention only; they do not measure diagnosis accuracy, repair correctness, OEM applicability, real-world performance or safety outcomes.

The curated Persian fixture set on the current main base is a compact regression set. The test corpus is not a representative sample of real customer questions. Do not report a numeric accuracy guarantee from this test.

## Provenance requirements

Vehicle-specific facts can be retrieved only from schema-v2 records that have:
- exact make/model, Gregorian model year range and sales market;
- at least one generation/platform/engine/transmission configuration identifier;
- a registered HTTPS source with matching allowed content scope;
- explicit redistribution or local-only rights appropriate to the target;
- human review, reviewer identity, evidence ID and document revision;
- content hash and record distribution state.

Unverified, mismatched, unsupported or unlicensed records are excluded. Generic OBD references remain distinct from OEM-specific definitions.

## Current catalogue state

The technical-record catalogue intentionally contains zero records. There are no approved OEM torque, fluid, wiring, service-procedure or manufacturer-specific DTC facts distributed by this build. This is preferable to guessed or scraped information without a lawful source chain.

## Next evaluation work

Before a quality or diagnostic-accuracy claim:
1. Create broader, versioned Persian and English prompts including colloquial variants, misspellings, ambiguity and out-of-domain questions.
2. Have qualified automotive reviewers independently label urgency, supported vehicle configuration, source quality and safe next action.
3. Report per-class precision/recall, safety-critical false negatives, abstention performance, calibration, citation correctness and reviewer disagreement.
4. Test records against named vehicle/engine/market combinations and real adapters where applicable.
5. Tie every test result to an exact repository commit, data revision and evaluator version.
