# Servidor MCP (Model Context Protocol)

Expone TradeGuard como herramienta para agentes compatibles con MCP (Claude,
Cursor, Cline, DSH...). Sin dependencias, transporte stdio con JSON-RPC.

## Herramientas

| Herramienta | Qué hace |
|---|---|
| `tradeguard_check_trade` | valida una orden y devuelve `ALLOW`/`DENY` + motivo + `decisionId` |
| `tradeguard_get_decision` | recupera la evidencia de una decisión |
| `tradeguard_usage` | modo, kill switch y cuota restante |

## Arranque

```bash
TRADEGUARD_URL=http://localhost:8080 \
TRADEGUARD_API_KEY=tg_live_... \
node mcp-server/server.mjs
```

Configuración típica en un cliente MCP:

```json
{
  "mcpServers": {
    "tradeguard": {
      "command": "node",
      "args": ["/ruta/al/repo/mcp-server/server.mjs"],
      "env": {
        "TRADEGUARD_URL": "http://localhost:8080",
        "TRADEGUARD_API_KEY": "tg_live_..."
      }
    }
  }
}
```

Un `DENY` se devuelve como resultado con `isError: true`, para que el agente no
lo confunda con un fallo de red y lo trate como bloqueo.
