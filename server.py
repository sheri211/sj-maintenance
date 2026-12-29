from __future__ import annotations
import json
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
DB = ROOT / "data" / "vehicles.sqlite"
HOST, PORT = "127.0.0.1", 4173

class Handler(BaseHTTPRequestHandler):
    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(200, {"ok": True, "database_installed": DB.exists()})
            return
        if parsed.path == "/api/search":
            query = parse_qs(parsed.query).get("q", [""])[0].strip()
            if len(query) < 2:
                self.send_json(200, {"items": []})
                return
            if not DB.exists():
                self.send_json(503, {"error": "Database missing. Run scripts/download_vehicle_db.py."})
                return
            db = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
            db.row_factory = sqlite3.Row
            try:
                like = "%" + query + "%"
                rows = db.execute("""
                    SELECT m.name AS make, mo.name AS model, mo.year_start, mo.year_end,
                           COUNT(DISTINCT g.id) AS generations, COUNT(DISTINCT e.id) AS engines
                    FROM makes m JOIN models mo ON mo.make_id=m.id
                    LEFT JOIN generations g ON g.model_id=mo.id
                    LEFT JOIN engines e ON e.generation_id=g.id
                    WHERE m.name LIKE ? OR mo.name LIKE ?
                    GROUP BY m.id, mo.id ORDER BY m.name, mo.name LIMIT 100
                """, (like, like)).fetchall()
                self.send_json(200, {"items": [dict(row) for row in rows], "limit": 100})
            except sqlite3.Error as exc:
                self.send_json(500, {"error": "Database query failed: " + str(exc)})
            finally:
                db.close()
            return
        if parsed.path == "/":
            self.path = "/index.html"
        target = (ROOT / "app" / self.path.lstrip("/")).resolve()
        app_root = (ROOT / "app").resolve()
        if app_root not in target.parents or not target.is_file():
            self.send_error(404)
            return
        kind = {".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8"}.get(target.suffix, "application/octet-stream")
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        print("[SJ] " + (fmt % args))

if __name__ == "__main__":
    print(f"SJ Maintenance: http://{HOST}:{PORT}")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
