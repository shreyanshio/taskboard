# Supabase Google-Only Authentication & Legacy Account Migration (`SUPABASE_AUTH_MIGRATION.md`)

## 1. Google OAuth Configuration
- TASKBOARD now uses Google-only authentication via `@supabase/supabase-js` (`flowType: 'pkce'`).
- Configure **Google** under **Supabase Dashboard** → **Authentication** → **Providers** → **Google** with your Google Cloud OAuth Client ID and Client Secret.
- Configure Redirect URLs (`https://taskboard.pages.dev/auth`, `https://*.taskboard.pages.dev/auth`, `http://localhost:8788/auth`).

---

## 2. Existing Google Accounts
- Existing Google users preserve the exact same `auth.users.id` UUID.
- `public.users` continues resolving their profile via `auth_id = authUser.id`, so all existing tasks, notes, study history, routines, and leaderboard totals remain attached to the exact same `users.id`.

---

## 3. Existing Email/Password Accounts
- If a user previously registered with an email/password account and now clicks **Continue with Google** using that **same verified Google email address**, Supabase Auth automatically links the Google identity to the existing `auth.users` account (when automatic linking is enabled in Supabase).
- Their `auth_id` and all `public.users` data remain preserved automatically.

---

## 4. Legacy Telegram-Only Accounts (Critical Production Consideration)
- Legacy Telegram login created Supabase Auth accounts with synthetic addresses (`tg_<telegram_id>@telegram.local`) and stored `telegram_username` / `telegram_chat_id` on `public.users`.
- When a Telegram-only user signs in with Google, Google returns a real Gmail/Workspace address that does **not** match `tg_<telegram_id>@telegram.local`, creating a new `auth.users.id`.
- **Safety Guarantees**:
  - The backend does **not** auto-merge profiles by display name.
  - Existing Telegram profiles, tasks, study history, routines, and `public.telegram_login_tokens` rows were **not** deleted.
- **Recommended Manual One-Time Migration Strategy** (when an owner verifies legacy account ownership):
  1. Have the user sign in once with Google (or look up their new `auth.users.id`).
  2. Manually verify ownership (e.g., matching their recorded Telegram ID / username offline).
  3. In Supabase SQL Editor, update `public.users.auth_id` on their **original** `public.users` row to point to their verified Google `auth.users.id` (deleting only the newly created empty `public.users` shell row, if created).

---

## 5. Optional Database Cleanup (Not Executed Automatically)
Once all legacy Telegram users have migrated and you no longer need Telegram metadata in PostgreSQL, you may optionally review and drop `public.telegram_login_tokens` or `telegram_username` / `telegram_chat_id` manually via SQL. **Do not drop them until legacy account migration is complete.**
