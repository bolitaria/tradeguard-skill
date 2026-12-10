import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from tradeguard import TradeGuardClient


class _Handler(BaseHTTPRequestHandler):
    request_body = None

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        type(self).request_body = json.loads(self.rfile.read(length))
        payload = json.dumps({
            "decisionId": "a-1", "action": "PAYMENT", "outcome": "REVIEW",
            "allowed": False, "reviewRequired": True, "reasonCode": "PAY_LIMIT",
            "message": "Payment limit", "policyVersion": 2, "amount": 500,
            "currency": "EUR", "evidenceHash": "a" * 64,
            "evidenceRef": "/v1/decisions/a-1", "approvalId": 42,
            "quotaRemaining": 99, "agentId": "agent-1",
        }).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


class AuthorizeTest(unittest.TestCase):
    def test_authorize_payment(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            client = TradeGuardClient(f"http://127.0.0.1:{server.server_port}", "tg_live_test")
            result = client.authorize(action="PAYMENT", agent_id="agent-1",
                                      amount=500, currency="EUR", counterparty="vendor-1")
            self.assertEqual(result.outcome, "REVIEW")
            self.assertTrue(result.review_required)
            self.assertEqual(result.approval_id, 42)
            self.assertEqual(result.evidence_hash, "a" * 64)
            self.assertEqual(_Handler.request_body["action"], "PAYMENT")
            self.assertEqual(_Handler.request_body["amount"], 500)
        finally:
            server.shutdown()
            server.server_close()
