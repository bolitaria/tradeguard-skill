import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVER = join(ROOT, "mcp-server", "server.mjs");
const PKG = JSON.parse(readFileSync(join(ROOT, "mcp-server", "package.json"), "utf8"));

function run(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER], {
      env: {
        ...process.env,
        TRADEGUARD_URL: "http://127.0.0.1:9",
        TRADEGUARD_API_KEY: "tg_live_test"
      },
      stdio: ["pipe", "pipe", "pipe"]
    });
    const replies = new Map();
    let buffer = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("MCP timeout"));
    }, 5000);

    child.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line) continue;
        const message = JSON.parse(line);
        replies.set(message.id, message);
        if (replies.size === messages.length) {
          clearTimeout(timer);
          child.kill();
          resolve(replies);
        }
      }
    });
    child.on("error", reject);
    for (const message of messages) {
      child.stdin.write(JSON.stringify(message) + "\n");
    }
  });
}

test("initialize, tools/list, ping and unknown method follow MCP", async () => {
  const replies = await run([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1" } } },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "ping" },
    { jsonrpc: "2.0", id: 4, method: "tools/unknown" }
  ]);

  assert.equal(replies.get(1).result.serverInfo.version, PKG.version);
  assert.equal(replies.get(1).result.protocolVersion, "2024-11-05");

  const tools = replies.get(2).result.tools.map((tool) => tool.name).sort();
  assert.deepEqual(tools, [
    "tradeguard_authorize",
    "tradeguard_check_trade",
    "tradeguard_get_decision",
    "tradeguard_usage"
  ]);

  assert.deepEqual(replies.get(3).result, {});
  assert.equal(replies.get(4).error.code, -32601);
});
