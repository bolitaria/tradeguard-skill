# Privacy note

> This is the client-side skill repository. The hosted engine is operated by
> TradeGuard; this note describes what the client sends and what the service
> stores.

## What the client sends

- The action: trade (symbol, side, quantity, price) or payment (amount, currency,
  counterparty), plus an agent id and the `context` facts you choose.
- An API key in the `X-API-Key` header.
- An optional idempotency key.

Do not put personal data, secrets or card numbers in `context`.

## What the service stores

- The request, decision, reason code, policy version and timestamps.
- An API-key hash, never the key itself.
- A hash-chained evidence record and, if configured, an immutable anchor.

## Retention

- Free: 7 days of evidence.
- Starter/Pro/Enterprise: per contract and the retention policy.
- Backups expire on their own schedule.

## Your controls

- Revoke API keys from the console.
- Export evidence as CSV (paid) or bundle (paid).
- Request deletion through the operator; legal holds may apply.

## Contact

Privacy: `privacy@clearandfound.com`.
Security: see [SECURITY.md](../SECURITY.md).
