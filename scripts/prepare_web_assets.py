"""Copy the web application into a folder used by one of the platform builds.

Usage: python scripts/prepare_web_assets.py <output-folder> [--with-data]

--with-data also exports the open datasets for builds that have no Android database bridge.
Run scripts/build_open_data_bundle.py first.
"""
from __future__ import annotations

import base64
import json
import shutil
import sqlite3
import sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1] / "app"
DATA = APP / "src" / "main" / "assets" / "data"
DTC_FIELDS = ["code", "category", "title_en", "title_de", "description_en", "components_json", "causes_json",
              "symptoms_json", "sources_json", "reviewed"]
FILES = [
    "index.html", "styles.css", "sj-iran-models.js", "sj-data.js", "sj-cloud-sync.js", "app.js", "sj-ui.js", "sj-garage.js", "sj-workshop.js",
    "sj-ai-knowledge.js", "sj-local-ai.js", "sj-ai.js", "manifest.webmanifest", "sw.js", "icon.svg",
    "fonts/vazirmatn-arabic-wght-normal.woff2", "fonts/vazirmatn-latin-wght-normal.woff2", "fonts/OFL.txt",
]


def write_json(path: Path, value) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def export_data(out: Path, source: Path = DATA) -> None:
    """Turn the pinned open datasets into small JSON files the web code can load on demand."""
    out.mkdir(parents=True, exist_ok=True)
    for name in ("manifest.json", "vehicles.min.json"):
        shutil.copyfile(source / name, out / name)
    db = sqlite3.connect((source / "obdex.sqlite").resolve().as_uri() + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    try:
        families: dict[str, list] = {}
        titles = {}
        for record in db.execute(f"SELECT {','.join(DTC_FIELDS)} FROM dtc ORDER BY code"):
            row = {}
            for field in DTC_FIELDS:
                if field.endswith("_json"):
                    value = json.loads(record[field] or "[]")
                    name = field[:-5]
                    if name == "causes":
                        value = [{"id": c.get("id"), "likelihood": c.get("likelihood"),
                                  "label": {"en": (c.get("label") or {}).get("en", "")}} for c in value]
                    elif name == "symptoms":
                        value = [{"en": x.get("en", "")} for x in value]
                    row[name] = value
                else:
                    row[field] = record[field]
            families.setdefault(row["code"][:2], []).append(row)
            titles[row["code"]] = row["title_en"]
        for prefix, rows in families.items():
            write_json(out / f"dtc-{prefix}.json", rows)
        write_json(out / "dtc-index.json", titles)
        pids = []
        for record in db.execute("SELECT * FROM pids ORDER BY mode,pid"):
            row = dict(record)
            row["range"] = json.loads(row.pop("range_json") or "null")
            row["sources"] = json.loads(row.pop("sources_json") or "[]")
            pids.append(row)
        write_json(out / "pids.json", pids)
    finally:
        db.close()


def prepare(out: Path, with_data: bool = False) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for name in FILES:
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(APP / name, target)
    encoded = (APP / "brand" / "sj-maintenance-launcher.webp.base64").read_text(encoding="ascii")
    (out / "icon.webp").write_bytes(base64.b64decode(encoded.strip(), validate=True))
    if with_data:
        export_data(out / "data")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--with-data"]
    if len(args) != 1:
        sys.exit(__doc__)
    prepare(Path(args[0]), "--with-data" in sys.argv)
