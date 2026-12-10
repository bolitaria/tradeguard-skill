import { TradeGuard } from "../sdk/typescript/tradeguard";

const client = new TradeGuard({
  baseUrl: process.env.TRADEGUARD_URL ?? "http://localhost:8080",
  apiKey: process.env.TRADEGUARD_API_KEY ?? "",
});

const authorization = await client.authorize({
  action: "PAYMENT",
  agentId: "procurement-agent",
  amount: 500,
  currency: "EUR",
  counterparty: "vendor-1",
});

console.log(authorization.outcome, authorization.decisionId, authorization.evidenceHash);
if (authorization.outcome !== "ALLOW") {
  console.error("Do not execute:", authorization.reasonCode, authorization.message);
  process.exit(2);
}
