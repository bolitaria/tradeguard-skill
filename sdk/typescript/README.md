# TypeScript SDK

Dependency-free: uses native `fetch` (Node 18+ or the browser).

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

HTTP errors are thrown as `TradeGuardError` with the original `status`. `DENY` is
a valid response, not an exception: fail closed in your code.

The client refuses plain `http://` unless the host is `localhost`, `127.0.0.1`
or `::1`: an API key over plaintext is a leaked key.
