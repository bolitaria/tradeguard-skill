import json
import threading
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from tradeguard import (
    Forbidden,
    QuotaExceeded,
    RateLimited,
    TradeGuardClient,
    TradeGuardError,
    Unauthorized,
)


class _Handler(BaseHTTPRequestHandler):
    def _respond(self):
        payload = json.dumps(self.server.payload).encode()
        self.send_response(self.server.status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        for key, value in self.server.extra_headers.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(payload)

    do_GET = _respond
    do_POST = _respond

    def log_message(self, *args):
        pass


@contextmanager
def stub(status, payload, headers=None):
    server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
    server.status = status
    server.payload = payload
    server.extra_headers = headers or {}
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()


class UrlValidationTest(unittest.TestCase):
    def test_accepts_https(self):
        client = TradeGuardClient("https://api.tradeguard.clearandfound.com", "tg_live_test")
        self.assertTrue(client)

    def test_accepts_http_on_localhost(self):
        for url in ("http://localhost:8080", "http://127.0.0.1:8080"):
            client = TradeGuardClient(url, "tg_live_test")
            self.assertTrue(client)

    def test_rejects_plain_http_remote(self):
        with self.assertRaises(ValueError) as context:
            TradeGuardClient("http://api.tradeguard.clearandfound.com", "tg_live_test")
        self.assertIn("HTTPS", str(context.exception))

    def test_rejects_unknown_scheme(self):
        with self.assertRaises(ValueError):
            TradeGuardClient("ftp://api.tradeguard.clearandfound.com", "tg_live_test")

    def test_rejects_bad_key(self):
        with self.assertRaises(ValueError):
            TradeGuardClient("https://api.tradeguard.clearandfound.com", "not-a-key")


class ErrorMappingTest(unittest.TestCase):
    def test_401_is_unauthorized(self):
        with stub(401, {"error": "Unauthorized", "message": "Invalid API key"}) as url:
            with self.assertRaises(Unauthorized):
                TradeGuardClient(url, "tg_live_test").usage()

    def test_403_is_forbidden(self):
        with stub(403, {"error": "Forbidden", "details": ["Missing scope"]}) as url:
            with self.assertRaises(Forbidden) as context:
                TradeGuardClient(url, "tg_live_test").usage()
            self.assertIn("Missing scope", str(context.exception))

    def test_429_quota_is_not_rate_limit(self):
        body = {"error": "Quota exceeded",
                "details": ["Monthly decision quota exhausted for this tenant"]}
        with stub(429, body) as url:
            with self.assertRaises(QuotaExceeded) as context:
                TradeGuardClient(url, "tg_live_test").check_trade(
                    symbol="AAPL", quantity=1, price=100, trader="t")
            self.assertIn("Monthly decision quota", str(context.exception))

    def test_429_rate_limit_exposes_retry_after(self):
        with stub(429, {"error": "Rate limit exceeded"}, {"Retry-After": "7"}) as url:
            with self.assertRaises(RateLimited) as context:
                TradeGuardClient(url, "tg_live_test").check_trade(
                    symbol="AAPL", quantity=1, price=100, trader="t")
            self.assertEqual(context.exception.retry_after, 7.0)

    def test_500_is_a_generic_error(self):
        with stub(500, {"error": "Internal error"}) as url:
            with self.assertRaises(TradeGuardError) as context:
                TradeGuardClient(url, "tg_live_test").usage()
            self.assertIn("HTTP 500", str(context.exception))

    def test_notional_is_a_number(self):
        body = {
            "decisionId": "d-1", "decision": "ALLOW", "wouldDeny": False,
            "shadow": True, "reasonCode": None, "message": None,
            "policyVersion": 1, "notional": 15000.0, "quotaRemaining": 99,
        }
        with stub(200, body) as url:
            decision = TradeGuardClient(url, "tg_live_test").check_trade(
                symbol="AAPL", quantity=1, price=100, trader="t")
            self.assertIsInstance(decision.notional, float)
            self.assertEqual(decision.notional, 15000.0)


if __name__ == "__main__":
    unittest.main()
