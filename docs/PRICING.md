# Pricing: free and paid

The client is free. The engine is the paid product.

## Matrix

| | Free | Starter — €49/mo | Pro — €199/mo | Enterprise |
|---|---|---|---|---|
| Decisions/month | 100 | 10,000 | 100,000 | 2,000,000 |
| Mode | `SHADOW` only | `SHADOW` + `ENFORCE` | `SHADOW` + `ENFORCE` | `SHADOW` + `ENFORCE` |
| Policies | `trading-desk` | all three | all three | custom |
| Evidence | 7 days, panel | CSV + report | CSV + report | CSV + report |
| Support | community | email | email | SLA |

Prices are placeholders until the checkout is configured; the engine reads the
plan from Stripe metadata, not from the client.

## What free actually means

- 100 decisions per calendar month.
- Every decision is evaluated and stored, but `ENFORCE` is rejected: you see
  `wouldDeny` instead of a block.
- Only the `trading-desk` policy. Installing `payment-approvals` or
  `procurement` returns `403 PLAN_UPGRADE_REQUIRED`.
- `GET /v1/audit/export.csv` returns `403`; use the console instead.
- When the quota is exhausted the API returns `429`.

Free is a demo with a real engine, not a free engine.

## Upgrade

With an API key that has the `admin` scope:

```bash
curl -X POST https://api.tradeguard.clearandfound.com/v1/billing/checkout \
  -H "X-API-Key: tg_live_..." \
  -H "Content-Type: application/json" \
  -d '{"plan":"STARTER"}'
```

The response contains a Stripe Checkout `url`. Open it, pay, and Stripe calls the
webhook; the plan changes without a redeploy.

Check the current state:

```bash
curl https://api.tradeguard.clearandfound.com/v1/billing/status \
  -H "X-API-Key: tg_live_..."
```

```json
{
  "plan": "STARTER",
  "monthlyQuota": 10000,
  "enforcementMode": "SHADOW",
  "billingEnabled": true,
  "hasSubscription": true,
  "upgradePlans": [
    {"plan": "STARTER", "monthlyQuota": 10000},
    {"plan": "PRO", "monthlyQuota": 100000}
  ]
}
```

## Cancel or change card

```bash
curl -X POST https://api.tradeguard.clearandfound.com/v1/billing/portal \
  -H "X-API-Key: tg_live_..."
```

The portal is hosted by Stripe. Cancelling downgrades to `FREE` and forces
`SHADOW`; blocking stops immediately.

## Quotas and rate limits

- Quota: monthly, atomic. Exhausted → `429` with `quota_exhausted`.
- Rate limit: per IP and per key, independent of the plan. Exceeded → `429` with
  `Retry-After`. It is a protection against abuse, not a pricing lever.

## FAQ

**Can I self-host the engine?** No. The engine is proprietary; the client is Apache-2.0.

**Can I point the client at my own engine?** Yes. The contract is documented by
the OpenAPI schema; the SDKs only need a URL and a key.

**What happens to my evidence if I cancel?** It stays stored; export and
enforcement stop.

**Do you charge per decision or per month?** Per month, with a quota. Overage is
not billed automatically; the API returns `429`.

**Is there a free trial of Starter?** No. Free is the trial; upgrade when you
need blocking.
