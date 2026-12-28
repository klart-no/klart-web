"""Only generated files and an ephemeral key. No external endpoints or database."""
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch
import snapshot as s


class FakeS3(BaseHTTPRequestHandler):
    objects = {}

    def log_message(self, *args):
        pass

    def send_file(self, body=False):
        data = self.objects.get(self.path)
        if data is None:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", str(0 if self.command == "PUT" else len(data)))
        self.send_header("ETag", '"' + hashlib.md5(data, usedforsecurity=False).hexdigest() + '"')
        self.send_header("Last-Modified", self.date_time_string())
        self.end_headers()
        if body:
            self.wfile.write(data)

    def do_PUT(self):
        self.objects[self.path] = self.rfile.read(int(self.headers["Content-Length"]))
        self.send_file()

    def do_HEAD(self):
        self.send_file()

    def do_GET(self):
        self.send_file(True)


class BackupTest(unittest.TestCase):
    def test_seal_upload_fetch_and_recover(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {}, clear=True):
            root = Path(tmp)
            os.environ.update(PATH="/usr/bin:/bin", HOME=tmp,
                              RCLONE_CONFIG=str(root / "rclone.conf"))
            key, cert = root / "private.pem", root / "public.pem"
            s.run("openssl", "req", "-x509", "-newkey", "rsa:3072", "-nodes", "-days", "2",
                  "-subj", "/CN=synthetic", "-keyout", key, "-out", cert)
            folder = root / "example"
            folder.mkdir()
            (folder / "records.dump").write_bytes(b"synthetic records")
            for bucket in s.BUCKETS:
                directory = folder / "media" / bucket
                directory.mkdir(parents=True)
                (directory / "image.jpg").write_bytes(os.urandom(2000))
            sealed = s.seal(folder,root,cert)
            self.assertNotIn(b"synthetic records",sealed.read_bytes())
            with ThreadingHTTPServer(("127.0.0.1",0),FakeS3) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                Path(os.environ["RCLONE_CONFIG"]).write_text(
                    "[vault]\ntype=s3\nprovider=Other\nno_check_bucket=true\n"
                    "access_key_id=example\nsecret_access_key=example\n"
                    f"endpoint=http://127.0.0.1:{server.server_port}\n")
                try:
                    s.publish(sealed, "vault:private-test/nordicoccasions")
                finally:
                    server.shutdown()
            returned = root / "returned.cms"
            (root / "verify").mkdir()
            restored = s.unpack(returned,root / "verify",key)
            self.assertEqual(s.checksums(restored),s.checksums(folder))
            corrupted = bytearray(returned.read_bytes())
            corrupted[len(corrupted)//2] ^= 1
            returned.write_bytes(corrupted)
            (root / "broken").mkdir()
            with self.assertRaises(subprocess.CalledProcessError):
                s.unpack(returned,root / "broken",key)


    def test_missing_media_stops_backup(self):
        inv = {"buckets":["no-wedding-photos"],"files":[["no-wedding-photos","x.jpg",3,"now"]]}
        with tempfile.TemporaryDirectory() as tmp, patch.object(s,"inventory",return_value=inv), patch.object(s,"run"):
            with self.assertRaisesRegex(ValueError,"Storage"):
                s.capture(Path(tmp))

    def test_unreviewed_bucket_stops_backup(self):
        with patch.object(s,"run",return_value=b'{"buckets":["other"]}'):
            with self.assertRaisesRegex(ValueError,"Unreviewed"):
                s.inventory()


if __name__ == "__main__":
    unittest.main()
