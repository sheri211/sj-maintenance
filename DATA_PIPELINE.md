# SJ Maintenance — verified vehicle data programme

## Objective
Build a multi-source, offline-capable automotive reference for cars and light/heavy vehicles, with traceable specifications, diagnostics, service information, parts and illustrations. Completeness is measured by coverage at the **make + model + generation + model year + market + engine/trim** level, not by the number of files downloaded.

## Data domains
1. Vehicle identity: make, model, generation, model year, market, body, trim, engine code, displacement, fuel, transmission, drivetrain, VIN decoding.
2. Technical specifications: dimensions, capacities, fluids, service intervals, torque values, tyre/brake specifications, emissions and electrical ratings.
3. Diagnostics: generic and manufacturer DTCs, freeze-frame fields, supported PIDs, scaling/formulas, ECU/module addresses, test prerequisites.
4. Repair: symptom trees, test plans, removal/installation, safety notes, tools, torque sequences, TSBs and known fixes.
5. Electrical: connector pinouts, fuse/relay assignments, wiring diagrams, network topology and grounding points.
6. Parts: OEM/aftermarket numbers, supersessions, vehicle fitment, exploded views and component naming.
7. Media: component photographs, licensed diagrams, 3D assets and animations.
8. Safety: recalls, campaigns, technical investigations and market-specific notices.

## Source acquisition register
See `data/sources.json`. Every imported record must retain source ID, source URL, original identifier, retrieval date, license, attribution, market, applicable model years and validation status.

## Runtime vehicle-technical SQLite snapshot

The additional `vehicle-makes-models` SQLite database is separate from the CC-BY VehiclesDB taxonomy and CC0 OBDex bundle because its data is licensed under ODbL 1.0. The Android client fetches the database from an immutable upstream commit, not the moving `main` branch. The currently pinned snapshot is commit `ad1d97654d7ac50b393bfeafad3b8b21f5f15657`, Git blob SHA-1 `e31efa50fa87f27c52a4f1b359cf9c4350f17a09`, exact size 60,080,128 bytes. Upstream documents 216 makes, 3,640 models, 8,102 generations and 31,520 engine variants for this snapshot.

Before replacing the local database, Android streams the download to a temporary file, verifies the Git object hash and exact byte count, runs SQLite integrity validation, checks all expected tables and enforces minimum hierarchy row counts. The existing valid database is retained during replacement and can be restored if the candidate cannot be installed. The upstream commit, Git blob hash, size and advertised counts are recorded in `data/sources.json`. This is a pinned, network-downloaded ODbL dataset, not part of the small APK asset bundle. It remains separate from the other license families until the ODbL obligations and any product distribution requirements are legally reviewed.

## First offline ingestion implemented in the Android build

The scripts `scripts/build_open_data_bundle.py` and `scripts/build_epa_bundle.py` download/convert the approved open datasets. VehiclesDB and OBDex are pinned to immutable commits; the official EPA all-years CSV is versioned per build by archive SHA-256 and retrieval time. The pipeline validates source shape, minimum record counts, unique EPA IDs and SQLite integrity, then writes separate databases and manifests into `app/src/main/assets/data/`. The Android bridge searches both the existing generation/engine catalogue and the VehiclesDB make/model taxonomy, exposes selected ODbL model/generation/engine rows and raw per-engine EAV fields, and queries the offline OBDex DTC database. The Android app labels generic taxonomy separately from engine-level records and does not present this community database as OEM-verified fitment. Android CI regenerates the packaged open-data assets before packaging; the separate 60 MB ODbL catalog is downloaded at runtime from its pinned revision and checksum.

Pinned revisions currently used: VehiclesDB `3014ec614bb8b3dc4f2937558c9cbff5044bdd5a`; OBDex `9ba1ffa095f3140d9e21b985b322ddea3134bb60`.

## Sources eligible for first ingestion
- **VehiclesDB** — open make/model taxonomy under CC BY 4.0. Use its versioned `dist/catalog.sqlite` or `dist/vehicles.min.json`; preserve required attribution and upstream notices. It is a model catalogue, not a complete engine/repair database.
- **OBDex** — generic OBD-II DTC and PID data under CC0-1.0 for data. Keep the upstream data and code licenses distinct. Store its per-record source links and reviewed date.
- **FuelEconomy.gov (DOE/EPA)** — official all-model-year U.S. vehicle configuration and fuel-economy CSV. The site's disclaimer permits reuse of government-sponsored documents/data unless otherwise noted and requests the official credit line; third-party vehicle photographs and separately licensed media are excluded. The build downloads the official archive, records the archive/database SHA-256 and retrieval timestamp, validates schema/row count/SQLite integrity, and creates a separate `epa.sqlite`. It is useful for U.S.-market model-year, engine displacement, cylinder count, transmission, drivetrain, fuel type, standardized MPG, CO₂ and EV-range references. It is not repair data and must not be used to infer non-U.S. availability or exact real-world consumption.
- **NHTSA vPIC / recalls / complaints / investigations** — public US-market VIN, safety and complaint data. Do not present US results as global coverage.
- **Germany KBA FZ 10** — official new-registration series by make/model series under DL-DE/BY-2.0; useful for German-market model evidence, not engine-level repair specifications.
- **Japan MLIT recall notices** — official make/model/manufacturer recall notice index. MLIT warns that type/model matching may include vehicles outside the actual VIN range; final VIN eligibility must be confirmed with the manufacturer.
- **UK DVSA Vehicle Recalls Service** — official API documentation exists, but the API requires onboarding and is described for manufacturers to create/update recall records. It is not treated as an open public bulk dataset until DVSA confirms read access and redistribution rights.
- **EPA / fueleconomy.gov** — US-market fuel-economy and powertrain records; preserve model-year and configuration identifiers.
- **Existing vehicle-makes-models** — retain as a separate ODbL 1.0 database until legal review approves any combined derivative. Its upstream source attribution and share-alike obligations must travel with the database.
- **National open registers** — ingest only after the country-specific license and prescribed attribution are pinned. Germany KBA, UK DfT/DVLA, Netherlands RDW, Finland Traficom and other registers have different schemas and terms.

## Sources requiring permission or paid redistribution rights
- OEM workshop manuals, service procedures, wiring diagrams, connector views, torque tables, technical service bulletins and factory parts illustrations.
- ALLDATA, Autodata, HaynesPro, TecRMI and comparable commercial repair-data services. A technician subscription is not automatically a right to copy content into SJ Maintenance or redistribute it to app users.
- OBDb manufacturer-specific PID definitions: contact the project before shipping commercial products, as its repository explicitly requests this.
- OEM portals and dealer EPCs: authentication or public visibility does not grant redistribution rights.

## Media policy
- Do not scrape images from search engines or copy OEM diagrams without a license.
- Prefer CC0, public-domain or CC BY assets with retained author, source URL, license version and attribution. Keep CC BY-SA assets in a separately licensed asset collection; do not silently merge their terms into other databases.
- Every image must be linked to an exact vehicle/part context or explicitly marked generic. A generic illustration must never be shown as an exact vehicle-specific exploded view.
- Record image hash, dimensions, source page, author, license, retrieval date and model applicability.

## Data model and non-negotiable quality gates
- Stable canonical vehicle ID; never use display names as primary keys.
- Fitment key: make_id + model_id + generation_id + model_year range + market + engine/trim.
- Store units in SI internally; preserve original units and conversion method.
- Torque values must identify fastener/location, unit, tightening stage, angle, reuse rule and exact engine/vehicle applicability.
- Fluid capacities must distinguish dry fill, service refill, filter change and system capacity.
- A DTC definition is not a diagnosis. Show causes as hypotheses and require measured tests before repair recommendations.
- No inferred OEM torque, pinout, fluid capacity, wiring color or safety procedure.
- Keep source records separate where licenses are incompatible. In particular, do not merge ODbL and CC BY datasets into one derived database without a legal review.
- Automated checks: schema validation, duplicate detection, foreign-key checks, source URL checks, license checks, hash manifest, unit checks and sample human review.
- Failed or unknown license = excluded from distributable APK. Unknown technical applicability = clearly flagged, not shown as confirmed.

## Delivery sequence
1. Establish canonical vehicle taxonomy and a reproducible source manifest.
2. Bundle open, redistributable vehicle taxonomy and generic diagnostic data with version + SHA-256.
3. Add national safety/recall datasets with market filters and update cadence.
4. Add OEM/aftermarket specifications and repair data only under redistribution agreements.
5. Add parts fitment and exploded views with exact part/vehicle provenance.
6. Build a scheduled update pipeline that downloads to staging, validates, diffs, then publishes signed manifests.
7. Connect the Android app to the local indexes and expose coverage/provenance in every technical record.
8. Test offline installation, update rollback, search accuracy, Android device behavior and license notices.

## Release rule
A green CI build means code compiled. It does not mean data completeness, repair correctness, legal clearance, hardware compatibility or production readiness. Publish a data release only when its manifest, hashes, source notices and validation report are attached.

## OEM technical data contract for BMW, Mercedes-Benz, Audi and Porsche

The machine-readable contract is in `data/schemas/vehicle-technical-record.schema.json`; the current manufacturer/domain coverage is in `data/manufacturer-coverage.json`. These files establish the required record shape and prevent the application from presenting a brand-level catalogue as complete repair coverage.

Each technical record must bind to make, model, generation/platform where known, model-year range, market, engine code and transmission code where applicable. It must retain a source URL, document revision, retrieval timestamp, license status, content hash where available, review method and verification state.

The coverage matrix separates six domains: engine/transmission specifications; manufacturer DTCs; service schedules and fluids; torque specifications; wiring/connectors/fuses; and exploded parts/fitment. The four requested manufacturers currently have taxonomy-level identity only in this matrix. Generic OBD-II codes remain generic and are not relabelled as BMW/Mercedes/Audi/Porsche OEM definitions.

No engine output, oil capacity, fluid approval, service interval, tightening torque, fuse assignment, connector pinout or parts illustration is populated from guesswork. Exact OEM data requires an authorized OEM portal, licensed repair-data provider, or a source with explicit redistribution permission. Subscription access alone does not grant permission to bundle documents or images in the app.

The CI validator `scripts/validate_oem_coverage.py` enforces required domains, field contracts and anti-overclaim release gates. This is a data-quality foundation, not a claim that the requested OEM datasets have already been acquired.

## Official OEM portals and acquisition status (checked 2026-12-15)

These are the primary acquisition routes for the four priority manufacturers. They are registered in `data/sources.json` as **permission-required**, not as distributable datasets.

- **BMW Group AOS** — [aos.bmwgroup.com](https://aos.bmwgroup.com/). BMW describes AOS as the independent-workshop portal. Its applications include ISTA diagnosis, fault-code test plans, repair instructions, technical data and wiring diagrams, while AIR provides parts and labour information. Access is account/market dependent; BMW's North American information page directs users outside the US/Canada to the regional AOS portal.
- **Mercedes-Benz B2B Connect / XENTRY** — [b2bconnect.mercedes-benz.com](https://b2bconnect.mercedes-benz.com/). Mercedes-Benz workshop products include XENTRY WIS, operation-time information, tips and parts information. Eligibility, products and authorization depend on the market and workshop.
- **Audi erWin** — [erwin.audi.com](https://erwin.audi.com/erwin/showHome.do). The official portal describes VIN-specific vehicle information, workshop manuals, current-flow diagrams and maintenance tables. The legacy Audi erWin shop announces closure on **16 December 2026** and no new licenses from **15 December 2026**; confirm the replacement platform before purchasing or designing an integration.
- **Porsche PCSS / TSI** — [PCSS TSI](https://pcss-tsi.porsche.com/landing/static/US/start). Porsche describes access for eligible independent workshops through PPN; most functions are fee-based and time-limited. Security-relevant diagnostic information may require additional accreditation and equipment.

Official portal access is not equivalent to a redistribution license. The current app therefore does not scrape, mirror, or bundle paid OEM manuals, wiring diagrams, parts drawings, or diagnostic definitions. To ship these records inside SJ Maintenance, a separate written redistribution agreement or a source license explicitly permitting redistribution is required. The app's technical library now stores generation/platform, engine code, transmission code, market, document revision, source and rights alongside each imported document, so user-provided or separately licensed material can be matched more precisely.

Reference pages:
- BMW AOS scope and regional access: https://aos.bmwgroup.com/ and https://bmwtechinfo.bmwgroup.com/tisUI/assets/site_information.pdf
- Mercedes-Benz XENTRY workshop information: https://www.mercedes-benz.com.hk/en/passengercars/services/xentry.html
- Audi erWin terms and transition notice: https://audi.erwin-store.com/erwin/showTermsOfBusiness.do
- Porsche PCSS access and subscription prerequisites: https://pcss-tsi.porsche.com/landing/static/US/start



## Strict technical-record catalog contract (schema v2)

The machine-readable catalog is `data/technical-records/catalog.json`; its contract is `data/schemas/vehicle-technical-record.schema.json`. The catalog is deliberately empty until verified, source-authorized records are available. An empty catalog is preferable to guessed torque values, oil capacities, wiring pinouts or part fitment.

Each technical record is tied to a make/model, model-year range, market and an exact configuration identifier (generation, platform, engine or transmission as appropriate). Data types have field-level checks:
- torque values include fastener location/thread, tightening stages, reuse rule and lubrication condition;
- fluid capacities distinguish dry fill, service refill, filter-change and total-system capacity, with the fluid specification/approval and fill condition;
- wiring/connector/fuse and parts records require revision/hash and exact vehicle applicability;
- diagnostic definitions distinguish generic OBD from manufacturer-specific module definitions and require a test plan;
- document-backed records require SHA-256 provenance.

The release validator is fail-closed. A `shippable` record requires an explicit `approved_for_redistribution` source-registry status, explicit redistribution permission on the record, verified evidence and exact applicability. A technician login, subscription, public URL or successful API response is not a redistribution license. User-owned or privately licensed content remains local-only and is not included in distributable bundles.
