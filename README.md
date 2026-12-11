# TradeGuard Skill

> **The agent proposes. TradeGuard decides.**

A skill, an MCP server and two SDKs that let an AI agent authorize a **trade or a
payment** against a deterministic risk policy before executing it. The answer is
`ALLOW`, `DENY` or `REVIEW`, with a reason code, an approval id and verifiable
evidence.

[![CI](https://github.com/bolitaria/tradeguard-skill/actions/workflows/ci.yml/badge.svg)](https://github.com/bolitaria/tradeguard-skill/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

A prompt is not a control. This skill gives your agent a control it can call:
limits are evaluated in code, every decision is stored, and the agent cannot
"interpret" a denial away.

## What is in the box

| Piece | What it does |
|---|---|
| `SKILL.md` | tells the agent when to call `/v1/authorize` and how to handle `ALLOW`/`DENY`/`REVIEW` |
| `mcp-server/` | MCP tools: `authorize`, `check_trade`, `get_decision`, `usage` |
| `sdk/python/` | stdlib client, including `authorize()` |
| `sdk/typescript/` | native `fetch` client, including `authorize()` |
| `policies/` | starter `trading-desk` policy |
| `examples/` | Python, TypeScript and MCP config |

> This repository contains the **client side only**. The decision engine is a
> hosted service; it is not part of this repo.

## 60-second quickstart

Your operator gives you a base URL and a `tg_live_...` key. For local
development, run the engine at `http://localhost:8080`.

```bash
git clone https://github.com/bolitaria/tradeguard-skill.git
cd tradeguard-skill

export TRADEGUARD_URL=http://localhost:8080
export TRADEGUARD_API_KEY=tg_live_your_key

PYTHONPATH=sdk/python python3 examples/authorize.py
```

```
ALLOW  decisionId=...  evidenceHash=...  review=false
```

An invalid key returns `401`. No quota returns `429`. `DENY` and `REVIEW` are
**business answers**, not transport errors: do not execute.

## Get access

The hosted free key is **invite-only** while the public endpoint is being
restored. Open a beta request in the repository:

https://github.com/bolitaria/tradeguard-skill/issues/new?title=Beta%20access%20request

For local development, point `TRADEGUARD_URL` at your own engine.

## Use it from an MCP client

```json
{
  "mcpServers": {
    "tradeguard": {
      "command": "node",
      "args": ["/absolute/path/tradeguard-skill/mcp-server/server.mjs"],
      "env": {
        "TRADEGUARD_URL": "http://localhost:8080",
        "TRADEGUARD_API_KEY": "tg_live_your_key"
      }
    }
  }
}
```

Tools:

- `tradeguard_authorize` — trade or payment; returns `ALLOW`/`DENY`/`REVIEW` and evidence
- `tradeguard_check_trade` — legacy trade-only check
- `tradeguard_get_decision` — fetch stored evidence
- `tradeguard_usage` — plan, mode and quota

## What an authorization looks like

```json
{
  "decisionId": "0e3c5f1a-...",
  "action": "PAYMENT",
  "outcome": "REVIEW",
  "allowed": false,
  "reviewRequired": true,
  "reasonCode": "PAY_LIMIT",
  "policyVersion": 3,
  "amount": 500,
  "currency": "EUR",
  "evidenceHash": "64 hex chars",
  "evidenceRef": "/v1/decisions/0e3c5f1a-...",
  "approvalId": 42,
  "quotaRemaining": 998
}
```

`REVIEW` means: do not execute; a human approval is required. `DENY` means: do
not execute; no approval. `ALLOW` means: execute and keep the evidence.

## Fail closed

| Situation | What the skill does |
|---|---|
| `DENY` / `REVIEW` | stop, report the reason and approval id |
| Engine unreachable (5xx/timeout) | treat as `DENY`, do not execute |
| `401` / `403` | stop and ask the operator for a valid key/scope |
| `429` | stop; the MCP can return an upgrade link |

## Transport

Production endpoints must use **HTTPS**. Plain `http://` is accepted only for
`localhost`, `127.0.0.1` and `::1`; the SDKs and MCP reject other plaintext URLs
at construction time.

Terminate TLS at your proxy and enable HSTS. An API key over plain HTTP is a
leaked API key.

## Plans

| | Free | Starter — €299 | Growth — €599 | Pro — €1,200 | Enterprise |
|---|---|---|---|---|---|
| Decisions/month | 100 | 25,000 | 100,000 | 500,000 | 2,000,000 |
| Mode | shadow only | shadow + enforce | shadow + enforce | shadow + enforce | shadow + enforce |
| Policies | `trading-desk` | 3 | 10 | 25 | 100 |
| Webhooks | — | — | yes | yes | yes |
| SSO/SCIM | — | — | — | yes | yes |
| Evidence export | — | CSV + report | CSV + report | CSV + report | CSV + report |

Free lets you see what the agent **would have done**. Enforcing is a paid feature
by design: blocking real money deserves a contract.

`GET /v1/billing/status` returns plan, quota and mode. See
[docs/PRICING.md](docs/PRICING.md).

## Repository layout

```
.
├── SKILL.md
├── QUICKSTART.md
├── mcp-server/          # zero-dependency MCP server (stdio)
├── sdk/python/          # stdlib client
├── sdk/typescript/      # fetch client
├── policies/            # starter policy
└── examples/            # runnable examples + MCP config
```

## Development

```bash
python3 -m compileall -q sdk examples
node --check mcp-server/server.mjs
PYTHONPATH=sdk/python python -m unittest discover -s tests -v
node --test tests/*.test.mjs
```

CI runs the same checks on every push.
