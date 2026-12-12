import json
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from musky_runtime.api import create_handler
from musky_runtime import Runtime


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        runtime = Runtime(Path(self.temp.name) / "api.db")
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), create_handler(runtime, "test-token"))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp.cleanup()

    def request(self, path, method="GET", body=None, token="test-token"):
        data = json.dumps(body).encode() if body is not None else None
        headers = {"Authorization": f"Bearer {token}"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        req = Request(self.base + path, data=data, headers=headers, method=method)
        try:
            with urlopen(req) as response:
                return response.status, json.loads(response.read())
        except HTTPError as exc:
            return exc.code, json.loads(exc.read())

    def test_health_and_authentication(self):
        self.assertEqual(self.request("/health")[0], 200)
        self.assertEqual(self.request("/api/runs", token="wrong")[0], 401)

    def test_create_get_events_and_cancel_run(self):
        status, created = self.request("/api/runs", "POST", {
            "title": "UI smoke test", "steps": ["Inspect", "Verify"]
        })
        self.assertEqual(status, 201)
        run_id = created["run"]["id"]
        self.assertEqual(self.request(f"/api/runs/{run_id}")[0], 200)
        self.assertEqual(self.request(f"/api/runs/{run_id}/events")[0], 200)
        self.assertEqual(self.request(f"/api/runs/{run_id}/cancel", "POST", {})[0], 200)

    def test_invalid_run_payload(self):
        self.assertEqual(self.request("/api/runs", "POST", {"title": "Missing steps"})[0], 400)


if __name__ == "__main__":
    unittest.main()
