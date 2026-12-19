# TASKBOARD — Security Implementation Report

**Date:** 2026-12-17  
**Scope:** Hardening of Cloudflare Pages Functions (`/api/*`), static Pages headers (`_headers`), frontend URL sanitization, and Supabase PostgreSQL RLS & grants.

---

## 1. Implemented Hardening Changes

| Area | File(s) Modified / Created | Security Improvement |
|---|---|---|
| **Nested-Resource IDOR (`routine_logs`)** | `frontend/functions/api/[[path]].ts` | Added `assertRoutineOwnership()` on `POST /api/rest/routine_logs`. Every `routine_id` in single or batch payloads is validated and verified against `public.routines` where `user_id = profile.id`. Unauthorized `routine_id`s return `403`. |
| **PostgREST Query Allowlisting** | `frontend/functions/_lib/validation.ts` | Rewrote `restrictedParams()` to strictly allowlist query parameter keys (`select`, `order`, `limit`, `offset`, and per-table filter columns), per-table selectable columns (expanding `*` only to safe columns), valid PostgREST operators (`eq.`, `neq.`, `gt.`, `gte.`, `lt.`, `lte.`), calendar date syntax (`YYYY-MM-DD`), and `limit` bounds (`1..200`). Blocks `or=(...)`, arbitrary columns, and unapproved `select` fields (e.g., `telegram_chat_id`). |
| **Profile Field & URL Validation** | `frontend/functions/_lib/validation.ts`, `frontend/functions/_lib/profiles.ts`, `frontend/functions/api/[[path]].ts` | Added `sanitizeSafeUrl()` (allows `https://` and `http://` only; rejects `javascript:`, `data:`, `vbscript:`). Routed `PATCH /api/rest/users` through `validateProfilePatch()`. Replaced `select=*` in `getOrCreateProfile()` with explicit `USER_PROFILE_COLUMNS` and switched `sanitizeProfileResponse()` from a blocklist to an allowlist. |
| **Resource ID & Date Validation** | `frontend/functions/_lib/validation.ts`, `frontend/functions/_lib/leaderboard.ts`, `frontend/functions/api/[[path]].ts` | Added `validateResourceId()` (`^[a-zA-Z0-9_-]{1,64}$`) on `/api/tasks/:taskId` and `routine_id`s, and `validateIsoDate()` (`YYYY-MM-DD`) on task dates and `/api/leaderboard?date=...`. |
| **Request Payload Size Limit** | `frontend/functions/api/[[path]].ts` | Enforced a `64 KB` (`MAX_JSON_BODY_BYTES`) limit in `parseJsonBody()` before JSON parsing, returning `413` for oversized payloads. |
| **API Security Headers** | `frontend/functions/_lib/responses.ts` | Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'`, `Strict-Transport-Security`, and `Cache-Control: no-store` on `jsonResponse` and `noContentResponse`. |
| **Static Asset Security Headers & CSP** | `frontend/public/_headers` | Added Cloudflare Pages `_headers` rules applying `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and a strict SPA `Content-Security-Policy` allowing `'self'`, `https://*.supabase.co`, and `wss://*.supabase.co`. Verified copied to `frontend/dist/_headers`. |
| **Frontend Image URL Sanitization** | `frontend/src/lib/url.ts`, `frontend/src/components/layout/AppShell.tsx`, `frontend/src/features/profile/ProfilePage.tsx`, `frontend/src/features/leaderboard/LeaderboardPage.tsx` | Added `sanitizeImageUrl()` so `<img src=...>` only renders `https://` or `http://` URLs, and validated avatar URLs on submit in `ProfilePage`. |
| **Supabase Audit & RLS Hardening SQL** | `supabase/security_audit.sql`, `supabase/security_hardening.sql` | Added non-destructive audit queries and hardening SQL revoking `anon` grants, enforcing `routine_logs -> routines` parent ownership in RLS, hardening `current_app_user_id()` `search_path`, and locking down `telegram_login_tokens`. |
