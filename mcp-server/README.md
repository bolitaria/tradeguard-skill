# MCP server (Model Context Protocol)

Exposes TradeGuard as a tool for MCP-compatible agents (Claude, Cursor, Cline,
DSH...). Zero dependencies, stdio transport with JSON-RPC.

## Tools

| Tool | What it does |
|---|---|
| `tradeguard_check_trade` | validates an order and returns `ALLOW`/`DENY` + reason + `decisionId` |
| `tradeguard_get_decision` | fetches the evidence of a decision |
| `tradeguard_usage` | mode, kill switch and remaining quota |

## Run it

```bash
TRADEGUARD_URL=https://api.tradeguard.clearandfound.com \
TRADEGUARD_API_KEY=tg_live_... \
node mcp-server/server.mjs
```

`http://localhost:8080` works for local development; any other plaintext URL is
rejected at startup.

Typical MCP client configuration:

```json
{
  "mcpServers": {
    "tradeguard": {
      "command": "node",
      "args": ["/absolute/path/to/tradeguard-skill/mcp-server/server.mjs"],
      "env": {
        "TRADEGUARD_URL": "https://api.tradeguard.clearandfound.com",
        "TRADEGUARD_API_KEY": "tg_live_..."
      }
    }
  }
}
```

## Errors

| HTTP | Code | What the agent should do |
|---|---|---|
| 401 | `UNAUTHORIZED` | stop and check `TRADEGUARD_API_KEY` |
| 403 | `FORBIDDEN` | stop; the key lacks the required scope |
| 429 | `QUOTA_EXCEEDED` | stop; the monthly quota is exhausted |
| 429 | `RATE_LIMITED` | retry after the hint |
| 5xx | `ENGINE_UNAVAILABLE` | do not execute; retry later |

On `QUOTA_EXCEEDED` the server calls `POST /v1/billing/checkout` and returns the
Stripe Checkout URL in the tool result, so the operator can pay from the same
conversation. Set `TRADEGUARD_UPGRADE_URL` to a hosted pricing page to skip the
checkout call; if billing is disabled, it falls back to `docs/PRICING.md`.

A `DENY` is returned as a result with `isError: true`, so the agent does not
mistake it for a network failure and treats it as a block.
