# SJ Maintenance AI retrieval evaluation

## Scope of the current automated evaluation

The current automated evaluation is a **deterministic regression test for the offline keyword retriever** in `app/sj-ai-knowledge.js`. It does not evaluate an LLM, confirm an automotive diagnosis, validate OEM repair data, or measure real-world diagnostic accuracy.

The corpus is `tests/ai_evaluation.json` and currently contains 27 hand-curated Persian queries:
- 25 expected in-domain routes to a specific editorial knowledge-base entry.
- 2 out-of-domain examples expected to return no retrieval.
- The latest exact-head CI run for `3873d351f42b4093b8b96492e657b580c3ce0da4` matched all 27 expected routing outcomes (25 in-domain IDs and 2 abstentions).

The CI metric is named `exact_routing_match_rate` deliberately. A 100% result means only that the current deterministic search code matches these 27 fixtures. It must not be presented as 100% AI accuracy, 100% diagnostic accuracy, or evidence that generated repair advice is safe or correct.

## What this corpus does not measure

It does not yet measure English or other-language retrieval, typos beyond the small fixture set, regional terminology coverage, vehicle-specific fitment, DTC interpretation accuracy, severity triage sensitivity, diagnosis precision/recall, model hallucination, tool-use correctness, confidence calibration, or user outcomes. The two out-of-domain examples are insufficient to establish robust abstention.

The editorial knowledge base is explicitly non-OEM. A route to an entry is not a diagnosis. Technical values must come from an eligible record with source provenance and exact vehicle applicability. The technical-record catalogue currently has zero approved OEM records, so the provenance-first technical retriever is an implemented path with no approved OEM content yet.

## Required next evaluation work

Before making a product-quality or diagnostic-accuracy claim:
1. Build a broader, versioned and privacy-reviewed corpus covering Persian and English, colloquial variants, misspellings, ambiguous prompts, out-of-domain questions, DTC/PID queries, and high-severity symptoms.
2. Have automotive-qualified reviewers label the expected topic, urgency, vehicle applicability, and safe next action; record disagreements rather than forcing a label.
3. Evaluate retrieval separately from generated model responses. Report per-class precision/recall, false-negative rates for safety-critical symptoms, abstention performance, calibration, and reviewer agreement.
4. Test with actual vehicle configurations and licensed source records. A successful keyword match or mock fixture is not vehicle fitment verification.
5. Keep every dataset revision and result tied to an exact commit and evaluator version.

No numeric diagnostic-accuracy guarantee is currently supported by the available evidence.
