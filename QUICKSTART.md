# Quickstart (5 minutes)

## 1. Get a key

Your operator gives you:

- `TRADEGUARD_URL` — the engine base URL;
- `TRADEGUARD_API_KEY` — a `tg_live_...` key with `decisions:write`.

For local development, run the engine at `http://localhost:8080`.

## 2. Configure

```bash
export TRADEGUARD_URL=http://localhost:8080
export TRADEGUARD_API_KEY=tg_live_your_key
```

## 3. Authorize a payment

```bash
PYTHONPATH=sdk/python python3 examples/authorize.py
```

The example asks for a 500 EUR payment and prints `ALLOW`, `DENY` or `REVIEW`
with `decisionId`, `reasonCode`, `evidenceHash` and `approvalId`.

## 4. Connect your agent over MCP

Copy `examples/mcp-config.json` into your MCP client and fix the path to
`server.mjs`. Tools:

- `tradeguard_authorize` — trade or payment
- `tradeguard_check_trade` — legacy trade-only
- `tradeguard_get_decision`
- `tradeguard_usage`

## 5. Handle the answer

- `ALLOW` — execute and keep `decisionId` + `evidenceHash`.
- `REVIEW` — do not execute; wait for human approval (`approvalId`).
- `DENY` — do not execute; report `reasonCode`.
- 5xx/timeout — treat as `DENY`.

## Next steps

- Review evidence in the console or with the audit export.
- Change limits in the policy, not in the agent prompt.
- If something does not fit, contact support with the `decisionId`.
