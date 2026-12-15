# TaskBoard — Daily Productivity & Study Workspace

TaskBoard is a full-stack daily productivity, task management, habit tracking, and study-time platform built with **Vanilla HTML5/CSS3/JS**, **Python FastAPI**, **Supabase (Auth + PostgreSQL)**, and the **Telegram Bot API**.

Live deployment: https://taskboard7.up.railway.app/

---

## Architecture

| Layer | Technology | File(s) |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS + Motion + Recharts + TanStack Query + Zustand | `frontend/` (built to `frontend/dist/`) |
| Legacy Fallback | Original single-file HTML/CSS/JS preserved for safe rollback | `index.html` |
| Backend API | FastAPI + Uvicorn + HTTPX (serves `frontend/dist/` and `/api/*`) | `app.py` |
| Telegram Bot | `python-telegram-bot` v22.7 (embedded polling with single-worker lock) | `telegram_bot.py` |
| Database & Auth | Supabase PostgreSQL + Supabase Auth (Email, Google OAuth, Telegram deep-link, Password Reset) | `migrations/` |
| Deployment | Railway (`Procfile`, `runtime.txt`) | `Procfile`, `runtime.txt` |

---

## Features

- **Task Board**: Create, edit, complete, pin, filter, search, and delete tasks with priorities, categories, due dates/times, and subtasks.
- **Calendar**: Monthly calendar with task & completion indicators and a selected-day task panel.
- **Study Timer**: Subject-level timer with live elapsed tracking, cross-device sync (`/api/study/sync`), and midnight rollover.
- **Pomodoro Focus**: Timed focus sessions (`25m`, `45m`, `90m`, `3h`) with session counts and progress bar.
- **Routines & Habits**: Monthly habit grid, streaks, composition donut chart, weekly summary, and daily completion trend (`/api/routines/analytics`).
- **Graphs & Analytics**: Daily completions, completion rate trend, rings, added vs. done, category breakdown, 4-week trend, and 30-day activity heatmap.
- **Smart Insights**: Measured study metrics and calculated activity observations derived from real `study_history` and `tasks` records.
- **Global Leaderboard**: Daily, yesterday, custom-date, and all-time study rankings (`/api/leaderboard`).
- **Profile & Achievements**: Avatar customization, display name & status, XP/levels, real milestone achievements, and secure password updates (`/api/auth/password`).
- **Quick Notes**: Cloud-synced scratchpad (`quick_notes`).

---

## Database Setup & Migrations

Run additive SQL migrations in the **Supabase SQL Editor** against your existing project (never drop or reset existing tables):

1. `migrations/001_telegram_login_tokens.sql` — creates `public.telegram_login_tokens` with RLS enabled so single-use Telegram login tokens persist across container restarts/redeploys.

Existing tables expected by the backend:
- `users` (`id`, `auth_id`, `name`, `email`, `avatar_url`, `status_message`, `study_subjects`, `study_timer`, `study_date`, `today_study_seconds`, `total_study_seconds`, `telegram_chat_id`, `telegram_username`, `xp_total`, `current_level`, `created_at`)
- `tasks` (`id`, `user_id`, `title`, `description`, `category`, `priority`, `date`, `time`, `subtasks`, `done`, `pinned`, `done_at`, `created_at`)
- `quick_notes` (`id`, `user_id`, `content`, `updated_at`)
- `study_history` (`user_id`, `date`, `subjects`, `total_secs`, `updated_at`)
- `routines` (`id`, `user_id`, `name`, `icon`, `order`, `archived`)
- `routine_logs` (`user_id`, `routine_id`, `date`, `done`)
- `leaderboard_view`

---

## Environment Variables

Copy `.env.example` and configure these variables in Railway (or locally):

- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_ANON_KEY` — Supabase anon/public key (backend-side auth requests only)
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (kept strictly on the backend)
- `ALLOWED_ORIGINS` — Comma-separated allowed CORS origins (e.g. `https://taskboard7.up.railway.app`)
- `TELEGRAM_BOT_TOKEN` — Telegram Bot token from `@BotFather`
- `TELEGRAM_BOT_USERNAME` — Bot username without `@` (default `taskboard7_bot`)
- `TELEGRAM_ENABLE_POLLING` — `true` on the single polling worker, `false` on extra web replicas
- `WEBAPP_URL` — Public HTTPS URL of the app
- `APP_TIMEZONE` — Timezone for daily rollovers & analytics (default `Asia/Kolkata`)

---

## Running Locally & Testing

### Backend (FastAPI)

```bash
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```

### Frontend (React + TypeScript + Vite)

```bash
cd frontend
npm install
npm run dev      # Local dev server on :5173 proxying /api -> :8000
npm run build    # Typecheck + production build into frontend/dist
npm test         # Vitest unit & component tests
```

Run the backend unit tests (uses mocked Supabase responses; safe against production data):

```bash
python -m unittest discover -s tests -v
```

Health & readiness endpoints:
- `GET /api/health` — Liveness check (`200 {"ok": true, "status": "alive"}`)
- `GET /api/ready` — Database readiness check (`200` when Supabase REST is reachable, `503` otherwise)

---

## Deployment & Rollback (Railway)

1. Apply `migrations/001_telegram_login_tokens.sql` in Supabase SQL Editor.
2. Verify all environment variables above are set in Railway Variables (especially `ALLOWED_ORIGINS` and `TELEGRAM_ENABLE_POLLING=true` on a single instance).
3. Deploy from your branch; Railway builds with `runtime.txt` (`python-3.12.10`) and starts `web: uvicorn app:app --host 0.0.0.0 --port $PORT`.
4. Verify `/api/health` and `/api/ready` return HTTP `200`.
5. **Rollback**: Use Railway's **Deployments → Redeploy** on the previous healthy deployment if any regression is observed; no destructive database changes are made.
