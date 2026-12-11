# Pricing: free and paid

The client is free. The engine is the paid product.

## Matrix

| | Free | Starter — €299/mo | Growth — €599/mo | Pro — €1,200/mo | Enterprise |
|---|---|---|---|---|---|
| Decisions/month | 100 | 25,000 | 100,000 | 500,000 | 2,000,000 |
| Mode | `SHADOW` only | `SHADOW` + `ENFORCE` | `SHADOW` + `ENFORCE` | `SHADOW` + `ENFORCE` | `SHADOW` + `ENFORCE` |
| Policies | `trading-desk` | 3 | 10 | 25 | 100 |
| Evidence | 7 days | 30 days | 30 days | 90 days | 5 years |
| Webhooks | — | — | Yes | Yes | Yes |
| SSO/SCIM | — | — | — | Yes | Yes |
| Support | community | email 48 h target | email 24 h target | priority 24 h target | 4 h target under contract |

**Founder:** €99/month for the first three customers, prepaid three months, with
a case study. It is a manual invoice, not a public plan. After three months the
customer moves to Starter €299.

There is **no €39 plan**.

Prices are placeholders until checkout is configured; the engine reads the plan
from Stripe metadata, not from the client.

## What free actually means

- 100 decisions per calendar month.
- Every decision is evaluated and stored, but `ENFORCE` is rejected: you see
  `wouldDeny` instead of a block.
- Only the `trading-desk` policy. Installing `payment-approvals` or `procurement`
  returns `403 PLAN_UPGRADE_REQUIRED`.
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
webhook; the plan changes without a redeploy. Enterprise is sales-assisted and
does not use self-serve checkout.

Check the current state:

```bash
curl https://api.tradeguard.clearandfound.com/v1/billing/status \
  -H "X-API-Key: tg_live_..."
```

```json
{
  "plan": "STARTER",
  "monthlyQuota": 25000,
  "enforcementMode": "SHADOW",
  "billingEnabled": true,
  "hasSubscription": true,
  "upgradePlans": [
    {"plan": "STARTER", "monthlyQuota": 25000, "priceEur": 299},
    {"plan": "GROWTH", "monthlyQuota": 100000, "priceEur": 599},
    {"plan": "PRO", "monthlyQuota": 500000, "priceEur": 1200}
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
- Overage: sales-assisted packs (10k/€39, 50k/€149, 200k/€399), not automatic.

## FAQ

**Can I self-host the engine?** No. The engine is proprietary; the client is Apache-2.0.

**Can I point the client at my own engine?** Yes. The contract is documented by
the OpenAPI schema; the SDKs only need a URL and a key.

**What happens to my evidence if I cancel?** It stays stored; export and
enforcement stop.

**Do you charge per decision or per month?** Per month, with a quota.

**Is there a free trial of Starter?** No. Free is the trial; upgrade when you
need blocking.
