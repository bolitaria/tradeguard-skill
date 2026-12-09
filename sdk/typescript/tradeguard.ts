/**
 * TradeGuard TypeScript SDK: zero dependencies, Web Fetch API.
 *
 *   const client = new TradeGuard({ baseUrl: "http://localhost:8080", apiKey: process.env.TRADEGUARD_API_KEY! });
 *   const decision = await client.checkTrade({ symbol: "AAPL", quantity: 100, price: 150, trader: "trader1" });
 *   if (decision.decision === "DENY") throw new Error(decision.reasonCode);
 */

export interface TradeGuardOptions {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
}

export interface CheckTradeInput {
  symbol: string;
  quantity: number;
  price: number;
  trader: string;
  side?: "BUY" | "SELL";
  context?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface Decision {
  decisionId: string;
  decision: "ALLOW" | "DENY";
  wouldDeny: boolean;
  shadow: boolean;
  reasonCode: string | null;
  message: string | null;
  policyVersion: number | null;
  notional: string;
  quotaRemaining: number;
}

export class TradeGuardError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "TradeGuardError";
  }
}

export class TradeGuard {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(options: TradeGuardOptions) {
    if (!options.apiKey.startsWith("tg_live_")) {
      throw new Error("apiKey must look like tg_live_...");
    }
    const parsed = new URL(options.baseUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("baseUrl must use http or https");
    }
    if (parsed.protocol === "http:" && !["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
      throw new Error("TradeGuard requires HTTPS; plain HTTP is only allowed on localhost");
    }
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 5000;
  }

  async checkTrade(input: CheckTradeInput): Promise<Decision> {
    return this.request<Decision>("POST", "/v1/decisions", {
      symbol: input.symbol.toUpperCase(),
      side: input.side ?? "BUY",
      quantity: input.quantity,
      price: input.price,
      trader: input.trader,
      context: input.context ?? {}
    }, input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : undefined);
  }

  async getDecision(decisionId: string): Promise<Decision> {
    return this.request<Decision>("GET", `/v1/decisions/${encodeURIComponent(decisionId)}`);
  }

  async usage(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/tenant/usage");
  }

  private async request<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(this.baseUrl + path, {
        method,
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": this.apiKey,
          ...(extra ?? {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await response.text();
      if (!response.ok) {
        throw new TradeGuardError(`TradeGuard HTTP ${response.status}: ${text}`, response.status);
      }
      return (text ? JSON.parse(text) : {}) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
