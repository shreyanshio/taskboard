# Cloudflare Pages Deployment Guide (`CLOUDFLARE_DEPLOYMENT.md`)

## 1. Create the Cloudflare Pages Project
1. Log in to **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select repository `shreyanshio/taskboard` and production branch `main`.
3. Configure build settings:
   - **Project name**: `taskboard` (target URL: `https://taskboard.pages.dev`)
   - **Root directory**: `frontend`
   - **Build command**: `npm ci && npm run build`
   - **Build output directory**: `dist`

---

## 2. Pages Functions & `_routes.json`
- Pages Functions live under `frontend/functions/api/[[path]].ts` (relative to the `frontend` root directory).
- `frontend/public/_routes.json` is copied into `frontend/dist/_routes.json` during `vite build`:
  ```json
  {
    "version": 1,
    "include": ["/api/*"],
    "exclude": []
  }
  ```
- This ensures static assets and SPA routes (`/`, `/auth`, `/calendar`, `/study`, etc.) are served directly by Cloudflare's CDN with zero Worker invocations, while `/api/*` requests invoke the TypeScript Pages Function.

---

## 3. Environment Variables & Encrypted Secrets
Configure these in **Cloudflare Pages** → **Settings** → **Environment variables** (for both **Production** and **Preview** environments):

### Build & Public Client Variables (Plaintext)
- `VITE_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public anon/publishable key

### Pages Functions Runtime Bindings
- `SUPABASE_URL` — Same Supabase project URL
- `SUPABASE_ANON_KEY` — Same Supabase public anon key
- `SUPABASE_SERVICE_ROLE_KEY` — **(Mark as Encrypted Secret)** Supabase service-role key, used exclusively inside Pages Functions
- `APP_TIMEZONE` — `Asia/Kolkata` (optional; defaults to `Asia/Kolkata`)

> **Never** place `SUPABASE_SERVICE_ROLE_KEY` inside `VITE_*` variables, `.env`, or `wrangler.jsonc`.

---

## 4. Supabase & Google OAuth Setup
1. In **Supabase Dashboard** → **Authentication** → **URL Configuration**:
   - **Site URL**: `https://taskboard.pages.dev`
   - **Redirect URLs**:
     - `https://taskboard.pages.dev/auth`
     - `https://*.taskboard.pages.dev/auth` (for Preview deployments)
     - `http://localhost:8788/auth` (for local `wrangler pages dev dist`)
     - `http://localhost:5173/auth` (for local `vite` dev)
2. In **Google Cloud Console** → **OAuth 2.0 Client ID**:
   - Authorized redirect URI must point to Supabase's callback: `https://<project-ref>.supabase.co/auth/v1/callback`.

---

## 5. Free-Plan Resource Considerations
- **Limits**: 100,000 Worker/Function requests/day, 10 ms CPU time/invocation, 128 MB memory, 50 subrequests/invocation.
- **Static assets**: Bypass Functions via `_routes.json` (unlimited/free).
- **Per-API subrequests**: `/api/health` (0), `/api/ready` (1), `/api/me` (2–3), `/api/bootstrap` (5), `/api/study/sync` (4), `/api/routines/analytics` (4), `/api/leaderboard` (3–4). All routes operate well within the 50-subrequest and 10 ms CPU limits without background polling or cron jobs.

---

## 6. Troubleshooting
- **401 Unauthorized on `/api/*`**: Confirm `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set in Pages Functions Runtime variables (not only `VITE_*` build variables).
- **503 Database service is not configured**: Confirm `SUPABASE_SERVICE_ROLE_KEY` is added as an encrypted secret in Pages Runtime variables.
- **Google OAuth redirects to localhost or errors on `/auth`**: Verify `https://taskboard.pages.dev/auth` is listed in Supabase Auth Redirect URLs.
