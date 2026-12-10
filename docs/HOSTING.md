## Hosting the free key

The skill is public; the free key requires a live engine. The current
`tradeguard.clearandfound.com` DNS/certificate is not serving this engine, so the
landing must point to a working HTTPS API before LinkedIn.

### Minimum production shape

- API: `tradeguard` Docker image, 2 replicas, HTTPS.
- PostgreSQL 15 with backups/PITR.
- Redis 7 for rate limiting.
- Caddy/Nginx TLS in front of the app.
- Secrets: `JWT_SECRET`, `EVIDENCE_SIGNING_KEY`, `WEBHOOK_SECRET_KEY`, DB/Redis
  URLs, Stripe test/live keys.
- `SIGNUP_ENABLED=true`, `SIGNUP_TOKEN` for invite-only or empty for open.
- CORS: the landing origin.

### Options

1. **VPS + Docker Compose** — use `deploy/docker-compose.prod.yml` and
   `deploy/Caddyfile`; point DNS at the VPS; Caddy gets TLS automatically.
2. **Fly.io / Render / Railway** — deploy the Docker image, add managed
   PostgreSQL and Redis, set the same environment variables, attach the domain.
3. **Temporary tunnel** — `cloudflared tunnel --url http://127.0.0.1:18080` gives
   a valid HTTPS URL for a demo, but it is **not** durable. Do not use it as the
   LinkedIn free-key destination.

### Landing

`site/` is a static landing. Configure the API at runtime:

```js
window.TRADEGUARD_API_URL = "https://api.your-domain.com";
```

or open `site/index.html?api=https://api.your-domain.com` for a preview.

Free signup calls `POST /v1/signup`; the form is disabled when no API is
configured, so a broken key can never be shown.

### Launch gate

- [ ] `curl https://api.<domain>/actuator/health` returns UP with a valid cert.
- [ ] `POST /v1/signup` creates a workspace and returns a `tg_live_...` key.
- [ ] `POST /v1/authorize` with that key returns ALLOW/DENY/REVIEW.
- [ ] Landing form creates a key.
- [ ] Privacy link resolves.
- [ ] Only then publish LinkedIn.
## Verification note

A temporary Cloudflare quick tunnel was used to prove the full path over public
TLS:

```text
GET  /actuator/health → 200
POST /v1/signup       → 201 (workspace + tg_live_...)
POST /v1/authorize    → ALLOW + evidenceHash
POST /v1/signup via the /launch/ form → tg_live_...
```

The tunnel was stopped; it is **not** a durable endpoint and must not be used in
LinkedIn. It only proves the landing/free-key flow works once the API has a
permanent HTTPS host and CORS origin.
