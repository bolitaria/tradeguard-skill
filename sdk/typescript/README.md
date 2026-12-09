# SDK de TypeScript

Sin dependencias: usa `fetch` nativo (Node 18+ o navegador).

```ts
import { TradeGuard } from "./tradeguard";

const client = new TradeGuard({
  baseUrl: process.env.TRADEGUARD_URL ?? "http://localhost:8080",
  apiKey: process.env.TRADEGUARD_API_KEY!
});

const decision = await client.checkTrade({
  symbol: "AAPL",
  quantity: 100,
  price: 150,
  trader: "trader1",
  context: { in_session: true },
  idempotencyKey: crypto.randomUUID()
});

if (decision.decision === "DENY") {
  console.warn("Blocked:", decision.reasonCode, decision.message, decision.decisionId);
}
```

Los errores HTTP se lanzan como `TradeGuardError` con el `status` original.
`DENY` es una respuesta válida, no una excepción: fail closed en tu código.
