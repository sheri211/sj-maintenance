# SJ Maintenance AI retrieval evaluation

## Scope of the automated evaluation

The automated evaluation is a **deterministic regression test for the offline keyword retriever** in `app/sj-ai-knowledge.js`. It does not evaluate an LLM, confirm an automotive diagnosis, validate OEM repair data, or measure real-world diagnostic accuracy.

Two small, hand-curated fixture sets are exercised by `tests/ai-evaluation.test.cjs`:

| Fixture set | Total | In-domain expected routes | Expected abstentions | Exact routing matches on `e3113467` |
|---|---:|---:|---:|---:|
| Persian (`tests/ai_evaluation.json`) | 27 | 25 | 2 | 27/27 |
| English (`tests/ai_evaluation_en.json`) | 31 | 28 | 3 | 31/31 |
| **Combined** | **58** | **53** | **5** | **58/58** |

The GitHub Actions quality-gate log for exact head `e3113467d9210bf90f53b357725e43268d54cad6` reported a `exact_routing_match_rate` of 1.0 for both fixture sets. This means only that the current deterministic retriever returned the expected entry IDs (or abstained) for these fixtures. It is not a measurement of model-answer quality, diagnostic accuracy, repair correctness, or field performance.

## What these fixtures do not measure

The sets are intentionally small and hand-curated. They do not establish coverage for colloquial or regional wording, typos, ambiguity, broad out-of-domain traffic, vehicle-specific fitment, DTC interpretation accuracy, severity-triage sensitivity, diagnosis precision/recall, model hallucination, tool-use correctness, confidence calibration, reviewer agreement, or user outcomes. Five abstentions across the two sets are not enough to establish robust out-of-domain behavior.

The editorial knowledge base is explicitly non-OEM. A route to an entry is not a diagnosis. Technical values must come from an eligible record with source provenance and exact vehicle applicability. The technical-record catalogue currently has zero approved OEM records, so the provenance-first technical retriever is an implemented path with no approved OEM content yet.

## Exact-head CI evidence — `e3113467`

The latest verified GitHub Actions results observed for this exact head were:

- Python regression suite: **163 passed, 0 failed**.
- Node offline test command: **61 total, 58 passed, 0 failed, 3 skipped**. The three skipped cases are the separately gated live NHTSA smoke tests.
- Separate advisory live NHTSA command: **3 passed** (vPIC partial-VIN decode, make/model/model-year recalls, and aggregate complaints). The recalls and complaints results are not VIN-specific.
- Automotive AI quality gate (PR): success.
- Backend PostgreSQL integration (PR): success.
- CodeQL workflow language jobs (PR): success. A successful workflow run is not, by itself, proof that every previously reported security finding has been remediated.
- PWA build (PR): success.
- Android APK build (push): success; the artifact is a CI preview/debug build, not an owner-signed production release.
- Dependency Review: skipped by repository configuration.
- Platform preview: its test job, Linux desktop package and Android job had succeeded at the last check; iOS simulator and Windows/macOS desktop packaging jobs were still running. No terminal success for the whole platform-preview workflow is claimed here.

The quality-gate log also marked the EPA catalogue unavailable rather than substituting stale or fabricated data. A successful fresh EPA bulk-data download is not established by this run.

## Required next evaluation work

Before making a product-quality or diagnostic-accuracy claim:
1. Build broader, versioned and privacy-reviewed Persian and English corpora with colloquial variants, misspellings, ambiguous prompts, unsupported systems, DTC/PID queries, false premises, and out-of-domain questions.
2. Have automotive-qualified reviewers label expected topic, urgency, vehicle applicability, evidence quality and safe next action; record disagreements rather than forcing a label.
3. Evaluate retrieval separately from generated model responses. Report per-class precision/recall, false-negative rates for safety-critical symptoms, abstention performance, calibration, citation correctness and reviewer agreement.
4. Test with actual vehicle configurations and licensed source records. A successful keyword match or mock fixture is not vehicle-fitment verification.
5. Keep every dataset revision and result tied to an exact commit and evaluator version.

No numeric diagnostic-accuracy guarantee is currently supported by the available evidence.
