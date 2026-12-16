# TASKBOARD — Daily Productivity & Study Workspace

TASKBOARD is a full-stack TypeScript productivity, study tracking, habit management, and analytics platform built with **React 19**, **Vite**, **Tailwind CSS**, **Cloudflare Pages Functions**, and **Supabase (Google OAuth + PostgreSQL)**.

---

## Architecture

| Layer | Technology | Location |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Motion, Recharts, TanStack Query, Zustand | `frontend/src/` |
| Backend API | Cloudflare Pages Functions (TypeScript `onRequest` API under `/api/*`) | `frontend/functions/` |
| Routing & Config | Cloudflare Pages `_routes.json` + `wrangler.jsonc` | `frontend/public/_routes.json`, `frontend/wrangler.jsonc` |
| Database & Auth | Supabase PostgreSQL + Supabase Auth (Google OAuth PKCE) | `supabase/` |

---

## Features

- **Task Board**: Create, edit, complete, pin, filter, search, undo deletion, and organize subtasks with priorities, categories, and due dates/times.
- **Calendar**: Monthly calendar with completion indicators, directional month transitions, and selected-day task management.
- **Study Studio & Pomodoro**: Subject-level study timer with cross-device sync (`/api/study/sync`), midnight rollover (`Asia/Kolkata`), and wall-clock accurate Pomodoro Focus/Break intervals.
- **Habits & Routines**: Monthly habit completion matrix, streaks, consistency summary, and daily trend chart (`/api/routines/analytics`).
- **Analytics & Insights**: Real-data completion trends, study duration area charts, category breakdowns, 30-day activity heatmap, and measured study observations.
- **Community Leaderboard**: Daily and all-time study standings (`/api/leaderboard`).
- **Profile & Cloud Notes**: Display customization, milestone badges, theme selection (`Light` / `Dark` / `System`), and cloud-synced Quick Notes.

---

## Local Development

### 1. Configure Environment Variables

Inside `frontend/`:

```bash
cp .env.example .env
cp .dev.vars.example .dev.vars
```

- `frontend/.env`: set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `frontend/.dev.vars`: set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Install & Run

```bash
cd frontend
npm ci
npm run build
npm run dev:pages
```

Open `http://localhost:8788` to run the built React app alongside live Cloudflare Pages Functions (`/api/*`).

### 3. Typecheck & Tests

```bash
cd frontend
npm run typecheck
npm run test
```

---

## Deployment

See [CLOUDFLARE_DEPLOYMENT.md](./CLOUDFLARE_DEPLOYMENT.md) for Cloudflare Pages setup, environment bindings, and Google OAuth callback configuration, and [SUPABASE_AUTH_MIGRATION.md](./SUPABASE_AUTH_MIGRATION.md) for legacy account notes.
