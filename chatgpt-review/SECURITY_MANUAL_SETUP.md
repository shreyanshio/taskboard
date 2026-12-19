# TASKBOARD — Manual Security Setup & Production Checklist

Because live Supabase and Cloudflare accounts are not modified automatically, complete the following manual steps in your production dashboards:

---

## 1. Supabase Database Verification & Hardening

1. Open the **Supabase Dashboard → SQL Editor** for your TASKBOARD project.
2. Run [`supabase/security_audit.sql`](supabase/security_audit.sql) to inspect live RLS status, table policies, role grants (`anon`, `authenticated`), views, and `SECURITY DEFINER` functions.
3. Run [`supabase/security_hardening.sql`](supabase/security_hardening.sql) to:
   - Revoke direct `anon` grants on private tables and `leaderboard_view`.
   - Enforce `routine_logs -> routines` parent ownership inside RLS.
   - Lock `search_path` on `public.current_app_user_id()`.
   - Explicitly deny client access to `public.telegram_login_tokens`.

---

## 2. Cloudflare WAF & Distributed Rate Limiting

Cloudflare Pages Functions run across stateless edge isolates, so distributed rate limiting should be enforced at the Cloudflare edge before requests reach Functions:

1. Open **Cloudflare Dashboard → Security → WAF → Rate limiting rules**.
2. Create rules protecting `/api/*`:
   - **Rule 1 (API Write Protection):** Match `URI Path starts with /api/` and `Request Method in (POST, PATCH, DELETE)` — e.g., `60 requests per 1 minute` per IP, action: `Block` or `Managed Challenge`.
   - **Rule 2 (Readiness / Leaderboard):** Match `URI Path in (/api/ready, /api/leaderboard)` — e.g., `30 requests per 1 minute` per IP.

---

## 3. Environment Variables & Dependency Maintenance

- Verify **Cloudflare Pages → Settings → Environment variables**:
  - `SUPABASE_URL` (server-side)
  - `SUPABASE_ANON_KEY` (server-side)
  - `SUPABASE_SERVICE_ROLE_KEY` (**encrypted secret**, never prefixed with `VITE_`)
  - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public build-time client config)
- **Dependency upgrade note:** `npm audit` flagged `zod < 4.6.6` (GHSA-mrhx-c7xc-m3w5, High) and dev-only `vitest` / `tinypool` advisories. When convenient, schedule a major dependency upgrade (`zod@4.6.7+`, `vitest@5.1.2+`) and re-run `npm run test` and `npm run build`.
