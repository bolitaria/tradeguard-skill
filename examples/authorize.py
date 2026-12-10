"""Authorize a payment and print the evidence reference."""

import os
import sys

from tradeguard import TradeGuardClient, TradeGuardError

base_url = os.environ.get("TRADEGUARD_URL", "http://localhost:8080")
api_key = os.environ.get("TRADEGUARD_API_KEY", "")

if not api_key:
    print("TRADEGUARD_API_KEY is missing. Export your tg_live_... key.")
    sys.exit(1)

client = TradeGuardClient(base_url=base_url, api_key=api_key)

try:
    authorization = client.authorize(
        action="PAYMENT",
        agent_id="procurement-agent",
        amount=500,
        currency="EUR",
        counterparty="vendor-1",
        context={"invoice": "INV-1"},
        idempotency_key=client.new_idempotency_key(),
    )
except TradeGuardError as error:
    print(f"Could not reach the engine: {error}")
    sys.exit(1)

print(f"{authorization.outcome:<6} decisionId={authorization.decision_id} "
      f"evidenceHash={authorization.evidence_hash} "
      f"review={authorization.review_required} approval={authorization.approval_id}")

if authorization.outcome != "ALLOW":
    print(f"The agent must NOT execute: {authorization.reason_code} "
          f"{authorization.message}")
    sys.exit(2)

print("The agent may execute; keep the decisionId and evidenceHash.")
