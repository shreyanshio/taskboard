# Security & Operations

This document describes the production architecture, deployment requirements, and operational checks for TASKBOARD. It is intended to stay useful across releases; it does not contain environment values, credentials, or one-time deployment identifiers.

## Architecture

- **Frontend:** React and TypeScript application in `frontend/`, built with Vite and hosted on Cloudflare Pages.
- **Pages API:** Cloudflare Pages Functions in `frontend/functions/`.
- **Rate limiting:** A separate Cloudflare Worker in `workers/rate-limiter/`. Pages Functions call it through the `RATE_LIMITER` service binding.
- **Authentication and data:** Supabase Auth and Postgres.

Keep `workers/rate-limiter/` in the repository. Its TypeScript source, Wrangler configuration, and package scripts are the source of truth for the deployed rate-limiting Worker. The Worker is intentionally separate from the Pages application.

## Cloudflare configuration

### Pages service binding

The production Pages environment must have a service binding named `RATE_LIMITER` that targets the Worker named `taskboard-rate-limiter`.

Keep the binding in place. If a Pages deployment reports that the Worker cannot be found, deploy or repair the Worker first, verify that it exists, and then retry the Pages deployment. Do not remove the binding or introduce a fail-open bypass to make a deployment pass.

Keep preview configuration separate from production. When preview deployments are enabled, configure the required preview binding and use non-production Supabase credentials for preview environments.

### Environment variables and secrets

Configure these in the Cloudflare Pages project settings, using the correct Production and Preview scopes.

| Name | Purpose | Handling |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase URL used by the browser bundle | Public build-time configuration |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anon key used by the browser bundle | Public build-time configuration |
| `SUPABASE_URL` | Supabase URL used by Pages Functions | Runtime variable |
| `SUPABASE_ANON_KEY` | Supabase anon key used by server-side Supabase requests | Runtime secret or variable |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server-side Supabase access | Encrypted runtime secret only |
| `APP_TIMEZONE` | Server-side calendar and study-accounting timezone | Optional; defaults to `Asia/Kolkata` |
| `VITE_APP_TIMEZONE` | Browser-side calendar timezone | Optional; must match `APP_TIMEZONE` when a non-default timezone is configured |

Never put the service-role key or any other privileged credential in a `VITE_*` variable, frontend source file, README, issue, or commit. Browser-exposed variables must contain only values intended to be public.

### Rate Limiter Worker deployment

The Worker is deployed from `workers/rate-limiter/`. The GitHub Actions workflow at `.github/workflows/deploy-rate-limiter.yml` deploys it when relevant Worker files or the pinned frontend lockfile change, and can also be run manually.

For automated deployment, configure these repository Actions secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Use a Cloudflare API token with only the permissions required to deploy the Worker. Do not paste token values into source files or chat.

To validate or deploy manually from the repository root:

```bash
cd frontend
npm ci

cd ../workers/rate-limiter
npm run typecheck
npm run validate
npm run deploy
```

The Worker scripts use the Wrangler and TypeScript versions pinned by `frontend/package-lock.json`. Keep that lockfile committed; do not replace the scripts with an unpinned global Wrangler installation.

The Worker is configured without a public `workers.dev` endpoint or preview URLs. It is intended to be called through the Pages service binding, not exposed as a standalone public API.

## Database changes

The SQL migration directory is intentionally excluded from this repository. Maintain the migration files in the approved private project location and apply them through the Supabase SQL workflow.

The production migration sequence is:

1. `20261220000100_security_hardening_study_integrity.sql`
2. `20261220000200_study_accounting_public_leaderboard.sql`
3. `20261220000300_verified_study_ledger.sql`

Before applying any migration, inspect the project's migration state and schema. Apply only migrations that have not already been applied; never blindly rerun an earlier migration against production.

Migration 003 introduced a separate verified study ledger and preserves pre-existing history in a legacy archive. Older history remains available for personal continuity but is excluded from verified public rankings. Public study rankings are based on sessions credited to the verified ledger after that change.

## Security invariants

- Protected API routes must validate the Supabase-authenticated user on the server.
- User-owned reads and writes must remain scoped to the authenticated profile.
- Public leaderboard responses must contain only fields intended for public display. They must not expose email addresses, authentication identifiers, or private profile data.
- The leaderboard is intentionally public and read-only. Private workspace APIs remain authenticated.
- Study time used for verified rankings must be calculated and credited by the server. Do not trust client-submitted duration totals as authoritative.
- Keep request validation, field allowlists, and rate limiting in place when changing API routes.
- Do not grant browser roles direct access to privileged tables or views. Preserve the intended database grants and row-level security policies.
- If a credential is suspected to have been exposed, revoke or rotate it with its provider, update the encrypted Cloudflare secret, and redeploy. Removing a value from the latest source file alone does not revoke it.

## Release verification

After a production release, verify the deployment in Cloudflare and run a basic smoke test:

| Check | Expected result |
| --- | --- |
| `GET /api/health` | HTTP 200 and an alive status |
| `GET /api/ready` | HTTP 200 and a ready status |
| `GET /api/leaderboard?date=all` while signed out | Public read-only response with safe fields only |
| `GET /api/me` while signed out | HTTP 401 |
| `GET /api/tasks` while signed out | HTTP 401 |

Also verify that the public leaderboard renders while signed out, authenticated users can access their own workspace, and no user's private records appear in another user's account.

For study tracking, start a session, allow a server heartbeat to be recorded, reload the page, and confirm the displayed elapsed time remains consistent with the server's credited time. Check date rollover against the configured application timezone.

A successful asset upload alone is not sufficient: confirm the Cloudflare Pages deployment itself reaches a successful final status and that Pages Functions are published.

## Repository maintenance

- Keep `frontend/` and `workers/rate-limiter/` as separate deployable components.
- Keep the Worker's source and `wrangler.jsonc` together; do not commit generated `dist/`, `.wrangler/`, or dependency folders.
- Keep `frontend/package-lock.json` in sync with frontend dependencies.
- Keep SQL migrations and deployment credentials out of the public repository, in line with the project's current private-migration workflow.
