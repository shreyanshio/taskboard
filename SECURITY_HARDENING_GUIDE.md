# TASKBOARD — Security Hardening Deployment & Manual Operations Guide

This guide documents the manual Cloudflare, Supabase, and secret-rotation steps that cannot be safely executed from repository code alone.

> **Do not deploy the updated Pages application until Steps 1–3 below are completed.**

---

## Deployment Sequence

### Step 1 — Apply the Supabase SQL Migration (BEFORE deploying frontend/Pages)

1. Open your Supabase project → **SQL Editor**.
2. Paste and review the full contents of:
   `supabase/migrations/20261220000100_security_hardening_study_integrity.sql`
3. Confirm:
   - It is wrapped in `BEGIN ... COMMIT` (non-destructive).
   - It dynamically detects `public.users.id`'s actual column type.
   - It locks down `public.leaderboard_view` (revokes direct `anon`/`authenticated` `SELECT`, grants `SELECT` only to `service_role`).
   - It marks existing `public.study_history` rows as `source = 'legacy_unverified'` without modifying or deleting any historical durations.
   - It creates/aligns `public.study_sessions` with a unique active-session index and locked `SECURITY DEFINER` RPC functions (`service_role` only).
4. Execute the migration once.
5. Verify in SQL Editor:
   ```sql
   -- Confirm direct access to leaderboard_view is revoked from anon/authenticated
   select grantee, privilege_type
   from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'leaderboard_view';

   -- Confirm RPC functions exist
   select routine_name
   from information_schema.routines
   where routine_schema = 'public' and routine_name like 'tb_study_%';
   ```
   Expected: `leaderboard_view` shows `service_role` (NOT `anon` or `authenticated`), and all 5 `tb_study_*` functions exist.

---

### Step 2 — Check Namespace IDs & Deploy the Rate Limiter Worker

1. Verify in Cloudflare Dashboard (**Workers & Pages**) that namespace IDs `41001`–`41014` in `workers/rate-limiter/wrangler.jsonc` do not conflict with any existing Rate Limiting binding in your Cloudflare account. If any conflict exists, change only those integer strings before deploying.
2. From `workers/rate-limiter/`, deploy the internal-only Worker:
   ```bash
   npx wrangler deploy
   ```
3. Confirm in Cloudflare Dashboard that `taskboard-rate-limiter`:
   - Has **`workers.dev` disabled** (`workers_dev: false`).
   - Has **Preview URLs disabled** (`preview_urls: false`).
   - Has **no public routes** or custom domains attached.
   - Is reachable **only** via the internal Service Binding from Pages.

> **Important note on Cloudflare Rate Limiting semantics:** Cloudflare's native Workers Rate Limiting API counters are eventually consistent and scoped per edge data-center location. They provide fast, approximate abuse protection rather than strict globally synchronized counting.

---

### Step 3 — Configure Cloudflare Pages Service Binding & Environment Variables

In Cloudflare Dashboard → **Workers & Pages → `taskboard` → Settings**:

1. **Bindings** → Add **Service binding** for **Production** (and separately for **Preview** if previews are enabled):
   - Variable name: `RATE_LIMITER`
   - Service: `taskboard-rate-limiter`
2. **Environment variables** — confirm strict separation:
   - **Frontend / Build-time (`VITE_*`)**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable/anon key **only**).
   - **Pages Functions runtime (encrypted secrets)**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret key — **never** prefixed with `VITE_`).
   - Do **not** copy Production secrets into the Preview environment; configure a separate staging/non-production Supabase project for Preview if needed.
3. Because Pages Functions fail safely (`HTTP 503`, `Retry-After: 5`) if `RATE_LIMITER` is missing or unreachable, verify the binding exists **before** merging/deploying the PR.

---

### Step 4 — Deploy TASKBOARD Pages Application & Verify

1. Merge the PR (only after explicit review and Steps 1–3 are complete) so Cloudflare Pages builds `frontend/` (`npm run build` → `dist/`).
2. Verify live behavior:
   - `GET https://taskboard-5w6.pages.dev/api/health` → `200 {"ok":true,"status":"alive"}`
   - `GET https://taskboard-5w6.pages.dev/api/ready` → `200 {"ok":true,"status":"ready"}` (and sending >10 requests/min from one IP returns `429` with `Retry-After`)
   - `GET https://taskboard-5w6.pages.dev/api/leaderboard` without a Bearer token → `401`
   - `POST https://taskboard-5w6.pages.dev/api/rest/study_history` with a valid Bearer token → `405`
   - `POST https://taskboard-5w6.pages.dev/api/rest/users` with a valid Bearer token → `405`
   - Starting/stopping a study timer updates server-verified elapsed time cleanly.
   - Verify deployed response headers on `/` include `Content-Security-Policy`, `Content-Security-Policy-Report-Only`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`.

---

### Step 5 — Cloudflare WAF & Rate Limiting (Custom Domain Note)

- Cloudflare zone-level WAF / Rate Limiting rules apply only to a **custom domain** on a Cloudflare zone — they do **not** automatically protect the default `taskboard-5w6.pages.dev` hostname.
- If you attach a custom domain later, add free-tier/available WAF Rate Limiting rules (start in **Log** mode before switching to **Block**):
  - `/api/ready`: max 10 req / 1 min per IP
  - `/api/leaderboard`: max 30 req / 1 min per IP
  - `/api/*`: max 120 req / 1 min per IP (excluding static assets)

---

### Step 6 — Secret Rotation & Git History Follow-Up

1. **Historical `.env` commits found in Git history** (no secret values printed or retained in this repository):
   - Commit `18ccf1d` committed a `.env` file (24 bytes; non-KV content), removed by `57fcd28`.
   - Commit `c4d46f3` (and earlier legacy HTML commits) contained an embedded Supabase JWT with `role: "anon"` (public anon key, not `service_role`).
2. **Manual rotation checklist**:
   - In **Supabase Dashboard → Project Settings → API Keys**: confirm any previously shared secret key (`sb_secret_...` or legacy `service_role`) has been **revoked and replaced**. Update `SUPABASE_SERVICE_ROLE_KEY` in Cloudflare Pages Production settings only.
   - In **Supabase Dashboard → Authentication → URL Configuration**: verify **Site URL** is `https://taskboard-5w6.pages.dev` and **Redirect URLs** includes only `https://taskboard-5w6.pages.dev/auth` (and explicit local dev/preview origins if intentionally needed).
   - In **Supabase Dashboard → Authentication → Rate Limits**: confirm Google OAuth / Auth endpoint rate limits remain enabled (Pages Functions rate limits do not cover direct Supabase Auth calls).
   - Rewriting Git history (`git filter-repo`) is destructive and was **not** performed automatically; consider it only with explicit coordination if the repository stays public.

---

### Step 7 — CSP Report-Only Tightening Follow-Up

`frontend/public/_headers` currently:
- Enforces `script-src 'self'`, `object-src 'none'`, `frame-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`, and `style-src 'self' 'unsafe-inline'` (required for React/Motion/Recharts/Sonner inline style attributes).
- Adds `Content-Security-Policy-Report-Only` restricting `img-src` to `'self' https://*.googleusercontent.com data:` so you can monitor whether users rely on custom non-Google HTTPS avatar hosts before enforcing a narrower `img-src`.
