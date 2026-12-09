# SDK de Python

Cliente sin dependencias (solo biblioteca estándar) para la API v1.

```bash
pip install -e sdk/python   # o copia la carpeta tradeguard/ a tu proyecto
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
    raise Denied(decision)          # o: decision.require_allowed()
print(decision.decision_id, decision.reason_code, decision.quota_remaining)
```

Errores tipados: `Unauthorized` (401), `Forbidden` (403), `QuotaExceeded` (429)
y `TradeGuardError` para el resto. Un `DENY` **no** es un error de transporte:
se devuelve como `Decision` con `allowed == False`.
