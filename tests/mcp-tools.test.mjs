import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVER = join(ROOT, "mcp-server", "server.mjs");

function startEngine() {
  const server = http.createServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    if (request.method === "POST" && request.url === "/v1/authorize") {
      response.end(JSON.stringify({
        decisionId: "a-1", action: "PAYMENT", outcome: "REVIEW", allowed: false,
        reviewRequired: true, reasonCode: "PAY_LIMIT", message: "Payment limit",
        policyVersion: 1, amount: 500, currency: "EUR",
        evidenceHash: "a".repeat(64), evidenceRef: "/v1/decisions/a-1",
        approvalId: 42, quotaRemaining: 99
      }));
      return;
    }
    if (request.method === "POST" && request.url === "/v1/decisions") {
      response.end(JSON.stringify({
        decisionId: "d-1", decision: "ALLOW", wouldDeny: false, shadow: true,
        reasonCode: null, message: null, policyVersion: 1,
        notional: 100, quotaRemaining: 99
      }));
      return;
    }
    if (request.method === "GET" && request.url === "/v1/decisions/d-1") {
      response.end(JSON.stringify({ decisionId: "d-1", decision: "ALLOW" }));
      return;
    }
    if (request.method === "GET" && request.url === "/v1/tenant/usage") {
      response.end(JSON.stringify({ plan: "FREE", monthlyQuota: 100, used: 1, enforcementMode: "SHADOW" }));
      return;
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ error: "not found" }));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

function runTools(url) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], {
      env: { ...process.env, TRADEGUARD_URL: url, TRADEGUARD_API_KEY: "tg_live_test" },
      stdio: ["pipe", "pipe", "pipe"]
    });
    const replies = new Map();
    let buffer = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("MCP timeout"));
    }, 8000);

    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line) continue;
        const message = JSON.parse(line);
        replies.set(message.id, message);
        if (replies.size === 5) {
          clearTimeout(timer);
          child.kill();
          resolve(replies);
        }
      }
    });
    child.on("error", reject);

    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "tools", version: "1" } }
    }) + "\n");
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "tradeguard_authorize", arguments: { action: "PAYMENT", amount: 500, currency: "EUR", counterparty: "vendor-1" } }
    }) + "\n");
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 3, method: "tools/call",
      params: { name: "tradeguard_check_trade", arguments: { symbol: "AAPL", quantity: 1, price: 100, trader: "agent" } }
    }) + "\n");
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 4, method: "tools/call",
      params: { name: "tradeguard_get_decision", arguments: { decisionId: "d-1" } }
    }) + "\n");
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 5, method: "tools/call",
      params: { name: "tradeguard_usage", arguments: {} }
    }) + "\n");
  });
}

test("the four tools return their payloads", async () => {
  const engine = await startEngine();
  try {
    const replies = await runTools(engine.url);

    const authorization = JSON.parse(replies.get(2).result.content[0].text);
    assert.equal(authorization.outcome, "REVIEW");
    assert.equal(authorization.reviewRequired, true);
    assert.equal(authorization.approvalId, 42);
    assert.equal(replies.get(2).result.isError, true);

    const decision = JSON.parse(replies.get(3).result.content[0].text);
    assert.equal(decision.decision, "ALLOW");
    assert.equal(decision.shadow, true);
    assert.equal(replies.get(3).result.isError, false);

    const evidence = JSON.parse(replies.get(4).result.content[0].text);
    assert.equal(evidence.decisionId, "d-1");

    const usage = JSON.parse(replies.get(5).result.content[0].text);
    assert.equal(usage.plan, "FREE");
    assert.equal(usage.monthlyQuota, 100);
  } finally {
    engine.server.close();
  }
});
