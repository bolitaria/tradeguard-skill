/**
 * Ejemplo TypeScript: valida una orden antes de ejecutarla.
 *
 *   npm i -D tsx
 *   TRADEGUARD_URL=... TRADEGUARD_API_KEY=... npx tsx examples/agent_demo.ts
 */
import { TradeGuard, TradeGuardError } from "../sdk/typescript/tradeguard";

const client = new TradeGuard({
  baseUrl: process.env.TRADEGUARD_URL ?? "http://localhost:8080",
  apiKey: process.env.TRADEGUARD_API_KEY ?? ""
});

async function main(): Promise<void> {
  try {
    const decision = await client.checkTrade({
      symbol: "AAPL",
      quantity: 100,
      price: 150,
      trader: "agent-1",
      context: { in_session: true },
      idempotencyKey: crypto.randomUUID()
    });

    console.log(`${decision.decision} decisionId=${decision.decisionId} reason=${decision.reasonCode}`);

    if (decision.decision === "DENY") {
      throw new Error(`Bloqueado por ${decision.reasonCode}: ${decision.message}`);
    }
  } catch (error) {
    if (error instanceof TradeGuardError) {
      console.error("Fallo de transporte:", error.message);
      process.exit(1);
    }
    throw error;
  }
}

void main();
