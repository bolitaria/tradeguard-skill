# MCP server

Zero-dependency MCP server over stdio for TradeGuard.

Tools:

- `tradeguard_authorize` — trade or payment; returns `ALLOW`, `DENY` or `REVIEW`
  with `decisionId`, `reasonCode`, `evidenceHash`, `evidenceRef` and `approvalId`.
- `tradeguard_check_trade` — legacy trade-only `/v1/decisions`.
- `tradeguard_get_decision` — stored evidence.
- `tradeguard_usage` — plan, mode and quota.

```json
{
  "mcpServers": {
    "tradeguard": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/server.mjs"],
      "env": {
        "TRADEGUARD_URL": "http://localhost:8080",
        "TRADEGUARD_API_KEY": "tg_live_your_key"
      }
    }
  }
}
```

`REVIEW` and `DENY` set `isError: true`: the agent must stop and ask a human, not
"fix" the payload.
