# Quickstart (5 minutes)

## 1. Get an API key

Sign up at https://tradeguard.clearandfound.com and copy the `tg_live_...` key. It is shown **once**.

## 2. Configure the environment

```bash
export TRADEGUARD_URL=https://api.tradeguard.clearandfound.com
export TRADEGUARD_API_KEY=tg_live_your_key
```

## 3. Call the engine

```bash
PYTHONPATH=sdk/python python3 examples/check_trade.py
```

It prints `ALLOW` or `DENY` with the `decisionId` and the remaining quota.

## 4. Connect your agent over MCP

Copy [`examples/mcp-config.json`](examples/mcp-config.json) into your MCP client
and fix the path to `server.mjs`. Available tools:

- `tradeguard_check_trade`
- `tradeguard_get_decision`
- `tradeguard_usage`

## 5. Adjust your policy

Your tenant starts in `SHADOW` mode with the `trading-desk` policy active: you
will see `wouldDeny` without blocking anything.

To actually block, move to the Starter plan and switch the mode to `ENFORCE`.
The paid packs (payments and procurement) are installed from the console; they
are not part of this repository.

## Next steps

- Review the evidence in the console or with `GET /v1/audit/export.csv`.
- Change your limits in the policy, not in the agent prompt.
- If something does not fit, contact support with the `decisionId`: that is all
  they need.
