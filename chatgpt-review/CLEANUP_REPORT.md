# Cleanup & Decommissioning Report (`CLEANUP_REPORT.md`)

## 1. Files Removed
| Path | Reason |
|---|---|
| `app.py` | Replaced by modular TypeScript Cloudflare Pages Functions under `frontend/functions/` |
| `telegram_bot.py` | Telegram bot integration decommissioned |
| `guest_preview.py` | Temporary Python guest preview module removed (Google-only production auth) |
| `requirements.txt` | Python dependencies no longer needed |
| `Procfile` | Railway Uvicorn startup config no longer needed |
| `runtime.txt` | Python runtime pin no longer needed |
| `index.html` (root) | Obsolete legacy Midnight Indigo single-file HTML monolith superseded by `frontend/index.html` |
| `frontend/src/features/auth/ResetPasswordPage.tsx` | Email/password recovery removed in favor of Google-only OAuth |
| `tests/test_api.py` & `tests/test_guest_mode.py` | Python FastAPI unit tests replaced by TypeScript Vitest backend & frontend tests |
| `data/taskboard_telegram_tokens.sqlite3` | Local SQLite Telegram token cache no longer used |
| `__pycache__/` | Python bytecode cache removed |

---

## 2. Files Retained (Database Compatibility & Docs)
- `supabase/taskboard_full_schema.sql`, `supabase/taskboard_analytics.sql`, `supabase/ANALYTICS_SCHEMA_REPORT.md`, `supabase/ANALYTICS_VALIDATION.sql`: SQL schema and analytics artifacts.
- `migrations/001_telegram_login_tokens.sql`: Retained as historical migration record; live DB table `public.telegram_login_tokens` and `users.telegram_*` columns were untouched.

---

## 3. Dependencies Removed & Added
- **Removed (Python)**: `fastapi`, `uvicorn`, `httpx`, `python-telegram-bot`.
- **Added (npm in `frontend/package.json`)**: `@supabase/supabase-js` (dependency), `wrangler` & `@cloudflare/workers-types` (devDependencies).

---

## 4. Configuration & Code References Eliminated
- Removed all `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_ENABLE_POLLING`, `WEBAPP_URL`, and Telegram OAuth UI/routes.
- Removed `VITE_API_URL`, `127.0.0.1:8000` Vite proxy, and manual `tb_api_session_v1` token handling in favor of relative `/api/*` requests and `@supabase/supabase-js` PKCE sessions.
- Removed Railway deployment URLs and instructions from `README.md` and `.env.example`.
