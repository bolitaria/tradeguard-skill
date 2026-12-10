# Changelog

## 1.1.0

- New `/v1/authorize` contract for **trades and payments** with
  `ALLOW` / `DENY` / `REVIEW`, `evidenceHash`, `evidenceRef` and `approvalId`.
- MCP tool `tradeguard_authorize`; `check_trade` remains for compatibility.
- Python and TypeScript SDKs expose `authorize()`.
- Skill now teaches the agent to stop on `REVIEW`, not just `DENY`.
- `examples/authorize.py` and updated MCP/README/QUICKSTART.
- Tests cover payment authorization and the new MCP tool.

## 1.0.5

- Production URLs: `tradeguard.clearandfound.com` and
  `api.tradeguard.clearandfound.com` replace the old placeholder domains.
- Security and trademark contact addresses point to `clearandfound.com`.
- The release preflight now passes with no placeholders.

## 1.0.4

- Adds MCP success-path tests and a release preflight (`scripts/preflight.sh`).
- CI runs the MCP tests with an explicit glob, compatible with Node 20 and 22.
- Version aligned across VERSION, npm, PyPI and the release artifacts.

## 1.0.3

- MCP errors now carry a stable code (`QUOTA_EXCEEDED`, `RATE_LIMITED`,
  `UNAUTHORIZED`, `FORBIDDEN`, `ENGINE_UNAVAILABLE`) instead of a duplicated
  prefix.
- On `QUOTA_EXCEEDED` the MCP server creates a Stripe Checkout session and
  returns the payment link to the agent; if billing is disabled it links to the
  pricing page.
- The MCP `serverInfo.version` is read from `package.json`.
- Python and TypeScript SDKs distinguish a quota exhaustion from a rate limit,
  expose `retry_after` / `retryAfterMs`, and type `notional` as a number.

## 1.0.2

- License: Apache 2.0, with an explicit patent grant and NOTICE attribution
  when the client is redistributed.
- Trademark policy for the TradeGuard name and logo, plus a "Powered by
  TradeGuard" badge for customers and partners.

## 1.0.1

- The public repository ships only the starter `trading-desk` policy; the payment
  and procurement packs are installed from the console with a paid plan.
- All repository documentation is in English.
- `sdk/python/pyproject.toml` and the npm metadata make both packages publishable.
- Release workflow builds the ZIP, `SHA256SUMS`, the npm tarball and the Python
  wheel and sdist, and creates the GitHub release.
- `docs/PRICING.md`: free vs paid matrix, upgrade, portal and FAQ.

## 1.0.0

- `SKILL.md` for agents: when to call the engine, how to read a denial, fail closed.
- MCP server with `check_trade`, `get_decision` and `usage`.
- Python and TypeScript SDKs without dependencies.
- Three policy packs: trading desk, payment approvals, procurement.
- Examples and CI that validates policies, Python and the MCP server.
