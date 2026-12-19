-- ============================================================================
-- TASKBOARD — Security Hardening & Server-Authoritative Study Integrity
-- Migration: supabase/migrations/20261220000100_security_hardening_study_integrity.sql
--
-- PURPOSE:
--   1. Dynamically inspects public.users.id column type (no hardcoded UUID/bigint guess).
--   2. Locks down public.leaderboard_view so anon/authenticated cannot query a
--      privileged SECURITY DEFINER view directly (served exclusively by backend
--      Pages Functions via service_role).
--   3. Adds non-destructive provenance column `source` on public.study_history
--      marking pre-existing records as 'legacy_unverified' without altering or
--      deleting any user data.
--   4. Hardens public.study_sessions for server-verified timer accounting with
--      one-active-session-per-user uniqueness and strict RLS (read-only own rows).
--   5. Revokes client write privileges on study_history and study_sessions so
--      clients cannot forge study durations, XP, or leaderboard rankings.
--   6. Creates atomic, locked PostgreSQL RPC functions (SECURITY DEFINER with
--      locked search_path = public, pg_temp; executable by service_role ONLY)
--      that derive elapsed time exclusively from server now().
--
-- SAFETY:
--   - Wrapped in a single transaction (BEGIN ... COMMIT).
--   - Non-destructive: preserves all existing rows and historical totals.
--   - DO NOT run automatically in CI; review and apply manually in the
--     Supabase SQL Editor BEFORE deploying the updated Pages Functions.
--
-- ROLLBACK GUIDANCE:
--   See bottom of file for safe rollback SQL if reverting the application code.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Ensure pgcrypto is available for gen_random_uuid()
-- ----------------------------------------------------------------------------
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 2. Lock down public.leaderboard_view (least-privilege backend-only access)
-- ----------------------------------------------------------------------------
-- Keeps the existing safe column projection without altering underlying RLS on
-- public.users. Only service_role (Pages Functions) may read leaderboard_view.
-- Note: we intentionally do NOT set security_invoker = true blindly, because
-- changing it to invoker would block cross-user leaderboard rows under users RLS.
do $$
begin
  if exists (
    select 1
    from pg_views
    where schemaname = 'public'
      and viewname = 'leaderboard_view'
  ) then
    revoke all on public.leaderboard_view from public, anon, authenticated;
    grant select on public.leaderboard_view to service_role;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Non-destructive provenance column on public.study_history
-- ----------------------------------------------------------------------------
-- Existing records stay untouched and are transparently tagged legacy_unverified.
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'study_history'
  ) then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'study_history'
        and column_name = 'source'
    ) then
      alter table public.study_history
        add column source text not null default 'legacy_unverified';
    end if;

    if not exists (
      select 1
      from pg_constraint
      where conname = 'chk_study_history_source'
    ) then
      alter table public.study_history
        add constraint chk_study_history_source
        check (source in ('legacy_unverified', 'server_verified'));
    end if;

    alter table public.study_history enable row level security;

    -- Clients may read their own study history, never forge or overwrite it.
    drop policy if exists "study_history_all_own" on public.study_history;
    drop policy if exists "study_history_select_own" on public.study_history;
    create policy "study_history_select_own" on public.study_history
      for select to authenticated
      using (
        exists (
          select 1 from public.users u
          where u.id = study_history.user_id
            and u.auth_id = auth.uid()
        )
      );

    revoke insert, update, delete, truncate on public.study_history from anon, authenticated;
    grant select on public.study_history to authenticated;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. Create / align server-authoritative public.study_sessions
--    Dynamically matches public.users.id column type.
-- ----------------------------------------------------------------------------
do $$
declare
  v_user_id_type text;
begin
  select format_type(a.atttypid, a.atttypmod)
    into v_user_id_type
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'users'
    and a.attname = 'id'
    and a.attnum > 0
    and not a.attisdropped;

  if v_user_id_type is null then
    raise exception 'Required table public.users(id) does not exist. Aborting migration.';
  end if;

  if not exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'study_sessions'
  ) then
    execute format(
      $sql$
      create table public.study_sessions (
        id uuid primary key default gen_random_uuid(),
        user_id %s not null references public.users(id) on delete cascade,
        subject_id text not null,
        subject_name text not null,
        subject_color text not null default '#D6F25A',
        study_date text not null,
        started_at timestamptz not null default now(),
        last_heartbeat_at timestamptz not null default now(),
        ended_at timestamptz,
        actual_seconds integer not null default 0 check (actual_seconds >= 0 and actual_seconds <= 43200),
        status text not null default 'active'
          check (status in ('active', 'completed', 'interrupted', 'reset')),
        source text not null default 'server_verified'
          check (source in ('server_verified', 'legacy_unverified')),
        created_at timestamptz not null default now(),
        constraint chk_study_sessions_end_after_start
          check (ended_at is null or ended_at >= started_at)
      )
      $sql$,
      v_user_id_type
    );
  else
    -- Non-destructively ensure required columns exist if an earlier table version is present
    alter table public.study_sessions
      add column if not exists subject_color text not null default '#D6F25A',
      add column if not exists study_date text,
      add column if not exists last_heartbeat_at timestamptz not null default now(),
      add column if not exists source text not null default 'server_verified';

    update public.study_sessions
      set study_date = to_char(started_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD')
      where study_date is null;

    alter table public.study_sessions
      alter column study_date set not null;

    -- Expand status check constraint to include 'reset' if needed
    alter table public.study_sessions
      drop constraint if exists study_sessions_status_check;
    alter table public.study_sessions
      add constraint study_sessions_status_check
      check (status in ('active', 'completed', 'interrupted', 'reset'));
  end if;
end $$;

-- Enforce at most ONE active session per user (eliminates concurrent double-counting)
create unique index if not exists idx_study_sessions_one_active_per_user
  on public.study_sessions (user_id)
  where status = 'active';

create index if not exists idx_study_sessions_user_date
  on public.study_sessions (user_id, study_date);

alter table public.study_sessions enable row level security;

-- Clients may inspect their own verified sessions, never create/modify totals directly
drop policy if exists "study_sessions_all_own" on public.study_sessions;
drop policy if exists "study_sessions_select_own" on public.study_sessions;
create policy "study_sessions_select_own" on public.study_sessions
  for select to authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = study_sessions.user_id
        and u.auth_id = auth.uid()
    )
  );

revoke insert, update, delete, truncate on public.study_sessions from anon, authenticated;
grant select on public.study_sessions to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Restrict client writes to protected aggregate columns on public.users
-- ----------------------------------------------------------------------------
-- Ensure authenticated users can only read their own row directly; profile
-- updates route through Pages Functions (and server-authoritative study RPCs).
drop policy if exists "users_insert_own" on public.users;
drop policy if exists "users_update_own" on public.users;
revoke insert, update, delete, truncate on public.users from anon, authenticated;
grant select on public.users to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Internal helper: credit server-verified seconds atomically to users & history
--    Called only from the locked RPC functions below (never exposed directly).
-- ----------------------------------------------------------------------------
create or replace function public._tb_apply_study_delta(
  p_user_id text,
  p_subject_id text,
  p_subject_name text,
  p_subject_color text,
  p_study_date text,
  p_delta_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_subjects jsonb;
  v_new_subjects jsonb := '[]'::jsonb;
  v_item jsonb;
  v_found boolean := false;
  v_cur_secs integer;
  v_new_secs integer;
  v_day_total integer := 0;
  v_delta integer := greatest(0, least(coalesce(p_delta_seconds, 0), 43200));
  v_hist_subjects jsonb;
  v_hist_total integer;
  v_other_total bigint := 0;
  v_applied_delta integer := 0;
begin
  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Roll over subjects list if a new day started
  if coalesce(v_user.study_date, '') = p_study_date then
    v_subjects := coalesce(v_user.study_subjects, '[]'::jsonb);
  else
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', elem->>'id',
          'name', coalesce(elem->>'name', 'Subject'),
          'color', coalesce(elem->>'color', '#D6F25A'),
          'secs', 0
        )
      ),
      '[]'::jsonb
    )
    into v_subjects
    from jsonb_array_elements(coalesce(v_user.study_subjects, '[]'::jsonb)) elem;
  end if;

  -- Recompute current day total before crediting
  for v_item in select * from jsonb_array_elements(v_subjects) loop
    v_day_total := v_day_total + greatest(0, coalesce((v_item->>'secs')::int, 0));
  end loop;

  -- Hard daily ceiling: 86,400 seconds (24h) per calendar day across all subjects
  v_applied_delta := greatest(0, least(v_delta, 86400 - v_day_total));

  for v_item in select * from jsonb_array_elements(v_subjects) loop
    if v_item->>'id' = p_subject_id then
      v_found := true;
      v_cur_secs := greatest(0, coalesce((v_item->>'secs')::int, 0));
      v_new_secs := least(86400, v_cur_secs + v_applied_delta);
      v_new_subjects := v_new_subjects || jsonb_build_array(
        jsonb_build_object(
          'id', v_item->>'id',
          'name', coalesce(nullif(trim(p_subject_name), ''), v_item->>'name', 'Subject'),
          'color', coalesce(nullif(trim(p_subject_color), ''), v_item->>'color', '#D6F25A'),
          'secs', v_new_secs
        )
      );
    else
      v_new_subjects := v_new_subjects || jsonb_build_array(v_item);
    end if;
  end loop;

  if not v_found and jsonb_array_length(v_new_subjects) < 10 then
    v_new_subjects := v_new_subjects || jsonb_build_array(
      jsonb_build_object(
        'id', p_subject_id,
        'name', coalesce(nullif(trim(p_subject_name), ''), 'Subject'),
        'color', coalesce(nullif(trim(p_subject_color), ''), '#D6F25A'),
        'secs', least(86400, v_applied_delta)
      )
    );
  end if;

  -- Compute authoritative day total and subject snapshot map for study_history
  v_day_total := 0;
  v_hist_subjects := '{}'::jsonb;
  for v_item in select * from jsonb_array_elements(v_new_subjects) loop
    v_cur_secs := greatest(0, coalesce((v_item->>'secs')::int, 0));
    v_day_total := v_day_total + v_cur_secs;
    if v_cur_secs > 0 then
      v_hist_subjects := v_hist_subjects || jsonb_build_object(
        v_item->>'id',
        jsonb_build_object(
          'name', coalesce(v_item->>'name', 'Subject'),
          'secs', v_cur_secs,
          'color', coalesce(v_item->>'color', '#D6F25A')
        )
      );
    end if;
  end loop;
  v_hist_total := least(86400, v_day_total);

  -- Atomically upsert today's study_history row when time > 0
  if v_hist_total > 0 then
    insert into public.study_history (user_id, date, subjects, total_secs, updated_at, source)
    values (v_user.id, p_study_date, v_hist_subjects, v_hist_total, now(), 'server_verified')
    on conflict (user_id, date) do update
      set subjects = excluded.subjects,
          total_secs = excluded.total_secs,
          updated_at = now(),
          source = 'server_verified';
  end if;

  select coalesce(sum(greatest(0, total_secs)), 0)
    into v_other_total
  from public.study_history
  where user_id = v_user.id
    and date <> p_study_date;

  update public.users
    set study_subjects = v_new_subjects,
        study_date = p_study_date,
        today_study_seconds = v_hist_total,
        total_study_seconds = (v_other_total + v_hist_total)::int
  where id = v_user.id
  returning to_jsonb(users.*) into v_item;

  return v_item;
end;
$$;

revoke all on function public._tb_apply_study_delta(text, text, text, text, text, integer)
  from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. RPC: tb_study_start_session
--    Closes any active session using server now(), then starts a new session.
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_start_session(
  p_user_id text,
  p_subject_id text,
  p_subject_name text,
  p_subject_color text,
  p_study_date text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_active public.study_sessions%rowtype;
  v_new_session public.study_sessions%rowtype;
  v_delta integer;
  v_updated jsonb;
  v_now timestamptz := now();
begin
  if p_study_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid study_date' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Close any existing active session first using server timestamps
  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
  for update;

  if found then
    v_delta := greatest(
      0,
      least(floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int, 43200 - v_active.actual_seconds)
    );
    update public.study_sessions
      set status = 'completed',
          ended_at = v_now,
          last_heartbeat_at = v_now,
          actual_seconds = least(43200, v_active.actual_seconds + v_delta)
    where id = v_active.id;

    perform public._tb_apply_study_delta(
      p_user_id,
      v_active.subject_id,
      v_active.subject_name,
      v_active.subject_color,
      v_active.study_date,
      v_delta
    );
  end if;

  -- Ensure today's subject list exists and has the requested subject (secs untouched!)
  perform public._tb_apply_study_delta(
    p_user_id,
    p_subject_id,
    p_subject_name,
    p_subject_color,
    p_study_date,
    0
  );

  insert into public.study_sessions (
    user_id, subject_id, subject_name, subject_color, study_date,
    started_at, last_heartbeat_at, actual_seconds, status, source
  ) values (
    v_user.id,
    left(trim(p_subject_id), 64),
    left(coalesce(nullif(trim(p_subject_name), ''), 'Subject'), 80),
    coalesce(nullif(trim(p_subject_color), ''), '#D6F25A'),
    p_study_date,
    v_now,
    v_now,
    0,
    'active',
    'server_verified'
  )
  returning * into v_new_session;

  update public.users
    set study_timer = jsonb_build_object(
      'session_id', v_new_session.id,
      'subject_id', v_new_session.subject_id,
      'subject_name', v_new_session.subject_name,
      'started_at', floor(extract(epoch from v_new_session.started_at))::bigint
    )
  where id = v_user.id
  returning to_jsonb(users.*) into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.tb_study_start_session(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_start_session(text, text, text, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 8. RPC: tb_study_heartbeat_session
--    Atomically credits elapsed seconds since last_heartbeat_at using now().
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_heartbeat_session(
  p_user_id text,
  p_session_id uuid,
  p_study_date text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_active public.study_sessions%rowtype;
  v_delta integer;
  v_updated jsonb;
  v_now timestamptz := now();
begin
  if p_study_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid study_date' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
    and (p_session_id is null or id = p_session_id)
  for update;

  if not found then
    -- Return current profile safely (prevents replay/stale heartbeat inflation)
    return to_jsonb(v_user);
  end if;

  v_delta := greatest(
    0,
    least(floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int, 43200 - v_active.actual_seconds)
  );

  update public.study_sessions
    set last_heartbeat_at = v_now,
        actual_seconds = least(43200, v_active.actual_seconds + v_delta)
  where id = v_active.id;

  v_updated := public._tb_apply_study_delta(
    p_user_id,
    v_active.subject_id,
    v_active.subject_name,
    v_active.subject_color,
    v_active.study_date,
    v_delta
  );

  return v_updated;
end;
$$;

revoke all on function public.tb_study_heartbeat_session(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_heartbeat_session(text, uuid, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 9. RPC: tb_study_stop_session
--    Atomically completes active session (idempotent against duplicate stop/replay).
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_stop_session(
  p_user_id text,
  p_session_id uuid,
  p_study_date text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_active public.study_sessions%rowtype;
  v_delta integer;
  v_updated jsonb;
  v_now timestamptz := now();
begin
  if p_study_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid study_date' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
    and (p_session_id is null or id = p_session_id)
  for update;

  if found then
    v_delta := greatest(
      0,
      least(floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int, 43200 - v_active.actual_seconds)
    );

    update public.study_sessions
      set status = 'completed',
          ended_at = v_now,
          last_heartbeat_at = v_now,
          actual_seconds = least(43200, v_active.actual_seconds + v_delta)
    where id = v_active.id;

    perform public._tb_apply_study_delta(
      p_user_id,
      v_active.subject_id,
      v_active.subject_name,
      v_active.subject_color,
      v_active.study_date,
      v_delta
    );
  end if;

  update public.users
    set study_timer = null
  where id = v_user.id
  returning to_jsonb(users.*) into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.tb_study_stop_session(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_stop_session(text, uuid, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 10. RPC: tb_study_reset_day
--     Interrupts matching active session and resets today's counters atomically.
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_reset_day(
  p_user_id text,
  p_subject_id text,
  p_study_date text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_subjects jsonb;
  v_new_subjects jsonb := '[]'::jsonb;
  v_item jsonb;
  v_cur_secs integer;
  v_day_total integer := 0;
  v_hist_subjects jsonb := '{}'::jsonb;
  v_other_total bigint := 0;
  v_next_timer jsonb;
  v_updated jsonb;
begin
  if p_study_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid study_date' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  update public.study_sessions
    set status = 'reset',
        ended_at = now()
  where user_id = v_user.id
    and status = 'active'
    and (p_subject_id is null or subject_id = p_subject_id);

  v_subjects := coalesce(v_user.study_subjects, '[]'::jsonb);
  for v_item in select * from jsonb_array_elements(v_subjects) loop
    if p_subject_id is null or v_item->>'id' = p_subject_id then
      v_new_subjects := v_new_subjects || jsonb_build_array(
        jsonb_build_object(
          'id', v_item->>'id',
          'name', coalesce(v_item->>'name', 'Subject'),
          'color', coalesce(v_item->>'color', '#D6F25A'),
          'secs', 0
        )
      );
    else
      v_cur_secs := greatest(0, coalesce((v_item->>'secs')::int, 0));
      v_day_total := v_day_total + v_cur_secs;
      if v_cur_secs > 0 then
        v_hist_subjects := v_hist_subjects || jsonb_build_object(
          v_item->>'id',
          jsonb_build_object(
            'name', coalesce(v_item->>'name', 'Subject'),
            'secs', v_cur_secs,
            'color', coalesce(v_item->>'color', '#D6F25A')
          )
        );
      end if;
      v_new_subjects := v_new_subjects || jsonb_build_array(v_item);
    end if;
  end loop;

  if v_day_total = 0 then
    delete from public.study_history
    where user_id = v_user.id and date = p_study_date;
  else
    insert into public.study_history (user_id, date, subjects, total_secs, updated_at, source)
    values (v_user.id, p_study_date, v_hist_subjects, least(86400, v_day_total), now(), 'server_verified')
    on conflict (user_id, date) do update
      set subjects = excluded.subjects,
          total_secs = excluded.total_secs,
          updated_at = now(),
          source = 'server_verified';
  end if;

  select coalesce(sum(greatest(0, total_secs)), 0)
    into v_other_total
  from public.study_history
  where user_id = v_user.id
    and date <> p_study_date;

  if p_subject_id is null or (v_user.study_timer is not null and v_user.study_timer->>'subject_id' = p_subject_id) then
    v_next_timer := null;
  else
    v_next_timer := v_user.study_timer;
  end if;

  update public.users
    set study_subjects = v_new_subjects,
        study_date = p_study_date,
        study_timer = v_next_timer,
        today_study_seconds = least(86400, v_day_total),
        total_study_seconds = (v_other_total + least(86400, v_day_total))::int
  where id = v_user.id
  returning to_jsonb(users.*) into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.tb_study_reset_day(text, text, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_reset_day(text, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 11. RPC: tb_study_sync_subjects
--     Syncs subject metadata ONLY (names/colors/membership). Completely ignores
--     any client-supplied `secs` values so totals cannot be forged!
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_sync_subjects(
  p_user_id text,
  p_subjects jsonb,
  p_study_date text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user public.users%rowtype;
  v_existing jsonb;
  v_existing_secs jsonb := '{}'::jsonb;
  v_item jsonb;
  v_new_subjects jsonb := '[]'::jsonb;
  v_id text;
  v_secs integer;
  v_day_total integer := 0;
  v_next_timer jsonb;
  v_timer_id text;
  v_timer_still_present boolean := false;
  v_updated jsonb;
begin
  if p_study_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid study_date' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_subjects, '[]'::jsonb)) <> 'array' then
    raise exception 'p_subjects must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(coalesce(p_subjects, '[]'::jsonb)) > 10 then
    raise exception 'Maximum 10 subjects allowed' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Build authoritative secs map from existing server state for today
  if coalesce(v_user.study_date, '') = p_study_date then
    v_existing := coalesce(v_user.study_subjects, '[]'::jsonb);
    for v_item in select * from jsonb_array_elements(v_existing) loop
      v_existing_secs := v_existing_secs || jsonb_build_object(
        v_item->>'id',
        greatest(0, coalesce((v_item->>'secs')::int, 0))
      );
    end loop;
  end if;

  v_timer_id := case when v_user.study_timer is not null then v_user.study_timer->>'subject_id' else null end;

  for v_item in select * from jsonb_array_elements(coalesce(p_subjects, '[]'::jsonb)) loop
    v_id := left(trim(coalesce(v_item->>'id', '')), 64);
    if v_id = '' then
      continue;
    end if;
    -- Preserve server-recorded secs ONLY; new subjects ALWAYS start at 0
    v_secs := coalesce((v_existing_secs->>v_id)::int, 0);
    v_day_total := v_day_total + v_secs;
    if v_timer_id is not null and v_timer_id = v_id then
      v_timer_still_present := true;
    end if;
    v_new_subjects := v_new_subjects || jsonb_build_array(
      jsonb_build_object(
        'id', v_id,
        'name', left(coalesce(nullif(trim(v_item->>'name'), ''), 'Subject'), 80),
        'color', coalesce(nullif(trim(v_item->>'color'), ''), '#D6F25A'),
        'secs', v_secs
      )
    );
  end loop;

  if v_timer_id is not null and not v_timer_still_present then
    update public.study_sessions
      set status = 'interrupted',
          ended_at = now()
    where user_id = v_user.id and status = 'active';
    v_next_timer := null;
  elsif v_user.study_timer is not null then
    v_next_timer := v_user.study_timer;
  else
    v_next_timer := null;
  end if;

  update public.users
    set study_subjects = v_new_subjects,
        study_date = p_study_date,
        study_timer = v_next_timer,
        today_study_seconds = least(86400, v_day_total)
  where id = v_user.id
  returning to_jsonb(users.*) into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.tb_study_sync_subjects(text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_sync_subjects(text, jsonb, text)
  to service_role;

commit;

-- ============================================================================
-- ROLLBACK GUIDANCE (manual only, if reverting application code):
--   begin;
--   drop function if exists public.tb_study_sync_subjects(text, jsonb, text);
--   drop function if exists public.tb_study_reset_day(text, text, text);
--   drop function if exists public.tb_study_stop_session(text, uuid, text);
--   drop function if exists public.tb_study_heartbeat_session(text, uuid, text);
--   drop function if exists public.tb_study_start_session(text, text, text, text, text);
--   drop function if exists public._tb_apply_study_delta(text, text, text, text, text, integer);
--   -- Preserve public.study_sessions and public.study_history data!
--   commit;
-- ============================================================================
