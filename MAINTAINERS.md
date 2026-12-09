# Maintainers

## Roles

| Role | Owns |
|---|---|
| **Product owner** | roadmap, pricing, what is free and what is paid |
| **Maintainer** | code review, releases, security reports, dependencies |

## How decisions are made

- Roadmap changes: product owner, with a note in `ROADMAP.md`.
- Contract changes: maintainer, with a major version.
- Security fixes: maintainer, private until a patch is out.

## Response times

| Channel | Target |
|---|---|
| Security report | 72 hours |
| Bug with a decisionId | 5 working days |
| Feature request | best effort, no promise |

## Release ownership

Whoever cuts the release runs `docs/RELEASING.md` end to end and verifies the
npm and PyPI artifacts after the workflow finishes.
