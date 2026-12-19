# TASKBOARD — Pre-Migration Repository Audit (`MIGRATION_AUDIT.md`)

## 1. Current Architecture
- **Frontend**: React 19 + TypeScript + Vite (`frontend/`), using Tailwind CSS v4, React Router v7, TanStack Query v5, Zustand v5, Motion for React, Recharts, Lucide React, and `sonner`. Built into `frontend/dist/`.
- **Legacy Frontend**: Root `index.html` (3,432-line Midnight Indigo HTML/CSS/JS monolith, kept as fallback in `app.py`).
- **Backend**: Python FastAPI (`app.py`) + Uvicorn (`Procfile`), using `httpx` to proxy/authenticate against Supabase Auth and PostgREST with `SUPABASE_SERVICE_ROLE_KEY`, plus optional temporary Guest Preview (`guest_preview.py`).
- **Bot Process**: Embedded `python-telegram-bot` v22.7 polling worker (`telegram_bot.py`) started inside FastAPI's `startup_event`, backed by SQLite (`/data/` or `/tmp/`) or `public.telegram_login_tokens`.
- **Database & Auth**: Supabase PostgreSQL + Supabase Auth (Google OAuth, Email/Password, Password Reset, and synthetic Telegram auth).
- **Previous Hosting**: Railway (`Procfile`, `runtime.txt`).

---

## 2. Current API Endpoint Inventory (`app.py`)
| Endpoint | Methods | Purpose | Status in Target TS Architecture |
|---|---|---|---|
| `/api/health` | `GET` | Application liveness probe | Port to Pages Function |
| `/api/ready` | `GET` | Database readiness probe (`users` `select=id&limit=1`) | Port to Pages Function |
| `/api/config` | `GET` | Public guest-mode config flag | Remove (Google-only production auth) |
| `/api/auth/guest` | `POST` | Issue temporary guest token | Remove (Google-only production auth) |
| `/api/auth/login` | `POST` | Supabase email/password sign-in | Remove (Google-only SDK auth) |
| `/api/auth/signup` | `POST` | Supabase email/password sign-up | Remove (Google-only SDK auth) |
| `/api/auth/recover` | `POST` | Supabase password recovery email | Remove (Google-only SDK auth) |
| `/api/auth/password` | `POST` | Authenticated password update | Remove (Google-only SDK auth) |
| `/api/auth/user` | `GET` | Verify bearer token via Supabase Auth | Remove / handled directly by Supabase SDK + `/api/me` |
| `/api/auth/google/start` | `GET` | Server-side OAuth redirect | Replaced by browser `supabase.auth.signInWithOAuth()` (PKCE) |
| `/api/auth/telegram/start` | `GET` | Deep-link to Telegram bot | Remove (Telegram decommissioned) |
| `/api/auth/telegram/callback` | `GET` | Verify Telegram token & mint session | Remove (Telegram decommissioned) |
| `/api/me` | `GET`, `PATCH` | Fetch/auto-create or update authenticated user profile | Port to Pages Function |
| `/api/bootstrap` | `GET` | Fetch profile + tasks + quick note + study history | Port to Pages Function |
| `/api/tasks` | `GET`, `POST` | List and create user tasks | Port to Pages Function |
| `/api/tasks/{task_id}` | `PATCH`, `DELETE` | Update and delete a user task | Port to Pages Function |
| `/api/study/sync` | `POST` | Validate & sync study subjects, active timer, daily/total seconds | Port to Pages Function |
| `/api/routines/analytics` | `GET` | Monthly habit completion rates, streaks, strongest/weakest | Port to Pages Function |
| `/api/leaderboard` | `GET` | Daily (`?date=YYYY-MM-DD`) and all-time (`?date=all`) standings | Port to Pages Function |
| `/api/rest/{table}` | `GET`, `POST`, `PATCH`, `DELETE` | Scoped PostgREST proxy (`users`, `tasks`, `quick_notes`, `study_history`, `leaderboard_view`, `routines`, `routine_logs`) | Port to Pages Function |

---

## 3. Frontend-to-Backend Dependency Map
- `frontend/src/lib/api.ts`: Reads `VITE_API_URL`, injects `Bearer` token from `localStorage['tb_api_session_v1']`, parses `{ detail }` errors into `ApiError`.
- `frontend/src/services/auth.service.ts`: Calls `/api/config`, `/api/auth/*` (password, recover, guest, Google/Telegram redirect).
- `frontend/src/services/profile.service.ts`: `GET /api/me`, `PATCH /api/me`, `GET /api/bootstrap`.
- `frontend/src/services/tasks.service.ts`: `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/:id`, `DELETE /api/rest/tasks`.
- `frontend/src/services/study.service.ts`: `POST /api/study/sync`, `GET/POST /api/rest/study_history`.
- `frontend/src/services/routines.service.ts`: `GET/POST/PATCH/DELETE /api/rest/routines`, `GET/POST /api/rest/routine_logs`, `GET /api/routines/analytics`.
- `frontend/src/services/notes.service.ts`: `GET/POST/PATCH /api/rest/quick_notes`.
- `frontend/src/services/leaderboard.service.ts`: `GET /api/leaderboard?date=...`.

---

## 4. Supabase Table & Relationship Inventory
- `public.users`: Primary profile (`id`, `auth_id` -> `auth.users.id`, `name`, `email`, `avatar_url`, `status_message`, `workspace_title`, `layout_sort`, `xp_total`, `current_level`, `total_study_seconds`, `today_study_seconds`, `study_date`, `study_subjects`, `study_timer`, legacy `telegram_username`, legacy `telegram_chat_id`, `created_at`).
- `public.tasks`: `user_id` -> `users.id` (`title`, `description`, `category`, `priority`, `date`, `time`, `subtasks`, `done`, `pinned`, `done_at`, `created_at`).
- `public.quick_notes`: `user_id` -> `users.id` (`content`, `updated_at`).
- `public.study_history`: `user_id` -> `users.id` (`date`, `subjects`, `total_secs`, `updated_at`).
- `public.routines`: `user_id` -> `users.id` (`name`, `icon`, `order`, `archived`).
- `public.routine_logs`: `user_id` -> `users.id`, `routine_id` -> `routines.id` (`date`, `done`).
- `public.leaderboard_view`: Read-only view exposing public study stats.
- `public.telegram_login_tokens`: Legacy service-role token table (no longer used by application code, preserved untouched in DB).

---

## 5. Authentication Flow (Pre-Migration)
- Google OAuth currently redirects through `/api/auth/google/start` to Supabase Auth and returns `#access_token=...` hash fragments captured manually into `localStorage['tb_api_session_v1']`.
- Email/password, signup, recovery, Telegram deep-link, and Guest Preview also live alongside Google OAuth.
- Backend validates bearer tokens by calling Supabase `GET /auth/v1/user` and resolves the `users` row via `auth_id = authUser.id` (auto-creating on first login).

---

## 6. Telegram Dependency Inventory
- `telegram_bot.py` (`python-telegram-bot` v22.7 commands `/start`, `/help`, `/link`, `/unlink`, `/stats`, `/task`, `/study`, `/timer`, `/whoami`, SQLite/Supabase token store).
- `app.py`: `telegram.ext` imports, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_ENABLE_POLLING`, `fetch_telegram_avatar_data_url`, `_acquire_polling_lock`, `startup_event` / `shutdown_event`, `/api/auth/telegram/start`, `/api/auth/telegram/callback`, `telegram_username`/`telegram_chat_id` references.
- `requirements.txt`: `python-telegram-bot==22.7`.
- `frontend/src/features/auth/AuthPage.tsx` (`Continue with Telegram`), `frontend/src/services/auth.service.ts` (`startTelegramOAuth`), `frontend/src/types/index.ts` (`telegram_username`, `telegram_chat_id`).
- `migrations/001_telegram_login_tokens.sql` & `data/taskboard_telegram_tokens.sqlite3`.

---

## 7. Environment Variable Inventory
- **Previous Railway/Python env vars**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_ENABLE_POLLING`, `WEBAPP_URL`, `APP_TIMEZONE`, `TELEGRAM_TOKEN_DB_PATH`, `GUEST_MODE_ENABLED`, `GUEST_SESSION_MINUTES`, `GUEST_SESSION_SECRET`, `VITE_API_URL`.
- **Target Cloudflare Pages env vars**:
  - Frontend build (`VITE_*`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
  - Pages Functions (`context.env`): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (encrypted secret), optional `APP_TIMEZONE` (`Asia/Kolkata` default).

---

## 8. Business Logic That Must Be Preserved
- **Study sync (`persist_validated_study`)**: Validate 0–10 unique subjects, `1..80` char names, `0..86400` secs, active timer `started_at` within `[-172800, +60]` seconds of now, compute `today_study_seconds`, sum historical `study_history` (excluding today) to compute `total_study_seconds`, and patch `users` server-side (`today` in `Asia/Kolkata`).
- **Routine analytics (`/api/routines/analytics`)**: Monthly streak calculation walking backward from `min(today, month_end)` down to day 1, `days_done`, `completion_pct`, `daily_series`, 7-day `week` window, `strongest`, and `weakest`.
- **Leaderboard (`/api/leaderboard`)**: `?date=all` queries `leaderboard_view` top 50 ordered by `total_study_seconds desc`; date queries pull top 50 from `study_history` for `target_date` and join `users` (`id, name, avatar_url`) excluding nameless rows.
- **REST proxy (`/api/rest/{table}`)**: Allowlist tables (`users`, `tasks`, `quick_notes`, `study_history`, `leaderboard_view`, `routines`, `routine_logs`), read-only `leaderboard_view`, allowed POST/PATCH field whitelists, `user_id = eq.{profile.id}` isolation, `x-upsert: true` support on `study_history` & `routine_logs`, duplicate query filter preservation (`date=gte...&date=lte...`).
- **First-login profile provisioning**: Create `users` row (`auth_id`, `name`, `email`, Google `avatar_url`/`picture`) cleanly if none exists, safe against concurrent login races.

---

## 9. Files That Can Safely Be Deleted (After Migration & Verification)
- `app.py`, `telegram_bot.py`, `guest_preview.py`, `requirements.txt`, `Procfile`, `runtime.txt`
- `index.html` (root Midnight Indigo legacy monolith; `frontend/index.html` is active)
- `tests/test_api.py`, `tests/test_guest_mode.py`, `data/taskboard_telegram_tokens.sqlite3`, `.locks/`, `__pycache__/`
- `migrations/001_telegram_login_tokens.sql` (or archive — check before removal; safe to remove from active deployment docs while leaving database intact)

---

## 10. Potential Breaking Changes
- **Auth UI**: Email/password, Signup, Forgot/Reset Password, Telegram Login, and Guest Preview removed in favor of Google OAuth only.
- **Supabase Auth Redirect URL**: Google OAuth PKCE callback redirects back to `https://<pages-domain>/auth` (or `/`), requiring Supabase Redirect URLs & Google OAuth settings to include `taskboard.pages.dev` and `http://localhost:8788`.
- **Client API auth header**: `apiRequest` switches from `localStorage['tb_api_session_v1']` to `supabase.auth.getSession()` asynchronously, automatically picking up refreshed tokens.

---

## 11. Existing Database & Account Migration Risks
- **Legacy Telegram-only accounts**: Previously created with synthetic `tg_<telegram_id>@telegram.local` email in `auth.users` and `auth_id` in `public.users`. Signing in with Google creates a separate `auth.users` UUID, so `users.auth_id` will NOT automatically match the legacy Telegram profile! Never merge by display name; requires explicit identity-linking / manual owner migration (documented in `SUPABASE_AUTH_MIGRATION.md`).
- **Legacy Email/Password accounts**: If a user signs in with Google using the **same verified email** in Supabase Auth, Supabase's automatic identity linking (when enabled) maps to the same `auth.users.id`, preserving their `public.users.auth_id` and all data automatically.

---

## 12. Proposed TypeScript Architecture (`frontend/`)
- `frontend/src/lib/supabase.ts`: Singleton browser Supabase client (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, PKCE OAuth flow).
- `frontend/functions/_lib/`:
  - `types.ts`: `Env`, `UserProfile`, `StudySubject`, `StudyTimer`, API error/response types.
  - `errors.ts`: `HttpError` & safe error mapping (never leaks secrets or raw stack traces).
  - `responses.ts`: Non-cacheable JSON response helpers.
  - `supabase.ts`: Lightweight typed `fetch`-based Supabase Auth verification (`auth.getUser`) & PostgREST service-role client using `context.env` (zero Node/process.env reliance, zero cold-start bloat).
  - `profiles.ts`: `getOrCreateProfile`, `updateProfile`, `syncStudySession`, `todayKey` (`Asia/Kolkata`).
  - `validation.ts`: REST proxy table/field allowlists, `restrictedParams`, task/study payload validators.
  - `routines.ts`: Monthly `computeRoutineAnalytics` parity port.
  - `leaderboard.ts`: Daily & all-time leaderboard queries.
- `frontend/functions/api/[[path]].ts`: Catch-all Cloudflare Pages Function (`onRequest`) dispatching `/api/*` cleanly across `GET`, `POST`, `PATCH`, `DELETE`.
- `frontend/public/_routes.json` & `frontend/wrangler.jsonc`: Pages configuration restricting Functions strictly to `/api/*`.
