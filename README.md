# TradeGuard Skill

> **The agent proposes. TradeGuard decides.**

A skill, an MCP server and two SDKs that let an AI agent validate a trade or a
payment against a **deterministic risk policy** before executing it. The answer
is `ALLOW` or `DENY`, with a reason code and an audit id.

[![CI](https://github.com/bolitaria/tradeguard-skill/actions/workflows/ci.yml/badge.svg)](https://github.com/bolitaria/tradeguard-skill/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

A prompt is not a control. This skill gives your agent a control it can call:
limits are evaluated in code, every decision is stored, and the agent cannot
"interpret" a denial away.

## What is in the box

| Piece | What it does |
|---|---|
| `SKILL.md` | tells the agent when to call the engine and how to read a denial |
| `mcp-server/` | MCP tools: `check_trade`, `get_decision`, `usage` |
| `sdk/python/` | client with the standard library only |
| `sdk/typescript/` | client with native `fetch` |
| `policies/` | the starter policy (`trading-desk`); payment and procurement packs ship with a paid plan |
| `examples/` | Python, TypeScript and an MCP client config |

> This repository contains the **client side only**. The decision engine is a
> hosted service; it is not part of this repo.

## 60-second quickstart

```bash
git clone https://github.com/bolitaria/tradeguard-skill.git
cd tradeguard-skill

export TRADEGUARD_URL=https://api.tradeguard.example
export TRADEGUARD_API_KEY=tg_live_your_key

PYTHONPATH=sdk/python python3 examples/check_trade.py
```

```
ALLOW  decisionId=0e3c...  reason=None  quotaRemaining=99
```

Get a free key (100 decisions, shadow mode) at **https://tradeguard.example**.

> `api.tradeguard.example` and `tradeguard.example` are placeholders. Replace them
> with your own deployment URL before sharing the repo.

## Use it from an MCP client

Copy [`examples/mcp-config.json`](examples/mcp-config.json) into your client and
fix the paths:

```json
{
  "mcpServers": {
    "tradeguard": {
      "command": "node",
      "args": ["/absolute/path/tradeguard-skill/mcp-server/server.mjs"],
      "env": {
        "TRADEGUARD_URL": "https://api.tradeguard.example",
        "TRADEGUARD_API_KEY": "tg_live_your_key"
      }
    }
  }
}
```

Tools exposed:

- `tradeguard_check_trade` — validate an order before executing it
- `tradeguard_get_decision` — fetch the evidence of a past decision
- `tradeguard_usage` — plan, enforcement mode and remaining quota

## What a decision looks like

```json
{
  "decisionId": "0e3c5f1a-...",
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

`DENY` is a **successful API call**, not an error: the agent must not execute.

## Fail closed

| Situation | What the skill does |
|---|---|
| Engine returns `DENY` | stop, report `reasonCode` and `decisionId` |
| Engine unreachable (5xx/timeout) | treat as `DENY`, do not execute |
| `401` / `403` | stop and ask the operator for a valid key/scope |
| `429` | stop; the MCP returns an upgrade/payment link |

## Transport

Production endpoints must use **HTTPS**. Plain `http://` is accepted only for
`localhost`, `127.0.0.1` and `::1`, where traffic never leaves the machine; the
SDKs and the MCP server reject any other plaintext URL at construction time.

Terminate TLS at your proxy or ingress and enable HSTS. An API key over plain
HTTP is a leaked API key.

## Plans

| | Free | Starter — €49 | Pro — €199 | Enterprise |
|---|---|---|---|---|
| Decisions/month | 100 | 10,000 | 100,000 | 2,000,000 |
| Mode | shadow only | shadow + enforce | shadow + enforce | shadow + enforce |
| Policies | `trading-desk` | all three | all three | custom |
| Evidence export | — | CSV + report | CSV + report | CSV + report |

Free lets you see what the agent **would have done**. Enforcing is a paid feature
by design: blocking real traffic deserves a contract.

Upgrade from the client with an admin key:

```bash
curl -X POST https://api.tradeguard.example/v1/billing/checkout \
  -H "X-API-Key: tg_live_..." -H "Content-Type: application/json" \
  -d '{"plan":"STARTER"}'
```

`GET /v1/billing/status` returns the current plan, quota and mode. The full
matrix, the portal and the FAQ live in [docs/PRICING.md](docs/PRICING.md).

## Repository layout

```
.
├── SKILL.md
├── QUICKSTART.md
├── mcp-server/          # zero-dependency MCP server (stdio)
├── sdk/python/          # stdlib client
├── sdk/typescript/      # fetch client
├── policies/            # starter policy (paid packs live in the console)
└── examples/            # runnable examples + MCP config
```

## Development

```bash
python3 -m compileall -q sdk examples
node --check mcp-server/server.mjs
python3 - <<'PY'
import glob, json
for f in glob.glob('policies/*.json'):
    json.load(open(f))
print('policies ok')
PY
```

CI runs the same checks on every push.

## Security

Do not commit API keys. The examples read them from the environment. Report
vulnerabilities according to [SECURITY.md](SECURITY.md).

## License

Apache License 2.0 for the skill, MCP server, SDKs and examples. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

The TradeGuard name and logo are trademarks; the license does not grant trademark rights. See [TRADEMARKS.md](TRADEMARKS.md).
