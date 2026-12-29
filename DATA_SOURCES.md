# Data sources and licensing

## Vehicle catalog and engine specifications
- Project: https://github.com/gor3a/vehicle-makes-models
- SQLite artifact: https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/vehicles.sqlite
- Data license: Open Database License (ODbL) v1.0
- Upstream code license: MIT; this does not replace the data license.

The upstream project documents makes, models, generations, engine variants and raw key/value engine specifications. Its published README reports 216 makes, 3,640 models, 8,102 generations and 31,520 engine variants; counts can change with future releases.

Attribution identified by the upstream project:
- vehicle-makes-models project
- autoevolution.com as the upstream source named by that project
- Link to the upstream repository
- Indication of modifications, if any

ODbL has attribution and share-alike obligations for publicly used adapted databases. Full terms: https://opendatacommons.org/licenses/odbl/1-0/

## Limitations
This catalog is not an authoritative repair manual. It does not guarantee exact fitment for every VIN, market, trim or production date. Validate service and parts data against manufacturer documentation or another traceable source.

The dataset license does not grant rights to OEM logos, vehicle photographs, service-manual pages, wiring diagrams or exploded parts illustrations. Do not redistribute those assets without a suitable license.

## Complementary sources for future ingestion
- NHTSA vPIC: https://vpic.nhtsa.dot.gov/ — VIN decoding and manufacturer-reported data, with U.S.-market scope and limitations.
- VehiclesDB: https://github.com/vehiclesdb/vehiclesdb — separate CC BY 4.0 taxonomy. Review its current attribution kit and schema before merging.

Do not merge datasets blindly. Normalize names, preserve source IDs, record market and model-year scope, and retain provenance per record.
