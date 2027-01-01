# SJ Maintenance — Phase 1–5 UI and Automotive Intelligence Audit

**Date:** 2027-01-02  
**Baseline:** `main` at `67ea9f1c4bdd34615756552ee467cfabf44f1f34`  
**Scope:** Issue #11 acceptance criteria 1–5

## 1. Current-state audit and screen map

The main branch already had a coherent dark/light token system, shared panel/form/list styles, Persian RTL and partial English LTR, and 17 functional page sections. Replacing the whole UI framework would add risk without solving the largest usability problem: the sidebar and bottom navigation exposed too many competing destinations.

The existing page inventory was:

| Area | Page IDs | Purpose |
|---|---|---|
| Home | `dashboard` | Overview, activity and reminders |
| Assistant | `ai` | Offline curated knowledge and optional online answer |
| Garage | `garage` | Vehicle profiles |
| Maintenance | `service`, `fuel`, `reminders`, `inspection` | Service records, fuel, due dates and inspections |
| Workshop | `workshop` | Customers, jobs, parts and invoices |
| Diagnostics | `obd`, `dtc` | Read-only generic OBD path and DTC references |
| Vehicle data | `vin`, `catalog`, `epa` | Scoped public VIN, taxonomy and U.S. fuel data |
| Technical library | `technical`, `oem` | User documents and official portal links |
| Account | `cloud`, `backup` | Sync configuration and local recovery |

### Navigation decision

Five frequent destinations are now primary: **Overview, Vehicles, Service, OBD-II and SJ Assistant**. The other 12 destinations remain available in four native, keyboard-operable disclosure groups: Vehicle care, Workshop & operations, Data & technical resources, and Account & data. The mobile bottom navigation mirrors the five primary destinations; the top-bar menu remains the entry to the complete drawer.

No page ID, route target, storage collection or capability has been removed. This is a navigation re-ordering, not a feature deletion.

## 2. Cross-screen visual system

The existing SJ visual identity was retained: graphite/black surfaces, silver hierarchy, restrained red accent, Vazirmatn typography, dark and light themes, visible focus, and 44 px interaction targets. Semantic aliases now cover surfaces, borders, spacing, radii and focus. Reusable disclosure navigation and evidence cards extend the existing panel, item, badge, alert and form components rather than introducing a second design language.

## 3. Source-grounded automotive retrieval

A versioned technical-record contract (schema v2) and fail-closed retrieval path are integrated. A record is eligible only when its registry entry, scope, HTTPS source, distribution rights, verification evidence and vehicle applicability pass validation. Exact vehicle-specific lookup requires the Gregorian model year, market and at least one exact configuration identifier; every additional identifier declared by a record must also match. Generic OBD references remain clearly labelled as generic and are not represented as a manufacturer-specific result.

The vehicle profile now has optional market, generation, platform, transmission and trim fields. Existing profiles remain valid; missing fields do not get inferred. The same technical evidence is displayed by the offline assistant and the technical library search, with source URL, document revision, reviewer, verification state, fitment, retrieval date and SHA-256 metadata where present.

**Current data limitation:** `data/technical-records/catalog.json` is intentionally empty. The source registry does not currently contain a source approved for redistribution of OEM repair specifications. This phase implements the pipeline and UI but does not fabricate torque values, fluid capacities, wiring diagrams, OEM DTC definitions or repair steps.

## 4. Privacy and diagnostic boundaries

New profile metadata and the technical catalogue remain on-device in this phase. The optional online assistant continues to receive only its existing allowlisted context; market, platform, transmission identifiers and technical records are not added to the online payload. The assistant does not issue ECU commands. Generic OBD support remains bounded by the existing capability matrix and must not be described as a full ABS/SRS/TCM/BCM scan.

## 5. Regression coverage

New checks cover the five-primary navigation contract, complete reachability of all 17 page IDs, exact-fitment retrieval, market/year/configuration mismatches, provenance and licence rejection, safe HTTPS source links, catalogue bundle generation, AI provenance rendering and privacy boundaries. Browser-level smoke tests remain responsible for responsive page layout, visual contrast, labels, touch targets and real interaction.

## Acceptance boundaries

This audit is a code/contract audit, not a vehicle workshop certification. A passing fixture test proves that unsafe records are rejected; it does not prove diagnosis accuracy or the validity of any OEM specification. Physical OBD adapter testing, production signing, source licensing, real account sync, and commercial distribution remain separate release gates.
