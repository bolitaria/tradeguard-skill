# Python SDK

Dependency-free client (standard library only) for the v1 API.

```bash
pip install -e sdk/python   # or copy the tradeguard/ folder into your project
```

```python
import os
from tradeguard import TradeGuardClient, Denied

client = TradeGuardClient(
    base_url=os.environ.get("TRADEGUARD_URL", "http://localhost:8080"),
    api_key=os.environ["TRADEGUARD_API_KEY"],
)

decision = client.check_trade(
    symbol="AAPL", quantity=100, price=150.0, trader="trader1",
    context={"in_session": True},
    idempotency_key=client.new_idempotency_key(),
)

if not decision.allowed:
    raise Denied(decision)          # or: decision.require_allowed()
print(decision.decision_id, decision.reason_code, decision.quota_remaining)
```

Typed errors: `Unauthorized` (401), `Forbidden` (403), `QuotaExceeded` (429) and
`TradeGuardError` for everything else. A `DENY` is **not** a transport error: it
is returned as a `Decision` with `allowed == False`.

The client refuses plain `http://` unless the host is `localhost`, `127.0.0.1`
or `::1`: an API key over plaintext is a leaked key.
