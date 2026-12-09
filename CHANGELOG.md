# Changelog

## 1.0.2

- All repository documentation is in English (quickstart, MCP, SDKs, examples).
- `sdk/python/pyproject.toml` so `pip install -e sdk/python` works.

## 1.0.1

- The public repository ships only the starter `trading-desk` policy. The payment
  and procurement packs are installed from the console with a paid plan.

## 1.0.0

- `SKILL.md` for agents: when to call the engine, how to read a denial, fail closed.
- MCP server with `check_trade`, `get_decision` and `usage`.
- Python and TypeScript SDKs without dependencies.
- Three policy packs: trading desk, payment approvals, procurement.
- Examples and CI that validates policies, Python and the MCP server.
