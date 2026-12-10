---
name: tradeguard-risk
description: Validate trading orders against a deterministic pre-trade risk policy before an agent executes them. Use whenever an agent is about to place, size or forward an order, when a user asks whether a trade is allowed, or when you need the audit evidence of a previous decision.
---

# TradeGuard risk guard

TradeGuard is a deterministic risk firewall. You propose an order; TradeGuard
decides. Never execute an order that the API denied, and never "fix" a denial by
retrying with different numbers unless the user explicitly asks for a new order.

## When to use this skill

- Before any action that sends an order to a broker, exchange or paper account.
- When the user asks "can I buy/sell X?" and a risk policy is configured.
- When you need to explain why a previous order was rejected.
- Never for market analysis or price prediction: this skill only answers
  allow/deny with a reason code and an audit id.

## Configuration

| Variable | Meaning |
|---|---|
| `TRADEGUARD_URL` | Base URL, e.g. `https://api.tradeguard.clearandfound.com` |
| `TRADEGUARD_API_KEY` | `tg_live_...` key with the `decisions:write` scope |

Never print, log or store the API key in conversation output.

## Workflow

1. Build the request with the exact order the agent intends to send:
   `symbol`, `side` (`BUY`/`SELL`), `quantity`, `price`, `trader`.
2. Add `context` only with facts you actually know (for example
   `{"in_session": true, "account": "A-123"}`). Never invent values: a missing
   fact must stay missing so the policy can deny on it.
3. Send `POST /v1/decisions` with a unique `Idempotency-Key` (one per order).
4. Read `decision`:
   - `ALLOW` → the order may proceed. Quote `decisionId` in your final answer.
   - `DENY` → do **not** execute. Report `reasonCode` and `message`.
5. If `shadow` is `true`, the tenant is observing: `decision` is `ALLOW` but
   `wouldDeny` tells what the policy thinks. Mention it to the user.

## HTTP contract

```http
POST /v1/decisions
X-API-Key: tg_live_...
Idempotency-Key: 8f14e45f-ea6b-4c1a-9d1f-1f0f2f3f4f5f
Content-Type: application/json

{
  "symbol": "AAPL",
  "side": "BUY",
  "quantity": 100,
  "price": 150.00,
  "trader": "trader1",
  "context": { "in_session": true }
}
```

```json
{
  "decisionId": "0e3c...",
  "decision": "DENY",
  "wouldDeny": true,
  "shadow": false,
  "reasonCode": "MAX_NOTIONAL",
  "message": "Order above desk limit",
  "policyVersion": 3,
  "notional": 15000.00,
  "quotaRemaining": 998
}
```

## Error handling

| Status | Meaning | What you do |
|---|---|---|
| 401 | Missing or revoked key | Stop. Ask the operator for a key. Never retry blindly. |
| 403 | Key lacks `decisions:write` | Stop. Report the scope problem. |
| 400 | Invalid payload or unsafe policy | Fix the payload; do not retry unchanged. |
| 429 | Monthly quota exhausted | Stop. Report the quota; do not loop. |
| 5xx | Service failure | Treat as **DENY**: fail closed, tell the user. |

## Rules of engagement

- A `DENY` is a business answer, not an error: do not catch it and continue.
- Do not batch orders into one call to "save quota"; each order is a decision.
- Do not fabricate `context` values to make a policy pass.
- Always surface `decisionId` so the operator can find the evidence later.

## Verification

```bash
curl -s "$TRADEGUARD_URL/v1/decisions" \
  -H "X-API-Key: $TRADEGUARD_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"symbol":"AAPL","side":"BUY","quantity":1,"price":1,"trader":"trader1"}'
```

Expected: `200` with `decision` either `ALLOW` or `DENY`, never a 5xx.
