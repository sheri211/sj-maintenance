# Manufacturer-specific DTC source review

Review date: 2026-12-16

## Current shipping boundary

The shipped offline diagnostic catalog remains OBDex generic OBD-II data (CC0-1.0). It is not a manufacturer-specific DTC corpus. The UI and manufacturer coverage register must not describe it as complete OEM coverage.

## Candidate reviewed: DriveForge Labs vehicle-db

- Repository: https://github.com/driveforgelabs/vehicle-db
- Pinned review snapshot: `f8900a7ec7f29a33d25a4d0fadb6d3a37e4760f7`
- Declared repository license: MIT
- Structure: generic DTC TSV plus 32 per-make DTC TSV files and module-name records.
- Example row-level source field: `upstream:wal33d/dtc-database@04c43d7`.

### Decision: quarantined, not shipped

The repository's own `LEGAL.md` says the initial DTC rows were imported from Wal33D/dtc-database, whose author does not document how descriptions were collected. It classifies manufacturer rows as higher-risk and specifically identifies a portion of Audi cause-list entries as potential copied repair text. Its `THIRD_PARTY_NOTICES.md` records the MIT license of the upstream repository, but that does not resolve the origin or rights of every inherited description.

A separate open issue in the upstream Wal33D repository asks whether the MIT license covers the database and individual imported descriptions, and requests record/file-level provenance. An unanswered question is not evidence of permission.

For these reasons, the candidate is registered for research only. None of its DTC rows are copied into SJ Maintenance. The pinned revision, upstream origin, evidence and clearance requirements are recorded in `data/dtc-candidate-policy.json`; CI enforces quarantine.

## Standards reference

SAE J2012_202509 is listed by SAE International as the Diagnostic Trouble Code Definitions recommended practice, revised 2025-09-01. It specifies standardized DTC definitions and ranges reserved for manufacturer-specific use. The purchased standard itself is not copied into this repository or APK. Use the record only as a revision/scope reference unless the project obtains a license covering the intended extraction and distribution.

## Intake requirements for future OEM-specific records

Every proposed record must carry:

1. Exact make, model, model-year range, market and where needed generation, engine and transmission applicability.
2. A source URL and document identifier/revision, with retrieval timestamp and SHA-256 for the captured document.
3. Explicit rights status. Portal access or a paid subscription alone is not redistribution permission.
4. A verification method tied to an OEM document, official regulator source, or documented independent review.
5. The diagnostic module/system, code, operating/enable conditions and test plan only when those details are present in an authorized source.
6. A separate generic-reference label where exact vehicle fitment is not established.

Do not rewrite, translate or paraphrase material of uncertain origin as a substitute for source clearance. The source-policy validator intentionally keeps candidate data out of the shipped OBDex bundle.
