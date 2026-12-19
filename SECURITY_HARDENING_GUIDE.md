# TASKBOARD — Security Hardening & Deployment Recovery Guide

This guide reflects the current post-hardening architecture, local-only database migration sequence, public leaderboard security model, and exact recovery steps for the Cloudflare Pages deployment failure (`6f724054-746d-4fbb-9463-c6164de1de33`).

> **Why commit `ff7ee0de` failed to publish on Cloudflare Pages:**  
> `Service binding 'RATE_LIMITER' references Worker 'taskboard-rate-limiter' which was not found.`  
> The correct fix is to deploy `taskboard-rate-limiter` first — **never** remove the `RATE_LIMITER` binding or add fail-open bypasses.

---

## 1. Exact Deployment Recovery Sequence

### Step 1 — Apply the local-only Supabase SQL migrations

The SQL migration files are intentionally **not tracked in the GitHub repository**. Keep your copies outside the repository working tree, for example in a private local folder such as D:\TASKBOARD-private\supabase-migrations\.

Apply these files in this exact order:

1. **20261220000100_security_hardening_study_integrity.sql**
2. **20261220000200_study_accounting_public_leaderboard.sql**
3. **20261220000300_verified_study_ledger.sql**

**Do not blindly rerun 001 or 002.** Check your Supabase schema first. If 001 and 002 are already applied, apply only 003. If neither is applied, apply all three in order. Never deploy the updated Pages Functions until the database work is complete and verified.

Migration 003 addresses a provenance flaw: the previous implementation could combine old legacy_unverified seconds with new seconds and mark the combined row server_verified. Migration 003 archives the existing personal history unchanged, creates a separate study_history_verified ledger, and moves daily/all-time public leaderboard calculations to that ledger. Since old mixed rows cannot be reliably separated after the fact, **pre-existing history remains available for personal history but does not count toward verified public rankings**. Verified public scores begin accruing from sessions credited after migration 003.

After applying, verify:

```sql
select count(*) as preserved_legacy_rows
from public.study_history_legacy_archive;

select count(*) as verified_rows
from public.study_history_verified;

select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('study_history_verified', 'leaderboard_verified_view')
order by table_name, grantee;

select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    '_tb_rebuild_study_history_projection',
    '_tb_split_and_credit_study_interval',
    'tb_study_reset_day'
  );
```

Confirm that the archive count matches the number of history rows present before migration 003, the verified ledger is initially empty, and the verified table/view are not directly readable by anon or authenticated.
---

### Step 2 — Deploy `taskboard-rate-limiter` Worker (Using Pinned Wrangler)

Do **not** run unpinned `npx wrangler deploy` inside `workers/rate-limiter/`. Use the repository's lockfile-pinned Wrangler binary under `frontend/node_modules`:

1. Confirm in Cloudflare Dashboard (**Workers & Pages**) that namespace IDs `41001`–`41014` in `workers/rate-limiter/wrangler.jsonc` do not conflict with existing bindings in your account.
2. Ensure dependencies are installed once in `frontend/`:
   ```bash
   cd frontend && npm ci
   ```
3. Authenticate Wrangler locally (if deploying manually) or configure GitHub Actions secrets (`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`) for `.github/workflows/deploy-rate-limiter.yml`:
   ```bash
   cd workers/rate-limiter
   npm run typecheck
   npm run validate
   npm run deploy
   ```
   *(The `deploy` script runs `node ../../frontend/node_modules/wrangler/bin/wrangler.js deploy --config wrangler.jsonc`.)*
4. Verify `taskboard-rate-limiter` actually exists in **Cloudflare Dashboard → Workers & Pages**:
   - Script name is exactly `taskboard-rate-limiter`.
   - `workers.dev` is **Disabled** (`workers_dev: false`).
   - Preview URLs are **Disabled** (`preview_urls: false`).
   - **No public routes** or custom domains are attached.
   - All 14 `RL_*` native Rate Limit bindings appear under **Settings → Bindings**.

> Cloudflare's Workers Rate Limiting API counters are eventually consistent per edge location (approximate protection, not strict global locking).

---

### Step 3 — Verify Pages Service Binding & Environment Separation

In **Cloudflare Dashboard → Workers & Pages → `taskboard` → Settings**:

1. **Bindings (Production):** Confirm Service binding `RATE_LIMITER` points to `taskboard-rate-limiter`.
2. **Bindings (Preview, if enabled):** Configure a separate Preview binding (and separate staging Supabase project — **never** copy Production secrets into Preview).
3. **Environment Variables:**
   - Build-time (`VITE_*`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable/anon only).
   - Calendar timezone: when `APP_TIMEZONE` is set to anything other than `Asia/Kolkata`, set `VITE_APP_TIMEZONE` to the exact same IANA timezone so browser day boundaries match server accounting. When both are omitted, both default to `Asia/Kolkata`.
   - Runtime secrets (encrypted, non-`VITE_`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `APP_TIMEZONE` (default `Asia/Kolkata`, must match an IANA timezone in `pg_catalog.pg_timezone_names`).

---

### Step 4 — Retry Pages Deployment & Smoke Test

Only **after Steps 1–3 are verified**, trigger a deployment for the merged `main` commit and verify the deployment reaches **Success** (Functions published — not just asset upload).

Smoke test:
- `GET https://taskboard-5w6.pages.dev/api/health` → `200 {"ok":true,"status":"alive"}`
- `GET https://taskboard-5w6.pages.dev/api/ready` → `200 {"ok":true,"status":"ready"}`
- `GET https://taskboard-5w6.pages.dev/api/leaderboard?date=all` (no Bearer token) → `200` with safe public fields only (no `email`/`auth_id`)
- `GET https://taskboard-5w6.pages.dev/leaderboard` (logged out) → renders public read-only leaderboard page
- `GET https://taskboard-5w6.pages.dev/api/me` (no Bearer token) → `401`
- `GET https://taskboard-5w6.pages.dev/api/tasks` (no Bearer token) → `401`
- `GET https://taskboard-5w6.pages.dev/api/rest/users` (no Bearer token) → `401`
- `GET https://taskboard-5w6.pages.dev/api/rest/leaderboard_view` (authenticated) → `403`
- `POST https://taskboard-5w6.pages.dev/api/rest/study_history` (authenticated) → `405`
- Start study timer → wait for heartbeat → reload browser → confirm elapsed clock matches server time without jumping forward.
- Inspect response headers on `/`: confirm `Content-Security-Policy` contains `img-src 'self' https://*.googleusercontent.com data:` (no broad `https:`).

---

## 2. Study-Time Accounting & Legacy Provenance Model

- **Server-verified sessions (`source = 'server_verified'`):**
  - Elapsed intervals are calculated exclusively with PostgreSQL `now()`.
  - Intervals crossing local midnight in `APP_TIMEZONE` are split cleanly across calendar dates in `public.study_history` without mutating current-day `users.study_subjects` backwards.
  - Global cap: **86,400 seconds (24h) per user per calendar day across all subjects combined**; single continuous interval cap: **43,200 seconds (12h)**.
  - Timer metadata returned to the frontend includes `session_id`, `subject_id`, `subject_name`, `subject_color`, `started_at`, and `last_heartbeat_at`. The UI anchors to `last_heartbeat_at` so reloads never double-count credited seconds.
  - Partial/full resets discard the uncredited trailing interval of matching active session(s) and touch only today's `server_verified` row — previous dates and legacy history stay intact.
  - Renaming/recoloring a subject updates active `study_sessions` metadata atomically; deleting an active subject finalizes & credits its elapsed interval before completing the session; starting an unknown subject is rejected (`422` / `22023`).
- **Legacy pre-migration history (`source = 'legacy_unverified'`):**
  - Preserved untouched for personal continuity and historical analytics.
  - Strictly excluded from both daily and all-time public verified leaderboards (`public.leaderboard_verified_view` + `source = 'server_verified'` filter).

---

## 3. Public Leaderboard Security Model

- `GET /api/leaderboard` and frontend route `/leaderboard` are intentionally **public and read-only** (no login required).
- Protected by `preauth_burst` (30/10s), `preauth_sustained` (120/60s), and dedicated `leaderboard` (30/60s per IP) rate limits before hitting Supabase.
- Accepts **only** `?date=all` or `?date=YYYY-MM-DD`; rejects unknown/duplicate parameters (`400`).
- Returns explicit safe fields only (`id`, `name`, `avatar_url`, `today_study_seconds` or `total_study_seconds`, `study_date`, `xp_total`, `current_level`). Never returns `email`, `auth_id`, or private profile fields.
- Uses `Cache-Control: public, max-age=30, stale-while-revalidate=30`. All authenticated routes keep `Cache-Control: no-store`.
- All other routes (`/`, `/calendar`, `/study`, `/routines`, `/analytics`, `/insights`, `/profile`) and APIs (`/api/me`, `/api/tasks`, `/api/rest/*`, etc.) remain strictly authenticated.

---

## 4. CSP & External Image Policy

- Enforced `Content-Security-Policy` in `frontend/public/_headers`:
  - `img-src 'self' https://*.googleusercontent.com data:` — restricts external images strictly to Google OAuth avatars (the only external image provider used by TASKBOARD).
  - `style-src 'self' 'unsafe-inline'` — retained because React, Motion, Recharts, and Sonner apply inline `style=""` attributes at runtime.
  - `script-src 'self'`, `object-src 'none'`, `frame-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `upgrade-insecure-requests`.

---

## 5. Manual Secret-Rotation & Cloudflare WAF Checklist

- **Supabase API Keys:** Confirm any previously shared secret key (`sb_secret_...` or legacy `service_role`) is revoked/rotated in **Supabase Dashboard → Project Settings → API Keys**, and updated only in Cloudflare Pages runtime secrets.
- **Supabase Auth:** Verify Site URL (`https://taskboard-5w6.pages.dev`), Redirect URLs (`https://taskboard-5w6.pages.dev/auth`), and Auth rate limits remain enabled.
- **Git history:** Commit `18ccf1d` previously committed `.env` (removed in `57fcd28`); legacy HTML commits contained a public `anon`-role JWT. History was not rewritten automatically.
- **Custom Domain WAF (optional):** Zone-level Cloudflare WAF rate-limiting rules apply only to a custom domain, not `*.pages.dev`.

---

## 6. Rollback Guidance

- To revert **application code**, redeploy the previous known-good Pages deployment from Cloudflare Dashboard (e.g., `63b2d8c3`).
- To revert **SQL migration `20261220000200`**, see the non-destructive rollback block at the bottom of `supabase/migrations/20261220000200_study_accounting_public_leaderboard.sql` — never drop `study_history` or `study_sessions` tables.
