import unittest

from tradeguard import TradeGuardClient


class UrlValidationTest(unittest.TestCase):
    def test_accepts_https(self):
        client = TradeGuardClient("https://api.tradeguard.example", "tg_live_test")
        self.assertTrue(client)

    def test_accepts_http_on_localhost(self):
        for url in ("http://localhost:8080", "http://127.0.0.1:8080"):
            client = TradeGuardClient(url, "tg_live_test")
            self.assertTrue(client)

    def test_rejects_plain_http_remote(self):
        with self.assertRaises(ValueError) as context:
            TradeGuardClient("http://api.tradeguard.example", "tg_live_test")
        self.assertIn("HTTPS", str(context.exception))

    def test_rejects_unknown_scheme(self):
        with self.assertRaises(ValueError):
            TradeGuardClient("ftp://api.tradeguard.example", "tg_live_test")

    def test_rejects_bad_key(self):
        with self.assertRaises(ValueError):
            TradeGuardClient("https://api.tradeguard.example", "not-a-key")


if __name__ == "__main__":
    unittest.main()
