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
  notional: number | null;
  quotaRemaining: number;
}

export interface AuthorizeInput {
  action: "TRADE" | "PAYMENT";
  agentId?: string;
  amount?: number;
  currency?: string;
  counterparty?: string;
  symbol?: string;
  side?: "BUY" | "SELL";
  quantity?: number;
  price?: number;
  trader?: string;
  context?: Record<string, unknown>;
  idempotencyKey?: string;
  approvalId?: number;
}

export interface Authorization {
  decisionId: string;
  action: "TRADE" | "PAYMENT";
  outcome: "ALLOW" | "DENY" | "REVIEW";
  allowed: boolean;
  reviewRequired: boolean;
  reasonCode: string | null;
  message: string | null;
  policyVersion: number | null;
  amount: number | null;
  currency: string | null;
  evidenceHash: string;
  evidenceRef: string;
  approvalId: number | null;
  quotaRemaining: number;
  agentId: string | null;
}

export class TradeGuardError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
    readonly retryAfterMs?: number
  ) {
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

  async authorize(input: AuthorizeInput): Promise<Authorization> {
    const payload: Record<string, unknown> = {
      action: input.action,
      agentId: input.agentId,
      amount: input.amount,
      currency: input.currency?.toUpperCase(),
      counterparty: input.counterparty,
      symbol: input.symbol?.toUpperCase(),
      side: input.side ?? "BUY",
      quantity: input.quantity,
      price: input.price,
      trader: input.trader ?? input.agentId,
      context: input.context ?? {},
      approvalId: input.approvalId
    };
    for (const key of Object.keys(payload)) {
      if (payload[key] === undefined) delete payload[key];
    }
    return this.request<Authorization>("POST", "/v1/authorize", payload,
      input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : undefined);
  }

  async getDecision(decisionId: string): Promise<Decision> {
    return this.request<Decision>("GET", `/v1/decisions/${encodeURIComponent(decisionId)}`);
  }

  async usage(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/v1/tenant/usage");
  }

  private classify(status: number, text: string): string {
    if (status === 401) return "UNAUTHORIZED";
    if (status === 403) return "FORBIDDEN";
    if (status === 429) return text.toLowerCase().includes("quota") ? "QUOTA_EXCEEDED" : "RATE_LIMITED";
    if (status >= 500) return "ENGINE_UNAVAILABLE";
    return "ENGINE_ERROR";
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
        let payload: any = {};
        try {
          payload = text ? JSON.parse(text) : {};
        } catch {
          payload = {};
        }
        const detail = Array.isArray(payload.details) && payload.details.length
          ? String(payload.details[0])
          : undefined;
        const base = detail || payload.message || payload.error || text || `HTTP ${response.status}`;
        const code = payload.code || this.classify(response.status, `${payload.error ?? ""} ${base}`);
        const retry = Number(response.headers.get("Retry-After"));
        throw new TradeGuardError(
          `${code}: ${base}`,
          response.status,
          code,
          Number.isFinite(retry) ? retry * 1000 : undefined
        );
      }
      return (text ? JSON.parse(text) : {}) as T;
    } catch (error) {
      if (error instanceof TradeGuardError) throw error;
      if ((error as Error).name === "AbortError") {
        throw new TradeGuardError("ENGINE_TIMEOUT: request timed out", undefined, "ENGINE_TIMEOUT");
      }
      throw new TradeGuardError(
        `ENGINE_UNREACHABLE: ${(error as Error).message}`,
        undefined,
        "ENGINE_UNREACHABLE"
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
