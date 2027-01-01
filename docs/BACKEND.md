# Backend (Cloudflare Pages Functions + D1)

The provider API lives in `functions/` and deploys together with the site through the existing Cloudflare Pages git integration. Until the setup below is done every API route answers `503 not_configured` and the site itself is unaffected.

The app (TVMate-OP) contract, including request signing, is in `TVMate-OP/docs/PROVIDER_PLATFORM.md`. Both ends are tested against each other's formats: `tests/backend.test.ts` signs requests exactly like the app does.

## One-time setup

1. **Create the database**: Cloudflare dashboard > Storage & Databases > D1 > Create (any name, e.g. `mibworks`).
2. **Create the tables**: `D1_DATABASE_NAME=mibworks npm run db:migrate` (needs `wrangler login`). It is idempotent. Re-run it after pulling a newer `migrations/` file.
3. **Bind it**: Pages project > Settings > Bindings > Add > D1 database, variable name `DB` (production and preview).
4. **Secrets** (Settings > Variables and Secrets, type *Secret*): `TOKEN_PEPPER`, `ENCRYPTION_KEY`, `ADMIN_TASK_SECRET`. Generate with the commands in `.env.example`. Treat `TOKEN_PEPPER` and `ENCRYPTION_KEY` as permanent: changing them invalidates every issued token and every stored provider secret.
5. **Variable**: `APP_URL` = the origin that serves the TVmate OP PWA. Invitation links are `APP_URL/i/<token>`. Add `APP_ORIGINS` only if more than one origin calls `/v1`.
6. Redeploy (push, or Deployments > Retry). In the app build set `VITE_TVMATE_API_URL` to **this site's origin** (the `/v1/*` routes live here).
7. Optional but recommended: GitHub repo secrets `SITE_URL` and `ADMIN_TASK_SECRET` enable `.github/workflows/outbox.yml`, which retries failed provider webhooks every 5 minutes.

## Creating a test provider (until the admin console exists)

```
TOKEN_PEPPER=<same as Pages> ENCRYPTION_KEY=<same as Pages> \
  node scripts/seed-provider.mjs --name "Acme TV" --allocation 25 \
  --webhook https://hooks.acme.example/tvmate --logo https://acme.example/logo.png \
  --privacy https://acme.example/privacy > seed.sql
npx wrangler d1 execute mibworks --remote --file=seed.sql
```

It prints the provider's API key and webhook signing secret once (stderr). Then:

```
curl -X POST https://<site>/api/stream/tokens -H "Authorization: Bearer tvk_..." \
  -H "Content-Type: application/json" \
  -d '{"packageId":"pkg_...","quantity":1,"expiresInDays":30,"batchLabel":"first test","customerRef":"cust-1"}'
```

The response contains `tokens[].url`, e.g. `https://app.example.com/i/<token>`. Open it with the app (`VITE_TVMATE_API_URL` set) to run the real flow.

## How token creation stays consistent between site and app

| Concern | Site (`functions/`) | App (`TVMate-OP/src/provider/`) |
|---|---|---|
| Token shape | 32 random bytes, base64url, 43 chars | accepts `^[A-Za-z0-9_-]{20,128}$` |
| Link | `APP_URL + /i/ + token` | parses `/i/<token>` from any host |
| Storage | `HMAC-SHA256(TOKEN_PEPPER, token)` only | never persisted beyond the pending 24 h entry |
| Quota | D1 triggers refuse tokens beyond the allocation; revoked and expired tokens free their slot | n/a |
| Consume | only `POST /v1/invitations/redeem`, one atomic batch | only after the user taps Accept; opening a link never calls it |
| Consent | preview lists the exact fields and a disclosure version; redeem must match both | sends exactly what the user ticked, and refuses unknown fields |
| Retry | `Idempotency-Key` per install returns the original result | one key per opened invitation |
| Request auth | ECDSA P-256 signature over method, path, body hash, timestamp, nonce; nonce stored | signs with a non-extractable device key |

Token status mapping to the product spec: `unused` = Active, `redeemed` = Redeemed, `revoked` = Revoked, `expired` = Expired (also derived from `expires_at` so no sweep is needed). Provisioning and Provisioning failed are connection states shown next to a redeemed token.

## Provider flow after redemption

1. Redeem writes the redemption, a `provisioning` connection, an entitlement and a **webhook outbox row** in one transaction, then attempts delivery immediately. The event `invitation.redeemed` is signed `v1=hex(HMAC-SHA256(secret, "<timestamp>.<body>"))` with headers `X-TVmate-Event-Id`, `X-TVmate-Timestamp`, `X-TVmate-Signature`, and carries only the provider-scoped `installRef`, your `customerRef`, the entitlement and the fields the user agreed to share.
2. Failed deliveries retry with backoff (8 attempts). If all fail the connection becomes `failed` so the customer is not left waiting.
3. The provider creates the account on its own system and calls `POST /api/stream/connections/:id/provision` with `Authorization: Bearer tvk_...`, a unique `X-TVmate-Event-Id`, and a current `X-TVmate-Timestamp` (unix seconds):
   `{ "status": "active", "accountRef": "...", "source": { "type": "xtream", "url": "...", "username": "...", "password": "..." } }` or `{ "status": "failed", "reason": "..." }`. Repeating an event id is acknowledged without being applied twice.
4. The app polls `GET /v1/connections/:id`, receives the source once the connection is `active` (decrypted from AES-GCM storage), and creates its source.
5. Suspend, renew and revoke: `POST /api/stream/connections/:id/status`.

No provider adapter is simulated. The only integration type is the signed webhook plus callback above; test it against a real endpoint you control.

## What is NOT built yet (deliberately)

- **Login and registration.** `requireProvider` already accepts the cookie `tvmate_session` (opaque value whose SHA-256 is `sessions.id_hash`, joined to the provider's owning `users` row; writes need same-origin `Origin` plus `X-Requested-With: tvmate-portal`). When you build `POST /api/stream/auth/login`, create that session row and `Set-Cookie: tvmate_session=<random>; HttpOnly; Secure; SameSite=Strict; Path=/`, and the portal works unchanged. Add Turnstile and a slow password hash (argon2id/scrypt or an IdP).
- **Provider application, admin console, API-key management UI, billing records.** Providers are approved by setting `providers.approval_status = 'approved'`; allocations and packages are rows in `entitlement_packages` and `license_allocations`. API keys are rows in `provider_api_keys` (hash only; the seed script shows the format).
- **Provider settings** (webhook URL and secret) are still seed/SQL-managed. If you build the form, store the secret with the same AES-GCM scheme (`functions/_lib/crypto.ts`, AAD `provider:<id>:webhook`) and keep `isSafeWebhookUrl` validation.
- **Entitlement type `tvmate_premium`** exists in the schema but nothing grants app premium features. Decide the Google Play billing policy first (see the app's docs).

## Tests

`npm test` runs the real SQL (triggers, transactions, `changes()`) through a D1-compatible harness on `node:sqlite`, including 15 concurrent redemptions of one token, quota races, tenant isolation, replay and tamper rejection, and the seed script. They do not replace a staging run against real D1: do one end-to-end redemption with the real app before launch.

## Newbaru registry (`/api/newbaru/*`)

Needs only the `DB` D1 binding; tables are created on the first request. Archives (5 MB max) are stored in D1, so there is no R2 bucket.

Unsandboxed plugins are held for review. To approve (needs the `ADMIN_TASK_SECRET` secret):

```
curl -X POST https://<site>/api/newbaru/packages/<name>/<version>/review -H "Authorization: Bearer <ADMIN_TASK_SECRET>" -d '{"approve":true}'
```
