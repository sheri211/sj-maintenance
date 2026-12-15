# SJ Maintenance

Offline-capable vehicle catalog foundation. The first integration imports a normalized SQLite database from vehicle-makes-models.

## Windows quick start
1. Install Python 3.10+.
2. In PowerShell, from the repository folder run:
   py .\scripts\download_vehicle_db.py
   py .\server.py
3. Open http://127.0.0.1:4173

The downloader validates SQLite integrity and required tables before installing the database. Once installed, catalog searches run locally.

## Included
- Local Python HTTP server and read-only search API.
- Persian/English responsive catalog interface.
- SQLite importer with integrity checks and atomic replacement.
- Data provenance and licensing documentation.

## Scope
The upstream catalog includes makes, models, generations, engine variants and raw engine specifications. It is not a complete repair manual and does not provide complete OEM parts catalogs, wiring diagrams, service bulletins, exploded diagrams or licensed photographs. Those require separate verified sources and redistribution rights. Missing specifications are not fabricated.

## License
The upstream database is ODbL 1.0. Adapted database redistribution may trigger attribution and share-alike obligations. Review DATA_SOURCES.md before commercial distribution.

## Tests
Run: py -m unittest discover -s tests -v
