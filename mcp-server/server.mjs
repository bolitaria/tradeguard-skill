#!/usr/bin/env node
/**
 * Minimal MCP server for TradeGuard, zero dependencies.
 *
 * JSON-RPC 2.0 over stdio, newline-delimited. Exposes three tools:
 *   - tradeguard_check_trade
 *   - tradeguard_get_decision
 *   - tradeguard_usage
 *
 * Environment:
 *   TRADEGUARD_URL      base URL (default http://localhost:8080)
 *   TRADEGUARD_API_KEY  tg_live_... with decisions:write + audit:read
 */
'use strict';

import readline from 'node:readline';

const RAW_URL = process.env.TRADEGUARD_URL || 'http://localhost:8080';
const PARSED_URL = new URL(RAW_URL);
if (PARSED_URL.protocol === 'http:'
    && !['localhost', '127.0.0.1', '::1'].includes(PARSED_URL.hostname)) {
  console.error('TRADEGUARD_URL must use HTTPS; plain HTTP is only allowed on localhost');
  process.exit(1);
}
const BASE = RAW_URL.replace(/\/$/, '');
const KEY = process.env.TRADEGUARD_API_KEY || '';
const PROTOCOL = '2024-11-05';

const TOOLS = [
  {
    name: 'tradeguard_check_trade',
    description: 'Validate an order against the active pre-trade risk policy. Returns ALLOW or DENY with a reason code and an audit id. Call this before executing any order.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string', description: 'Uppercase ticker, e.g. AAPL' },
        side: { type: 'string', enum: ['BUY', 'SELL'] },
        quantity: { type: 'number', exclusiveMinimum: 0 },
        price: { type: 'number', exclusiveMinimum: 0 },
        trader: { type: 'string', description: 'Trader or account the order belongs to' },
        context: { type: 'object', description: 'Known facts the policy may use (session, account, flags)' },
        idempotencyKey: { type: 'string', description: 'Unique per order, reused only for retries of the same order' }
      },
      required: ['symbol', 'quantity', 'price', 'trader']
    }
  },
  {
    name: 'tradeguard_get_decision',
    description: 'Fetch the stored evidence of a previous decision by its decisionId.',
    inputSchema: {
      type: 'object',
      properties: { decisionId: { type: 'string' } },
      required: ['decisionId']
    }
  },
  {
    name: 'tradeguard_usage',
    description: 'Current enforcement mode, kill switch state and remaining monthly quota.',
    inputSchema: { type: 'object', properties: {} }
  }
];

function send(payload) {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

async function api(path, options = {}) {
  const response = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': KEY,
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch (error) {
    body = { raw: text };
  }
  if (!response.ok) {
    const reason = body && (body.error || body.message) ? `${body.error}: ${JSON.stringify(body.details || body.message)}` : `HTTP ${response.status}`;
    throw new Error(`TradeGuard ${response.status} - ${reason}`);
  }
  return body;
}

async function callTool(name, args) {
  if (name === 'tradeguard_check_trade') {
    const payload = {
      symbol: String(args.symbol || '').toUpperCase(),
      side: args.side || 'BUY',
      quantity: args.quantity,
      price: args.price,
      trader: args.trader,
      context: args.context || {}
    };
    const headers = args.idempotencyKey ? { 'Idempotency-Key': args.idempotencyKey } : {};
    const decision = await api('/v1/decisions', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          decision: decision.decision,
          reasonCode: decision.reasonCode,
          message: decision.message,
          decisionId: decision.decisionId,
          shadow: decision.shadow,
          wouldDeny: decision.wouldDeny,
          notional: decision.notional,
          policyVersion: decision.policyVersion,
          quotaRemaining: decision.quotaRemaining
        }, null, 2)
      }],
      isError: decision.decision === 'DENY'
    };
  }

  if (name === 'tradeguard_get_decision') {
    const decision = await api('/v1/decisions/' + encodeURIComponent(args.decisionId));
    return { content: [{ type: 'text', text: JSON.stringify(decision, null, 2) }] };
  }

  if (name === 'tradeguard_usage') {
    const usage = await api('/v1/tenant/usage');
    return { content: [{ type: 'text', text: JSON.stringify(usage, null, 2) }] };
  }

  throw new Error('Unknown tool: ' + name);
}

async function handle(message) {
  const { id, method, params } = message;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: 'tradeguard-mcp', version: '1.0.0' }
      }
    });
    return;
  }
  if (method === 'notifications/initialized') {
    return;
  }
  if (method === 'ping') {
    send({ jsonrpc: '2.0', id, result: {} });
    return;
  }
  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }
  if (method === 'tools/call') {
    try {
      const result = await callTool(params && params.name, (params && params.arguments) || {});
      send({ jsonrpc: '2.0', id, result });
    } catch (error) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: 'TradeGuard error: ' + error.message }],
          isError: true
        }
      });
    }
    return;
  }
  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } });
  }
}

if (!KEY) {
  process.stderr.write('TRADEGUARD_API_KEY is not set; every tool call will fail with 401\n');
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) {
    return;
  }
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch (error) {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  handle(message).catch((error) => {
    if (message.id !== undefined) {
      send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: error.message } });
    }
  });
});
