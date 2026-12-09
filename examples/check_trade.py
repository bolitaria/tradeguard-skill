"""Primera llamada al motor: valida una orden y explica el resultado."""

import os
import sys

from tradeguard import Denied, TradeGuardClient, TradeGuardError

base_url = os.environ.get("TRADEGUARD_URL", "http://localhost:8080")
api_key = os.environ.get("TRADEGUARD_API_KEY", "")

if not api_key:
    print("Falta TRADEGUARD_API_KEY. Exporta tu clave tg_live_...")
    sys.exit(1)

client = TradeGuardClient(base_url=base_url, api_key=api_key)

try:
    decision = client.check_trade(
        symbol="AAPL",
        quantity=100,
        price=150.0,
        trader="agent-1",
        context={"in_session": True},
        idempotency_key=client.new_idempotency_key(),
    )
except TradeGuardError as error:
    print(f"No se pudo consultar el motor: {error}")
    sys.exit(1)

print(f"{decision.decision:<6} decisionId={decision.decision_id} "
      f"reason={decision.reason_code} quotaRemaining={decision.quota_remaining}")

if not decision.allowed:
    print(f"El agente NO debe ejecutar: {decision.message}")
    sys.exit(2)

print("El agente puede ejecutar; guarda el decisionId como evidencia.")
