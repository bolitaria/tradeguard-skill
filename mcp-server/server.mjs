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
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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
const PKG = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'package.json'), 'utf8'));
const VERSION = PKG.version;
const UPGRADE_URL = process.env.TRADEGUARD_UPGRADE_URL || '';
const PRICING_URL = 'https://github.com/bolitaria/tradeguard-skill/blob/main/docs/PRICING.md';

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
    name: 'tradeguard_authorize',
    description: 'Authorize a trade OR payment before executing it. Returns ALLOW, DENY or REVIEW, with a reason code, evidence hash and evidence reference. REVIEW means a human approval is required; do not execute.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['TRADE', 'PAYMENT'] },
        agentId: { type: 'string' },
        amount: { type: 'number', exclusiveMinimum: 0 },
        currency: { type: 'string', description: 'ISO 4217, e.g. EUR' },
        counterparty: { type: 'string' },
        symbol: { type: 'string', description: 'Uppercase ticker for TRADE' },
        side: { type: 'string', enum: ['BUY', 'SELL'] },
        quantity: { type: 'number', exclusiveMinimum: 0 },
        price: { type: 'number', exclusiveMinimum: 0 },
        trader: { type: 'string' },
        context: { type: 'object' },
        idempotencyKey: { type: 'string' },
        approvalId: { type: 'integer' }
      },
      required: ['action']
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
    const error = new Error((body && (body.message || body.error)) || `HTTP ${response.status}`);
    error.status = response.status;
    error.code = (body && body.code) || '';
    error.details = body && body.details;
    error.retryAfter = response.headers.get('Retry-After');
    throw error;
  }
  return body;
}

function classifyError(error) {
  if (error.code) return error.code;
  if (!error.status) return 'ENGINE_UNREACHABLE';
  if (error.status === 401) return 'UNAUTHORIZED';
  if (error.status === 403) return 'FORBIDDEN';
  if (error.status === 429) {
    const text = `${error.message || ''} ${JSON.stringify(error.details || '')}`.toLowerCase();
    return text.includes('quota') ? 'QUOTA_EXCEEDED' : 'RATE_LIMITED';
  }
  if (error.status >= 500) return 'ENGINE_UNAVAILABLE';
  return 'ENGINE_ERROR';
}

async function upgradeLink() {
  if (UPGRADE_URL) return UPGRADE_URL;
  try {
    const session = await api('/v1/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan: 'STARTER' })
    });
    return session && session.url ? session.url : PRICING_URL;
  } catch (error) {
    return PRICING_URL;
  }
}

async function describeToolError(error) {
  const code = classifyError(error);
  const detail = Array.isArray(error.details) && error.details.length
    ? String(error.details[0])
    : (error.message || 'unknown error');
  if (code === 'QUOTA_EXCEEDED') {
    const url = await upgradeLink();
    return `QUOTA_EXCEEDED: ${detail}. Upgrade: ${url}`;
  }
  if (code === 'RATE_LIMITED') {
    return `RATE_LIMITED: ${detail}. Retry after ${error.retryAfter || 'a few'} seconds.`;
  }
  if (code === 'UNAUTHORIZED') return `UNAUTHORIZED: ${detail}. Check TRADEGUARD_API_KEY.`;
  if (code === 'FORBIDDEN') return `FORBIDDEN: ${detail}. The key lacks the required scope.`;
  if (code === 'ENGINE_UNAVAILABLE') return `ENGINE_UNAVAILABLE: ${detail}. Do not execute; retry later.`;
  return `${code}: ${detail}`;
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

  if (name === 'tradeguard_authorize') {
    const payload = {
      action: String(args.action || '').toUpperCase(),
      agentId: args.agentId,
      amount: args.amount,
      currency: args.currency ? String(args.currency).toUpperCase() : undefined,
      counterparty: args.counterparty,
      symbol: args.symbol ? String(args.symbol).toUpperCase() : undefined,
      side: args.side || 'BUY',
      quantity: args.quantity,
      price: args.price,
      trader: args.trader,
      context: args.context || {},
      approvalId: args.approvalId
    };
    for (const key of Object.keys(payload)) {
      if (payload[key] === undefined) delete payload[key];
    }
    const headers = args.idempotencyKey ? { 'Idempotency-Key': args.idempotencyKey } : {};
    const authorization = await api('/v1/authorize', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          decisionId: authorization.decisionId,
          action: authorization.action,
          outcome: authorization.outcome,
          allowed: authorization.allowed,
          reviewRequired: authorization.reviewRequired,
          reasonCode: authorization.reasonCode,
          message: authorization.message,
          policyVersion: authorization.policyVersion,
          amount: authorization.amount,
          currency: authorization.currency,
          evidenceHash: authorization.evidenceHash,
          evidenceRef: authorization.evidenceRef,
          approvalId: authorization.approvalId,
          quotaRemaining: authorization.quotaRemaining
        }, null, 2)
      }],
      isError: authorization.outcome !== 'ALLOW'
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
        serverInfo: { name: 'tradeguard-mcp', version: VERSION }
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
      const text = await describeToolError(error);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text }],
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
