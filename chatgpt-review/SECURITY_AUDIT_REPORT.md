# TASKBOARD — Comprehensive Production Security Audit Report

**Audit date:** 2026-12-19  
**Repository:** `https://github.com/shreyanshio/taskboard`  
**Production URL:** `https://taskboard-5w6.pages.dev/`  
**Target audited:** `origin/main` at `8c94f3d` (includes PR #14 `3ebba68` — *fix: use Supabase secret key through apikey header*)  
**Local working tree note:** Local `main` is at `01151fe` with uncommitted user edits in `README.md` and `assets/readme/taskboard-banner.svg`. To preserve those local edits and keep this audit strictly read-only, `origin/main` commits were inspected via `git show` / `git diff` without switching branches or modifying application code.  
**Audit mode:** Strictly read-only — no application source code, database schemas, RLS policies, OAuth settings, secrets, or deployment configurations were modified.

---

## Executive Summary & Verdict

### Production-Readiness Verdict: **CONDITIONALLY READY — Remediation Recommended Before Public Scale**

TASKBOARD's core authentication, session handling, cross-user tenant isolation (IDOR/BOLA), security headers, and build-time secret hygiene are **well-engineered** for a React + Cloudflare Pages Functions + Supabase architecture. Specifically, PR #14 (`3ebba68`) correctly adapts PostgREST requests to send newer Supabase secret API keys (`sb_secret_...`) solely via the `apikey` header rather than as a Bearer JWT.

However, **no Critical vulnerabilities** were confirmed in the audited code, while **3 High**, **4 Medium**, and **3 Low** findings (plus live-environment verification items that require authorized Supabase/Cloudflare dashboard access) should be addressed before opening the platform to broader public student traffic.

---

## Summary Dashboard

| Category | Count | Details |
|---|---:|---|
| **Critical** | **0** | None confirmed in repository source code |
| **High** | **3** | H-01 (Leaderboard / study-history manipulation), H-02 (`leaderboard_view` default `SECURITY DEFINER`), H-03 (Historical `.env` commits in Git history) |
| **Medium** | **4** | M-01 (PR #14 secret-key header format coupling & spread order), M-02 (Missing field-value validation on `/api/rest/:table` writes), M-03 (Unauthenticated DB probe on `/api/ready` & no edge rate limiting in repo), M-04 (`zod < 4.6.6` High advisory in `npm audit --omit=dev`) |
| **Low** | **3** | L-01 (`security_hardening.sql` references undefined `current_app_user_id()`), L-02 (`POST /api/rest/users` allowlist includes `email`/`auth_id`), L-03 (CSP permits `style-src 'unsafe-inline'` & broad `img-src https:`) |
| **Informational** | **2** | I-01 (Preview vs Production environment parity unverified), I-02 (Local `main` behind `origin/main` by 2 commits) |
| **Passed checks** | **10** | Auth verification, PKCE OAuth, `user_id` scoping, nested routine ownership check, mass-assignment key allowlists, leaderboard PII exclusion, security headers, zero source maps, clean `dist/` secret scan, safe URL sanitization |
| **Failed checks** | **4** | `npm audit --omit=dev` (1 High: `zod`), `/api/rest/study_history` value validation, Git history `.env` check, `leaderboard_view` explicit invoker/grant check |
| **Not tested (requires live access)** | **5** | Live Supabase key rotation/revocation status, live RLS policies & grants, Cloudflare Production vs Preview env vars, Cloudflare WAF rate-limiting rules, Google OAuth redirect allowlist |
| **Production blockers** | **1 (live check)** | Confirm any credentials ever present in historical `.env` commits (`57fcd28`, `18ccf1d`) and any previously shared Supabase secret key have been **revoked and rotated** |

---

## 1. Architecture & Security Boundaries

```text
Browser (React 19 + TypeScript + Vite SPA on Cloudflare Pages)
  ├── Static Assets: https://taskboard-5w6.pages.dev/* (protected by public/_headers)
  ├── Auth: Supabase Auth JS client (PKCE, Google OAuth, anon/publishable key only)
  └── API: Same-origin /api/* → Cloudflare Pages Functions (frontend/functions/api/[[path]].ts)
        ├── Verifies user JWT via Supabase Auth (GET /auth/v1/user — verifyAccessToken)
        ├── Maps auth.uid() → public.users.id (server-side only)
        └── Calls Supabase PostgREST using backend-only secret key (apikey header post-PR #14)
              └── Supabase PostgreSQL (RLS enabled on user-owned tables)
```

**Trust boundaries:**
1. **Browser → Pages Functions:** All input (URL params, query strings, JSON bodies, headers) is untrusted.
2. **Pages Functions → Supabase Auth:** Access tokens are verified remotely via `auth.getUser(token)`, never decoded blindly.
3. **Pages Functions → Supabase PostgREST:** Uses a privileged backend secret key (`SUPABASE_SERVICE_ROLE_KEY`). Every query must enforce `user_id=eq.${profile.id}` server-side because the secret key bypasses RLS.
4. **Browser → Supabase PostgREST (direct):** Should be minimized; any direct table/view grants must rely strictly on RLS.

---

## 2. API Endpoint Inventory

All API requests route through `frontend/functions/api/[[path]].ts` (same-origin `/api/*` configured via `frontend/public/_routes.json`):

| Method & Path | Auth Required | Purpose | Key Security Controls |
|---|---|---|---|
| `GET /api/health` | No | Liveness check | Static response |
| `GET /api/ready` | No | Readiness DB probe | Calls privileged `sbRequest('GET', 'users', { select: 'id', limit: 1 })` (see **M-03**) |
| `GET /api/me` | Yes | Current user profile | Derived from verified token |
| `PATCH /api/me` | Yes | Update own profile | Field allowlist + value validation |
| `GET /api/tasks` | Yes | List own tasks | Scoped to `profile.id` |
| `POST /api/tasks` | Yes | Create task | Field allowlist + value validation |
| `PATCH /api/tasks/:id` | Yes | Update own task | Scoped to `profile.id` + validation |
| `DELETE /api/tasks/:id` | Yes | Delete own task | Scoped to `profile.id` |
| `POST /api/study/sync` | Yes | Sync study time & update totals | Sums `study_history` + client `study_subjects[].secs` (see **H-01**) |
| `GET /api/leaderboard` | Yes / Public* | Global leaderboard | Excludes `email` and `auth_id` (*verify live RLS/access policy) |
| `GET/POST/PATCH/DELETE /api/rest/:table` | Yes | Allowlisted REST proxy | Table/column/operator/limit allowlists + `user_id=eq.${profile.id}` + `assertRoutineOwnership`; **missing value validation on several tables (M-02)** |

---

## 3. Authentication & Session Flow Audit

- **Frontend (`frontend/src/lib/supabase.ts`, `frontend/src/services/auth.service.ts`, `frontend/src/stores/auth.store.ts`):**
  - Uses Supabase Auth with **PKCE** (`flowType: 'pkce'`, `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: true`).
  - Google OAuth uses same-origin redirect: `${window.location.origin}/auth`.
  - User-facing fallback error in `auth.store.ts` does not expose internal configuration details.
- **Backend (`frontend/functions/_lib/auth.ts`, `frontend/functions/_lib/supabase.ts`):**
  - `verifyAccessToken()` calls Supabase Auth (`auth.getUser(token)`) — **PASS** (no unverified JWT payload decoding).
  - Never trusts client-supplied `user_id`, `auth_id`, or `email` as identity proof.

---

## 4. Independent Verification of PR #14 (`3ebba68`)

Diff verified via `git show 3ebba68 -- frontend/functions/_lib/supabase.ts`:

```diff
   const headers = new Headers({
     apikey: serviceKey,
-    authorization: `Bearer ${serviceKey}`,
     'content-type': 'application/json',
     ...options.headers,
   });
```

- **Assessment:** **Correct for new Supabase secret API keys (`sb_secret_...`).** Newer Supabase secret keys are opaque API keys, not JWTs; sending them in `Authorization: Bearer` triggers JWT parsing errors. Sending them only in the `apikey` header is the recommended approach for `sb_secret_...` keys.
- **Caveat (see M-01):**
  1. If any environment (e.g., Preview or an emergency rollback) still supplies a legacy JWT `service_role` key (`eyJ...`), omitting `Authorization: Bearer` causes PostgREST to treat the request as `anon` rather than `service_role`.
  2. `...options.headers` is spread **after** `apikey: serviceKey`. While no current caller passes an `apikey` override, spreading `...options.headers` *before* setting `apikey: serviceKey` provides stronger defense-in-depth.

---

## 5. User Identity & Ownership Mapping

- Authenticated Supabase user (`auth.uid()`) is resolved server-side to `public.users.id`.
- Every `/api/rest/:table` request passes through `restrictedParams` which appends `user_id=eq.${profile.id}` and enforces allowlisted columns, operators, and row limits.
- Nested resource ownership is explicitly checked (`assertRoutineOwnership` on `POST /api/rest/routine_logs`).

---

## 6. Supabase Access Model, RLS & Views

- `supabase/taskboard_full_schema.sql` uses `exists (select 1 from public.users u where u.id = user_id and u.auth_id = auth.uid())` for RLS policies.
- **Finding H-02:** `leaderboard_view` (`supabase/taskboard_full_schema.sql:118-130`) defaults to `SECURITY DEFINER` (`security_invoker = false`), bypassing RLS on `public.users`. It selects only non-sensitive leaderboard fields (`id, name, avatar_url, today_study_seconds, total_study_seconds, study_date, xp_total, current_level`) and excludes `email` and `auth_id`. Still, relying on implicit definer semantics widens the direct-DB attack surface.
- **Finding L-01:** `supabase/security_hardening.sql:28` references `current_app_user_id()`, which is **not defined** in `supabase/taskboard_full_schema.sql`. Running it verbatim would fail.
- **Not verified:** Live database RLS enforcement, actual `GRANT`/`REVOKE` permissions, and triggers require direct Supabase SQL editor / Dashboard inspection.

---

## 7. SQL Injection Audit

- **Result: PASS.**
- All database access uses Supabase PostgREST parameterized query syntax and `supabase-js`. No raw dynamic SQL string concatenation or user-controlled SQL table/column injection was found in application code.
- `/api/rest/:table` restricts table names, columns, filter operators, and query limits via strict allowlists.

---

## 8. IDOR / BOLA Audit

- **Result: PASS (with integrity note H-01).**
- Queries on user-owned tables enforce `user_id=eq.${profile.id}` server-side.
- `POST /api/rest/routine_logs` verifies the referenced `routine_id` belongs to `profile.id` via `assertRoutineOwnership`.
- Leaderboard responses exclude `email` and `auth_id`.
- `POST /api/rest/users` does not write to the DB (returns `[profile]`), though returning `405 Method Not Allowed` is cleaner (**L-02**).

---

## 9. XSS, URL Injection & CSRF Audit

- **XSS / URL Injection — PASS:**
  - Frontend `sanitizeImageUrl()` (`frontend/src/lib/url.ts`) and backend `sanitizeSafeUrl()` block `javascript:` and `data:` schemes for image/avatar URLs.
  - React auto-escaping is used throughout.
- **CSRF — PASS:**
  - API authentication relies on `Authorization: Bearer <token>` headers rather than ambient cookies, neutralizing classic cross-site cookie CSRF attacks.
  - Same-origin routing is enforced via Cloudflare Pages Functions.

---

## 10. Secrets, Build Artifacts & Git History Audit

| Check | Result | Evidence |
|---|---|---|
| Currently tracked `.env` files | **PASS** | `git ls-files` shows zero tracked `.env` files |
| `frontend/dist/` source maps | **PASS** | `source_maps=0` |
| `frontend/dist/` secret scan | **PASS** | 1 keyword match (`sb_secret_`) in `assets/supabase-CL0G-a3I.js` verified as a benign `@supabase/supabase-js` prefix-guard (`isActualKey=False`, `isPrefixCheck=True`) |
| `git log -S sb_secret_` | **PASS** | Zero matches in commit history |
| Historical `.env` commits in Git | **FAIL (H-03)** | Commits `57fcd28` and `18ccf1d` touched `.env` in Git history. No values printed or copied. |
| Previously shared Supabase secret key | **NOT TESTED** | Must confirm revocation/rotation in Supabase Dashboard → Settings → API Keys |
| Cloudflare Production vs Preview env vars | **NOT TESTED** | Must confirm in Cloudflare Pages → Settings → Environment variables that Preview does not unintentionally expose Production secrets |

---

## 11. Rate Limiting & Abuse Protection

- **Finding M-03:**
  - Public `GET /api/ready` hits the privileged `sbRequest('GET', 'users', { select: 'id', limit: 1 })` endpoint on every request with no caching or rate limiting, allowing unauthenticated DB query amplification.
  - No Cloudflare WAF Rate Limiting rules are defined or documented as active in the repository for `/api/ready`, `/api/leaderboard`, `/api/study/sync`, or `/api/rest/*`.

---

## 12. Security Headers & CSP Audit

Verified in `frontend/public/_headers` and `frontend/functions/_lib/responses.ts`:

- `X-Content-Type-Options: nosniff` — **PASS**
- `X-Frame-Options: DENY` — **PASS**
- `Referrer-Policy` — **PASS**
- `Permissions-Policy` — **PASS**
- `Strict-Transport-Security` (HSTS) — **PASS**
- `Cache-Control: no-store` (API responses) — **PASS**
- `Content-Security-Policy` — **PASS with note (L-03):** Allows `style-src 'unsafe-inline'` (needed for React/Motion inline styles) and broad `img-src https:` (needed for Google/external avatars).

---

## 13. Dependency & Supply-Chain Audit

Executed `npm.cmd audit --omit=dev` inside `frontend/`:

- **Finding M-04 (FAIL):** 1 High advisory — **`zod < 4.6.6`** (`GHSA-mrhx-c7xc-m3w5`: memory exhaustion when validating oversized constrained collections).
  - **Partial mitigation:** API enforces a 64 KB JSON request size cap.
  - **Remediation:** Upgrade to `zod@4.6.7` (major version bump; test form/schema validation thoroughly).
- No GitHub Actions CI workflows exist (`.github/` directory absent) to run automated dependency/security checks on PRs.

---

## 14. Detailed Findings Register

### High Severity

- **H-01 — Leaderboard Score & Study-History Manipulation**
  - **Files:** `frontend/functions/_lib/profiles.ts:135-143`, `222-231`; `frontend/functions/api/[[path]].ts:242-259`
  - **Risk:** `POST /api/rest/study_history` accepts client-supplied `total_secs`, `date`, and `subjects` without server-side range/type validation (allowing arbitrary, negative, or inflated durations and arbitrary dates). `POST /api/study/sync` sums `study_history` + client-supplied `study_subjects[].secs` (each up to 86,400s × 10 subjects = up to 240h/day) and writes `total_study_seconds` directly onto `public.users`, corrupting the global `leaderboard_view`.
  - **Remediation:** Enforce strict server-side bounds (e.g., `0 <= total_secs <= 86400`, valid YYYY-MM-DD date within allowed window, server-derived totals/deltas, or server-tracked timer sessions).

- **H-02 — `leaderboard_view` Defaults to `SECURITY DEFINER` Semantics**
  - **File:** `supabase/taskboard_full_schema.sql:118-130`
  - **Risk:** `security_invoker` defaults to `false`, so direct queries by `authenticated` bypass RLS on `public.users`. Current projection excludes `email` and `auth_id`, limiting immediate PII exposure, but violates least-privilege best practice.
  - **Remediation:** Revoke direct `SELECT` on `leaderboard_view` from `anon`/`authenticated` and serve leaderboard data exclusively through Pages Functions, or explicitly set `security_invoker = true` if direct access is truly needed with scoped column grants.

- **H-03 — Historical `.env` Commits in Git History**
  - **Evidence:** Commits `57fcd28` and `18ccf1d` modified `.env` (no longer tracked at `HEAD`).
  - **Risk:** Any secret ever committed to Git history must be assumed permanently compromised, even after deletion.
  - **Remediation:** Confirm **every** credential ever stored in those historical `.env` files (and any previously shared Supabase secret key) has been revoked and rotated. Consider rewriting history with `git filter-repo` if the repository is public and coordination allows.

### Medium Severity

- **M-01 — PR #14 Secret-Key Header Format Coupling & Header Spread Order**
  - **File:** `frontend/functions/_lib/supabase.ts:74-78`
  - **Risk:** Correct for `sb_secret_...` keys. However, if any environment (Preview/rollback) still uses a legacy JWT `service_role` key (`eyJ...`), omitting `Authorization: Bearer` downgrades PostgREST calls to `anon`. Also `...options.headers` spreads after `apikey: serviceKey`.
  - **Remediation:** Move `...options.headers` *before* `apikey: serviceKey` (and optionally detect legacy JWT `eyJ` vs `sb_secret_` if mixed-key environments remain possible).

- **M-02 — Missing Field-Value Validation on `/api/rest/:table` Writes**
  - **File:** `frontend/functions/api/[[path]].ts:220-276`
  - **Risk:** `validatePayloadFields()` blocks unknown keys (preventing mass assignment), but `POST`/`PATCH` on `tasks`, `quick_notes`, `study_history`, `routines`, and `routine_logs` do not validate value types, numeric ranges, string lengths, hex color formats, or subtask array bounds.
  - **Remediation:** Add Zod schemas per table/method enforcing strict types, max lengths, allowed enums, and numeric ranges.

- **M-03 — Unauthenticated DB Probe (`/api/ready`) & Missing Edge Rate Limiting**
  - **File:** `frontend/functions/_lib/supabase.ts:109-122`
  - **Risk:** `GET /api/ready` runs a privileged DB query on every unauthenticated hit with no caching or rate limiting. No Cloudflare WAF rate-limiting rules are configured in repo.
  - **Remediation:** Cache `/api/ready` responses briefly (e.g., 15–30s) or restrict deep DB checks; configure Cloudflare WAF Rate Limiting rules for `/api/ready`, `/api/leaderboard`, `/api/study/sync`, and `/api/rest/*`.

- **M-04 — Production Dependency Advisory (`zod < 4.6.6`, High)**
  - **Advisory:** `GHSA-mrhx-c7xc-m3w5` (memory exhaustion on oversized constrained collections).
  - **Mitigation:** 64 KB JSON request size limit partially limits exposure.
  - **Remediation:** Upgrade to `zod@4.6.7` in a dedicated PR and verify all schemas/forms.

### Low Severity

- **L-01 — Schema Script Drift (`current_app_user_id()`)**
  - **File:** `supabase/security_hardening.sql:28`
  - **Risk:** References `current_app_user_id()`, which is missing from `supabase/taskboard_full_schema.sql`. Running it verbatim fails.
  - **Remediation:** Align `security_hardening.sql` with the actual `exists (select 1 from public.users ...)` helper or define `current_app_user_id()` explicitly.

- **L-02 — `POST /api/rest/users` Field Allowlist**
  - **File:** `frontend/functions/api/[[path]].ts:222-229`
  - **Risk:** No write occurs (returns `[profile]`), but allowlisting `email`/`auth_id` is unnecessary.
  - **Remediation:** Explicitly reject `POST /api/rest/users` with `405 Method Not Allowed`.

- **L-03 — Permissive CSP Directives**
  - **File:** `frontend/public/_headers:7`
  - **Risk:** `style-src 'unsafe-inline'` and broad `img-src https:` weaken CSP defense-in-depth (currently needed for React/Motion inline styles and Google/external avatar images).
  - **Remediation:** Narrow `img-src` to known avatar origins (e.g., `lh3.googleusercontent.com`) when feasible.

### Informational

- **I-01 — Preview vs Production Environment Parity:** Verify in Cloudflare Pages dashboard that Preview uses non-production or minimal-privilege credentials and does not leak Production secrets.
- **I-02 — Local Branch Sync:** Local `main` (`01151fe`) is behind `origin/main` (`8c94f3d`) by 2 commits (`3ebba68` PR #14 and `8c94f3d`). Sync safely after preserving local `README.md` / banner edits.

---

## 15–17. Top 5 Most Important Risks

1. **Historical `.env` commits (`57fcd28`, `18ccf1d`) & previously shared key rotation (H-03)** — Any credential ever committed or shared must be revoked and rotated immediately.
2. **Leaderboard & study-history integrity manipulation (H-01)** — Allows any authenticated user to fabricate study hours and dominate the global leaderboard.
3. **`leaderboard_view` default `SECURITY DEFINER` behavior (H-02)** — Should revoke direct client `SELECT` and route strictly through Pages Functions.
4. **Missing field-value validation on `/api/rest/:table` writes (M-02)** — Enables malformed/oversized data storage across user tables.
5. **Unauthenticated `/api/ready` DB probing & missing Cloudflare rate limits (M-03)** — Exposes free-tier Supabase/Pages quotas to abusive traffic.

---

## 18. Recommended Remediation Order

1. **Immediate (Live Dashboard — no code deploy needed):**
   - Revoke & rotate any keys ever stored in historical `.env` commits (`57fcd28`, `18ccf1d`) or previously shared.
   - Verify Cloudflare Pages Production vs Preview env vars (`SUPABASE_SERVICE_ROLE_KEY` exclusively server-side; `VITE_SUPABASE_ANON_KEY` publishable/anon only).
   - Enable Cloudflare WAF Rate Limiting on `/api/ready`, `/api/study/sync`, `/api/leaderboard`, and `/api/rest/*`.
   - Verify live Google OAuth redirect URLs in Supabase Auth match `https://taskboard-5w6.pages.dev/auth`.
2. **Short-term (Security PR):**
   - Fix **H-01**: Add strict server-side bounds/validation on `study_history` and `study/sync`.
   - Fix **M-02**: Add Zod value validation schemas for all `/api/rest/:table` write routes.
   - Fix **M-01**: Move `...options.headers` before `apikey: serviceKey` in `frontend/functions/_lib/supabase.ts`.
   - Fix **M-03** & **L-02**: Cache `/api/ready` DB probe; return `405` on `POST /api/rest/users`.
3. **Database & Dependency Hardening:**
   - Fix **H-02** & **L-01**: Revoke direct `authenticated`/`anon` `SELECT` on `leaderboard_view` (or explicitly manage `security_invoker`) and align `supabase/security_hardening.sql`.
   - Fix **M-04**: Upgrade `zod` to `4.6.7` and verify all validations pass.
4. **Optional Defense-in-Depth:**
   - Narrow CSP `img-src` (**L-03**).
   - Add a lightweight GitHub Actions CI check for `typecheck`, `build`, and `npm audit --omit=dev`.

---

## 19. Checks Requiring Live Dashboard Access (Not Tested)

- Live Supabase API key rotation/revocation status.
- Live PostgreSQL RLS policies, `GRANT`/`REVOKE` permissions, and triggers in Supabase.
- Cloudflare Pages Production vs Preview environment variable configuration.
- Cloudflare WAF / Rate Limiting rules.
- Google OAuth allowed redirect URLs and provider configuration in Supabase Auth.

---

## 20. Read-Only Audit Verification

- Application code modified: **None**
- Database schemas/data modified: **None**
- Commits/pushes to `main`: **None**
- Secrets/tokens printed or copied: **None**
- Uncommitted user files (`README.md`, `assets/readme/taskboard-banner.svg`): **Preserved untouched**
