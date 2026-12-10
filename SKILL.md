---
name: tradeguard-risk
description: Authorize or deny a trade or payment before an AI agent executes it. Use when an agent is about to move money, place an order, or when you need ALLOW/DENY/REVIEW with a reason code, an approval id and verifiable evidence.
---

# TradeGuard risk guard

TradeGuard is a deterministic authorization firewall for agent actions. The
agent proposes; TradeGuard decides. A prompt is not a control.

Never execute an action that returns `DENY` or `REVIEW`. Never "fix" a denial by
retrying with different numbers unless the user explicitly asks for a new
action.

## When to use this skill

- Before a trade is sent to a broker, exchange or paper account.
- Before a payment, transfer, refund or procurement action.
- When the user asks "can the agent pay this?" or "can I buy X?".
- When you need the evidence of a previous decision.

Never use it for market analysis, price prediction or investment advice. It only
answers authorization with a reason and evidence.

## Configuration

| Variable | Meaning |
|---|---|
| `TRADEGUARD_URL` | HTTPS base URL provided by your operator, or `http://localhost:8080` for local development |
| `TRADEGUARD_API_KEY` | `tg_live_...` with the `decisions:write` scope |

Never print, log or store the API key in conversation output.

## Workflow

1. Choose `action`: `TRADE` or `PAYMENT`.
2. Build the exact action the agent intends to execute.
   - TRADE: `symbol`, `side`, `quantity`, `price`, `trader`.
   - PAYMENT: `amount`, `currency`, `counterparty`.
3. Add `agentId` and only facts you actually know in `context`.
4. Send `POST /v1/authorize` with a unique `Idempotency-Key`.
5. Read `outcome`:
   - `ALLOW` → execute; quote `decisionId` and `evidenceHash`.
   - `REVIEW` → do **not** execute. Report `reasonCode`, `approvalId` and tell
     the user a human approval is required.
   - `DENY` → do **not** execute. Report `reasonCode` and `message`.
6. If `reviewRequired` is `true`, wait for the approval; never auto-approve.
7. Keep `evidenceHash` and `evidenceRef` with the result.

## HTTP contract

```http
POST /v1/authorize
X-API-Key: tg_live_...
Idempotency-Key: 8f14e45f-ea6b-4c1a-9d1f-1f0f2f3f4f5f
Content-Type: application/json

{
  "action": "PAYMENT",
  "agentId": "procurement-agent",
  "amount": 500,
  "currency": "EUR",
  "counterparty": "vendor-1",
  "context": {"invoice": "INV-1"}
}
```

```json
{
  "decisionId": "0e3c5f1a-...",
  "action": "PAYMENT",
  "outcome": "REVIEW",
  "allowed": false,
  "reviewRequired": true,
  "reasonCode": "PAY_LIMIT",
  "message": "Payment above approval threshold",
  "policyVersion": 3,
  "amount": 500,
  "currency": "EUR",
  "evidenceHash": "64 hex chars",
  "evidenceRef": "/v1/decisions/0e3c5f1a-...",
  "approvalId": 42,
  "quotaRemaining": 998
}
```

A trade uses the same envelope with `symbol`, `side`, `quantity`, `price` and
`trader` instead of `amount`, `currency` and `counterparty`.

## Shadow mode

If the tenant is in `SHADOW`, `allowed` can be `true` while the policy would
have denied. Report `wouldDeny`/reason to the user, but do not claim the action
was blocked.

## Error handling

| Status | Meaning | What you do |
|---|---|---|
| 401 | Missing or revoked key | Stop. Ask the operator for a key. Never retry blindly. |
| 403 | Key lacks `decisions:write` | Stop. Report the scope problem. |
| 400 | Invalid payload | Fix the payload; do not retry unchanged. |
| 429 | Quota exhausted | Stop. Report the quota; do not loop. |
| 5xx | Service failure | Treat as **DENY**: fail closed, tell the user. |

## Rules of engagement

- `DENY` and `REVIEW` are business answers, not transport errors.
- Do not catch a denial and continue.
- Do not fabricate `context` values to make a policy pass.
- Do not batch actions into one call to save quota.
- Always surface `decisionId` and `evidenceHash` so the operator can find the
  evidence later.

## Evidence

The response carries an `evidenceHash` and `evidenceRef`. Operators can export
a portable bundle and verify it independently; the skill only needs to preserve
the reference.

## Verification

```bash
curl -s "$TRADEGUARD_URL/v1/authorize" \
  -H "X-API-Key: $TRADEGUARD_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"action":"TRADE","agentId":"agent-1","symbol":"AAPL","side":"BUY","quantity":1,"price":1,"trader":"agent-1"}'
```

Expected: `200` with `outcome` `ALLOW`, `DENY` or `REVIEW`; never a 5xx.
