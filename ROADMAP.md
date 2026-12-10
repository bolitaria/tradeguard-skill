# Roadmap

What ships next and why. Dates are intentionally missing; order is the promise.

## Now — v1.0

- [x] Skill, MCP server and dependency-free SDKs
- [x] HTTPS-only clients
- [x] Starter `trading-desk` policy
- [x] CI, CodeQL and Dependabot
- [ ] Publish `tradeguard-mcp` on npm
- [ ] Publish `tradeguard` on PyPI
- [ ] Live API URL replacing `api.tradeguard.clearandfound.com`

## Next — v1.1

- [ ] `npx tradeguard-mcp` as the default MCP install
- [ ] 30-second demo GIF at the top of the README
- [ ] Python typing stubs and `py.typed`
- [ ] `traceparent` propagation for distributed tracing
- [ ] Example: LangGraph and CrewAI agents

## Later — v2

- [ ] Policy authoring helpers (`tradeguard.policies` builder)
- [ ] Webhook on `DENY` for human review
- [ ] Batch decisions endpoint
- [ ] Official Docker image for the MCP server over stdio

## Not planned

- The decision engine. It is a hosted service, not part of this repo.
- A second language for the SDKs. Python and TypeScript cover the agent stacks.
