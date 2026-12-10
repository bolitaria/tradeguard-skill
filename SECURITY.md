# Security policy

## Reporting a vulnerability

Email **security@tradeguard.example** with:

- a description and the impact you expect,
- the steps to reproduce (request, headers, payload),
- the affected version (tag or commit).

Do not open a public issue for a vulnerability. We answer within 72 hours and
coordinate disclosure with you.

## Scope

This repository contains the client side: the skill, the MCP server, the SDKs
and the policy examples. The hosted decision engine is out of scope here; report
engine issues to the same address.

## Secrets

Never commit a `tg_live_...` key, an `.env` file or a Stripe key. If a key is
leaked, revoke it in the console and rotate it.
