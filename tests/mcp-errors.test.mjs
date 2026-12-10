import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVER = join(ROOT, "mcp-server", "server.mjs");

function startEngine(routes) {
  const server = http.createServer((request, response) => {
    const route = routes[`${request.method} ${request.url}`];
    if (!route) {
      response.writeHead(404, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "not found" }));
      return;
    }
    response.writeHead(route.status, Object.assign({ "Content-Type": "application/json" }, route.headers || {}));
    response.end(JSON.stringify(route.body));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function callTool(url, name, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], {
      env: {
        ...process.env,
        TRADEGUARD_URL: url,
        TRADEGUARD_API_KEY: "tg_live_test",
        TRADEGUARD_UPGRADE_URL: ""
      },
      stdio: ["pipe", "pipe", "pipe"]
    });
    let buffer = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("MCP timeout"));
    }, 8000);

    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      for (const line of buffer.split("\n")) {
        if (!line.trim()) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.id === 2) {
          clearTimeout(timer);
          child.kill();
          resolve(message);
        }
      }
    });
    child.on("error", reject);

    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1" } }
    }) + "\n");
    child.stdin.write(JSON.stringify({
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name, arguments: args }
    }) + "\n");
  });
}

test("quota exhaustion returns QUOTA_EXCEEDED and a checkout link", async () => {
  const engine = await startEngine({
    "POST /v1/decisions": {
      status: 429,
      body: { error: "Quota exceeded", details: ["Monthly decision quota exhausted for this tenant"] }
    },
    "POST /v1/billing/checkout": {
      status: 200,
      body: { id: "cs_test", url: "https://checkout.stripe.test/session" }
    }
  });
  try {
    const response = await callTool(engine.url, "tradeguard_check_trade", {
      symbol: "AAPL", quantity: 1, price: 100, trader: "agent"
    });
    const text = response.result.content[0].text;
    assert.equal(response.result.isError, true);
    assert.match(text, /QUOTA_EXCEEDED/);
    assert.match(text, /https:\/\/checkout\.stripe\.test\/session/);
  } finally {
    engine.server.close();
  }
});

test("quota exhaustion falls back to the pricing page when billing is off", async () => {
  const engine = await startEngine({
    "POST /v1/decisions": {
      status: 429,
      body: { error: "Quota exceeded", details: ["Monthly decision quota exhausted for this tenant"] }
    },
    "POST /v1/billing/checkout": {
      status: 503,
      body: { error: "Billing unavailable" }
    }
  });
  try {
    const response = await callTool(engine.url, "tradeguard_check_trade", {
      symbol: "AAPL", quantity: 1, price: 100, trader: "agent"
    });
    const text = response.result.content[0].text;
    assert.equal(response.result.isError, true);
    assert.match(text, /docs\/PRICING\.md/);
  } finally {
    engine.server.close();
  }
});

test("a rate limit is reported as RATE_LIMITED with a retry hint", async () => {
  const engine = await startEngine({
    "POST /v1/decisions": {
      status: 429,
      headers: { "Retry-After": "3" },
      body: { error: "Rate limit exceeded" }
    }
  });
  try {
    const response = await callTool(engine.url, "tradeguard_check_trade", {
      symbol: "AAPL", quantity: 1, price: 100, trader: "agent"
    });
    const text = response.result.content[0].text;
    assert.match(text, /RATE_LIMITED/);
    assert.match(text, /3 seconds/);
  } finally {
    engine.server.close();
  }
});
