# TASKBOARD — Security Test Report

**Date:** 2026-12-17  
**Runner:** Vitest (`v3.2.7`), TypeScript (`tsc`), Vite (`v7.3.8`)

---

## 1. Automated Verification Commands & Results

| Check | Command | Result | Scope |
|---|---|---|---|
| **TypeScript Check** | `npm.cmd run typecheck` | **Passed (exit 0)** | Frontend (`tsconfig.json`) + Pages Functions (`tsconfig.functions.json`) |
| **Test Suite** | `npm.cmd run test` | **Passed (5 files, 21 tests)** | Pages Functions API tests, Two-User IDOR & Security tests, AuthPage, Calculations, Page Smoke tests |
| **Production Build** | `npm.cmd run build` | **Passed (exit 0)** | Full `tsc -b && vite build`, including `dist/_headers` output |

---

## 2. Security Test Cases Verified (`frontend/functions/__tests__/security.test.ts`)

1. **Two-User IDOR / BOLA (`User A` vs `User B`)**
   - `GET /api/rest/tasks?user_id=eq.1&id=eq.101` as User B -> server overrides `user_id` to `eq.2`, returns `[]`.
   - `PATCH /api/tasks/101` as User B -> scoped to `user_id=eq.2`, returns `404`.
   - `DELETE /api/tasks/101` as User B -> verified PostgREST request includes `user_id=eq.2`.
2. **Nested-Resource IDOR (`routine_logs -> routines`)**
   - `POST /api/rest/routine_logs` by User B with User A's `routine_id: 500` -> rejected with `403`.
   - `POST /api/rest/routine_logs` by User A with User A's `routine_id: 500` -> succeeds with `200`.
3. **PostgREST Query Parameter & Filter Injection**
   - `?or=(user_id.eq.1,id.eq.101)` -> rejected (`400`).
   - `?select=id,telegram_chat_id` on `/api/rest/users` -> rejected (`400`).
   - `?limit=999999` -> rejected (`400`).
   - `/api/tasks/101,or(id.eq.1)` -> rejected (`400`).
   - `/api/leaderboard?date=2026-01-01;DROP` -> rejected (`422`).
4. **Mass Assignment Prevention**
   - `PATCH /api/me` with `xp_total`, `current_level` -> rejected (`422`).
   - `PATCH /api/rest/users` with `xp_total` -> rejected (`422`).
   - `POST /api/rest/tasks` with spoofed `user_id: 1` as User B -> overwritten to `user_id: 2`.
5. **XSS / Unsafe URL Scheme Rejection**
   - `javascript:alert(1)`, `data:text/html,...`, `vbscript:msgbox(1)` rejected (`422`) on `PATCH /api/me`, and `sanitizeImageUrl()` returns `null`.
6. **Security Headers & Payload Size**
   - Verified `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy`, `permissions-policy`, `content-security-policy`, and `cache-control: no-store` on `/api/health`.
   - Verified `> 64 KB` JSON payload rejected with `413`.
