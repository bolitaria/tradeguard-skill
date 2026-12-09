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
TRADEGUARD_URL=https://api.tradeguard.example \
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
        "TRADEGUARD_URL": "https://api.tradeguard.example",
        "TRADEGUARD_API_KEY": "tg_live_..."
      }
    }
  }
}
```

A `DENY` is returned as a result with `isError: true`, so the agent does not
mistake it for a network failure and treats it as a block.
