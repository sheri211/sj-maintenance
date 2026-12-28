import hashlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from scripts import build_open_data_bundle as builder


class HttpResponse(io.BytesIO):
    status = 200

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        self.close()


class DownloadRetryTests(unittest.TestCase):
    def test_transient_503_retries_and_only_then_replaces_destination(self):
        payload = b"pinned-public-data"
        calls = 0

        def fake_open(_request, timeout=90):
            nonlocal calls
            calls += 1
            if calls < 3:
                raise HTTPError("https://example.invalid/data", 503, "upstream busy", {}, None)
            return HttpResponse(payload)

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "bundle.json"
            target.write_bytes(b"old-valid-file")
            with patch.object(builder.urllib.request, "urlopen", side_effect=fake_open), patch.object(builder.time, "sleep") as sleep:
                digest = builder.download("https://example.invalid/data", target, limit=1024)
            self.assertEqual(calls, 3)
            self.assertEqual(target.read_bytes(), payload)
            self.assertEqual(digest, hashlib.sha256(payload).hexdigest())
            self.assertEqual(sleep.call_count, 2)

    def test_permanent_404_is_not_retried(self):
        calls = 0

        def fake_open(_request, timeout=90):
            nonlocal calls
            calls += 1
            raise HTTPError("https://example.invalid/missing", 404, "not found", {}, None)

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "bundle.json"
            target.write_bytes(b"old-valid-file")
            with patch.object(builder.urllib.request, "urlopen", side_effect=fake_open), patch.object(builder.time, "sleep") as sleep:
                with self.assertRaises(HTTPError):
                    builder.download("https://example.invalid/missing", target, limit=1024)
            self.assertEqual(calls, 1)
            self.assertEqual(sleep.call_count, 0)
            self.assertEqual(target.read_bytes(), b"old-valid-file")

    def test_failed_partial_download_does_not_replace_existing_destination(self):
        class PartialResponse(HttpResponse):
            def read(self, size=-1):
                if not hasattr(self, "sent"):
                    self.sent = True
                    return b"partial"
                raise OSError("connection reset")

        calls = 0

        def fake_open(_request, timeout=90):
            nonlocal calls
            calls += 1
            return PartialResponse()

        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "bundle.json"
            target.write_bytes(b"old-valid-file")
            with patch.object(builder.urllib.request, "urlopen", side_effect=fake_open), patch.object(builder.time, "sleep"):
                with self.assertRaises(OSError):
                    builder.download("https://example.invalid/reset", target, limit=1024)
            self.assertEqual(calls, 5)
            self.assertEqual(target.read_bytes(), b"old-valid-file")


if __name__ == "__main__":
    unittest.main()
