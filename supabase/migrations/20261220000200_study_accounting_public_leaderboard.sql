-- ============================================================================
-- TASKBOARD — Post-Hardening Study Accounting, Midnight Split, Subject Sync
--             & Verified Public Leaderboard Migration
-- Migration: supabase/migrations/20261220000200_study_accounting_public_leaderboard.sql
--
-- PREREQUISITE:
--   20261220000100_security_hardening_study_integrity.sql must be applied first.
--
-- PURPOSE (non-destructive, additive):
--   1. Validates configured application timezones against pg_catalog.pg_timezone_names.
--   2. Splits study intervals crossing local midnight accurately across calendar days
--      in the trusted application timezone without overwriting today's profile state.
--   3. Enforces a single global 86,400s (24h) daily cap across ALL subjects per user.
--   4. Stores & returns authoritative `last_heartbeat_at` and `subject_color` inside
--      users.study_timer so browser reloads never double-count credited seconds.
--   5. Fixes tb_study_reset_day() so partial resets immediately after midnight never
--      carry previous-day subject seconds into the new day's study_history.
--   6. Synchronizes renamed/recolored subject metadata into active study_sessions
--      and users.study_timer; finalizes & credits elapsed time when deleting an
--      active subject; rejects starting sessions for unknown subjects.
--   7. Adds backend-only public.leaderboard_verified_view summing ONLY rows in
--      public.study_history with source = 'server_verified' (legacy_unverified
--      history is preserved intact for personal history, excluded from rankings).
--   8. Hardens all SECURITY DEFINER functions with locked search_path = public, pg_temp,
--      schema-qualified references, and strict service_role-only EXECUTE grants.
--
-- SAFETY:
--   - Wrapped in BEGIN ... COMMIT.
--   - Does NOT modify, delete, or relabel any existing study_history durations.
--   - Does NOT rewrite 20261220000100_security_hardening_study_integrity.sql.
--   - Review and apply manually in Supabase SQL Editor BEFORE deploying the
--     updated Pages Functions.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Backfill any nullable study_history.source defensively & add indexes
-- ----------------------------------------------------------------------------
do $$
begin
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

  update public.study_history
    set source = 'legacy_unverified'
    where source is null;

  alter table public.study_history
    alter column source set default 'legacy_unverified',
    alter column source set not null;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_study_history_source'
  ) then
    alter table public.study_history
      add constraint chk_study_history_source
      check (source in ('legacy_unverified', 'server_verified'));
  end if;
end $$;

create index if not exists idx_study_history_date_source_secs
  on public.study_history (date, source, total_secs desc);

create index if not exists idx_study_history_source_user
  on public.study_history (source, user_id);

-- ----------------------------------------------------------------------------
-- 2. Verified-only, backend-only leaderboard view (never exposes PII)
-- ----------------------------------------------------------------------------
create or replace view public.leaderboard_verified_view as
select
  u.id,
  u.name,
  u.avatar_url,
  coalesce(sum(greatest(0, sh.total_secs)), 0)::bigint as total_study_seconds,
  u.xp_total,
  u.current_level
from public.users u
join public.study_history sh
  on sh.user_id = u.id
 and sh.source = 'server_verified'
where nullif(trim(coalesce(u.name, '')), '') is not null
group by u.id, u.name, u.avatar_url, u.xp_total, u.current_level
having coalesce(sum(greatest(0, sh.total_secs)), 0) > 0;

-- Keep both views strictly backend-only (no direct anon/authenticated access)
revoke all on public.leaderboard_verified_view from public, anon, authenticated;
grant select on public.leaderboard_verified_view to service_role;

do $$
begin
  if exists (
    select 1 from pg_views
    where schemaname = 'public' and viewname = 'leaderboard_view'
  ) then
    revoke all on public.leaderboard_view from public, anon, authenticated;
    grant select on public.leaderboard_view to service_role;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Drop superseded RPC signatures to prevent ambiguous overload resolution
-- ----------------------------------------------------------------------------
drop function if exists public.tb_study_start_session(text, text, text, text, text);
drop function if exists public.tb_study_heartbeat_session(text, uuid, text);
drop function if exists public.tb_study_stop_session(text, uuid, text);
drop function if exists public.tb_study_reset_day(text, text, text);
drop function if exists public.tb_study_sync_subjects(text, jsonb, text);
drop function if exists public._tb_apply_study_delta(text, text, text, text, text, integer);

-- ----------------------------------------------------------------------------
-- 4. Internal helper: validate timezone against pg_catalog.pg_timezone_names
-- ----------------------------------------------------------------------------
create or replace function public._tb_validate_timezone(p_timezone text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := nullif(pg_catalog.btrim(coalesce(p_timezone, '')), '');
begin
  if v_tz is null then
    return 'Asia/Kolkata';
  end if;
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = v_tz
  ) then
    raise exception 'Unsupported timezone: %', v_tz using errcode = '22023';
  end if;
  return v_tz;
end;
$$;

revoke all on function public._tb_validate_timezone(text)
  from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Internal helper: split [p_start_ts, p_end_ts] across local midnights and
--    credit each day atomically in public.study_history (source = 'server_verified').
--    NEVER overwrites public.users.study_subjects or public.users.study_date.
-- ----------------------------------------------------------------------------
create or replace function public._tb_split_and_credit_study_interval(
  p_user_id text,
  p_subject_id text,
  p_subject_name text,
  p_subject_color text,
  p_start_ts timestamptz,
  p_end_ts timestamptz,
  p_timezone text
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_user_id_row public.users%rowtype;
  v_cursor timestamptz := p_start_ts;
  v_end timestamptz := p_end_ts;
  v_remaining_session_cap integer := 43200;
  v_total_credited integer := 0;
  v_next_midnight timestamptz;
  v_slice_end timestamptz;
  v_slice_secs integer;
  v_day_key text;
  v_hist public.study_history%rowtype;
  v_subjects_map jsonb;
  v_existing_total integer;
  v_existing_subj jsonb;
  v_existing_subj_secs integer;
  v_applied integer;
  v_new_total integer;
  v_safe_name text := left(coalesce(nullif(pg_catalog.btrim(p_subject_name), ''), 'Subject'), 80);
  v_safe_color text := coalesce(nullif(pg_catalog.btrim(p_subject_color), ''), '#D6F25A');
begin
  if p_start_ts is null or p_end_ts is null or p_end_ts <= p_start_ts then
    return 0;
  end if;

  -- Lock user row first to serialize all writes for this user
  select * into v_user_id_row
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Cap any single interval at 12 hours (43,200s) ending at server now()
  if v_end - v_cursor > pg_catalog.make_interval(secs => v_remaining_session_cap) then
    v_cursor := v_end - pg_catalog.make_interval(secs => v_remaining_session_cap);
  end if;

  while v_cursor < v_end and v_remaining_session_cap > 0 loop
    v_day_key := pg_catalog.to_char(v_cursor at time zone v_tz, 'YYYY-MM-DD');
    v_next_midnight := (pg_catalog.date_trunc('day', v_cursor at time zone v_tz) + interval '1 day') at time zone v_tz;
    v_slice_end := least(v_end, v_next_midnight);
    v_slice_secs := least(
      v_remaining_session_cap,
      greatest(0, floor(extract(epoch from (v_slice_end - v_cursor)))::int)
    );

    if v_slice_secs > 0 then
      select * into v_hist
      from public.study_history
      where user_id = v_user_id_row.id
        and date = v_day_key
      for update;

      if found then
        v_subjects_map := coalesce(v_hist.subjects, '{}'::jsonb);
        v_existing_total := greatest(0, coalesce(v_hist.total_secs, 0));
      else
        v_subjects_map := '{}'::jsonb;
        v_existing_total := 0;
      end if;

      -- Global 86,400s (24h) daily cap across ALL subjects combined
      v_applied := greatest(0, least(v_slice_secs, 86400 - v_existing_total));

      if v_applied > 0 then
        v_existing_subj := v_subjects_map -> p_subject_id;
        v_existing_subj_secs := greatest(
          0,
          coalesce((v_existing_subj ->> 'secs')::int, 0)
        );
        v_subjects_map := v_subjects_map || pg_catalog.jsonb_build_object(
          p_subject_id,
          pg_catalog.jsonb_build_object(
            'name', v_safe_name,
            'color', v_safe_color,
            'secs', least(86400, v_existing_subj_secs + v_applied)
          )
        );
        v_new_total := least(86400, v_existing_total + v_applied);

        insert into public.study_history (user_id, date, subjects, total_secs, updated_at, source)
        values (v_user_id_row.id, v_day_key, v_subjects_map, v_new_total, pg_catalog.now(), 'server_verified')
        on conflict (user_id, date) do update
          set subjects = excluded.subjects,
              total_secs = excluded.total_secs,
              updated_at = pg_catalog.now(),
              source = 'server_verified';

        v_total_credited := v_total_credited + v_applied;
      end if;

      v_remaining_session_cap := v_remaining_session_cap - v_slice_secs;
    end if;

    v_cursor := v_slice_end;
  end loop;

  return v_total_credited;
end;
$$;

revoke all on function public._tb_split_and_credit_study_interval(text, text, text, text, timestamptz, timestamptz, text)
  from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Internal helper: refresh public.users current-day snapshot and timer
--    from the authoritative study_history ledger and active study_sessions row.
-- ----------------------------------------------------------------------------
create or replace function public._tb_refresh_user_study_snapshot(
  p_user_id text,
  p_timezone text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_today text := pg_catalog.to_char(pg_catalog.now() at time zone v_tz, 'YYYY-MM-DD');
  v_user public.users%rowtype;
  v_today_hist public.study_history%rowtype;
  v_active public.study_sessions%rowtype;
  v_subjects_in jsonb;
  v_subjects_out jsonb := '[]'::jsonb;
  v_item jsonb;
  v_subj_id text;
  v_subj_secs integer;
  v_today_total integer := 0;
  v_all_time_total bigint := 0;
  v_timer jsonb := null;
  v_updated jsonb;
begin
  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  select * into v_today_hist
  from public.study_history
  where user_id = v_user.id
    and date = v_today
  limit 1;

  v_subjects_in := coalesce(v_user.study_subjects, '[]'::jsonb);

  for v_item in select * from pg_catalog.jsonb_array_elements(v_subjects_in) loop
    v_subj_id := v_item ->> 'id';
    if v_today_hist.id is not null and v_today_hist.subjects ? v_subj_id then
      v_subj_secs := greatest(0, coalesce((v_today_hist.subjects -> v_subj_id ->> 'secs')::int, 0));
    else
      -- On a new day (or when no history exists for today), NEVER carry yesterday's secs forward
      v_subj_secs := 0;
    end if;

    v_subjects_out := v_subjects_out || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', v_subj_id,
        'name', left(coalesce(nullif(pg_catalog.btrim(v_item ->> 'name'), ''), 'Subject'), 80),
        'color', coalesce(nullif(pg_catalog.btrim(v_item ->> 'color'), ''), '#D6F25A'),
        'secs', least(86400, v_subj_secs)
      )
    );
  end loop;

  if v_today_hist.id is not null then
    v_today_total := least(86400, greatest(0, coalesce(v_today_hist.total_secs, 0)));
  else
    v_today_total := 0;
  end if;

  -- Preserves legacy personal history total without labeling it verified on leaderboards
  select coalesce(sum(greatest(0, total_secs)), 0)::bigint
    into v_all_time_total
  from public.study_history
  where user_id = v_user.id;

  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
  limit 1;

  if found then
    v_timer := pg_catalog.jsonb_build_object(
      'session_id', v_active.id,
      'subject_id', v_active.subject_id,
      'subject_name', v_active.subject_name,
      'subject_color', v_active.subject_color,
      'started_at', floor(extract(epoch from v_active.started_at))::bigint,
      'last_heartbeat_at', floor(extract(epoch from v_active.last_heartbeat_at))::bigint
    );
  end if;

  update public.users
    set study_subjects = v_subjects_out,
        study_date = v_today,
        today_study_seconds = v_today_total,
        total_study_seconds = least(2147483647, v_all_time_total)::int,
        study_timer = v_timer
  where id = v_user.id
  returning pg_catalog.to_jsonb(users.*) into v_updated;

  return v_updated;
end;
$$;

revoke all on function public._tb_refresh_user_study_snapshot(text, text)
  from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. RPC: tb_study_start_session
--    - Rejects unknown subject IDs (must already exist in users.study_subjects)
--    - Closes any previous active session with midnight interval splitting
--    - Starts new active session with server now() and returns last_heartbeat_at
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_start_session(
  p_user_id text,
  p_subject_id text,
  p_timezone text default 'Asia/Kolkata'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_now timestamptz := pg_catalog.now();
  v_today text := pg_catalog.to_char(v_now at time zone v_tz, 'YYYY-MM-DD');
  v_user public.users%rowtype;
  v_target_subject jsonb := null;
  v_item jsonb;
  v_active public.study_sessions%rowtype;
  v_subject_name text;
  v_subject_color text;
  v_prev_elapsed integer;
  v_prev_remaining integer;
  v_prev_credit_end timestamptz;
begin
  if nullif(pg_catalog.btrim(coalesce(p_subject_id, '')), '') is null then
    raise exception 'subject_id is required' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Strictly verify subject exists in user's configured subject list
  for v_item in select * from pg_catalog.jsonb_array_elements(coalesce(v_user.study_subjects, '[]'::jsonb)) loop
    if v_item ->> 'id' = p_subject_id then
      v_target_subject := v_item;
      exit;
    end if;
  end loop;

  if v_target_subject is null then
    raise exception 'Subject not found for user' using errcode = '22023';
  end if;

  v_subject_name := left(coalesce(nullif(pg_catalog.btrim(v_target_subject ->> 'name'), ''), 'Subject'), 80);
  v_subject_color := coalesce(nullif(pg_catalog.btrim(v_target_subject ->> 'color'), ''), '#D6F25A');

  -- Close any existing active session with proper midnight splitting first
  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
  for update;

  if found then
    v_prev_remaining := greatest(0, 43200 - v_active.actual_seconds);
    v_prev_elapsed := greatest(0, floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int);
    v_prev_elapsed := least(v_prev_elapsed, v_prev_remaining);
    v_prev_credit_end := least(
      v_now,
      v_active.last_heartbeat_at + pg_catalog.make_interval(secs => v_prev_elapsed)
    );

    update public.study_sessions
      set status = 'completed',
          ended_at = v_now,
          last_heartbeat_at = v_now,
          actual_seconds = least(43200, v_active.actual_seconds + v_prev_elapsed)
    where id = v_active.id;

    if v_prev_elapsed > 0 then
      perform public._tb_split_and_credit_study_interval(
        p_user_id,
        v_active.subject_id,
        v_active.subject_name,
        v_active.subject_color,
        v_active.last_heartbeat_at,
        v_prev_credit_end,
        v_tz
      );
    end if;
  end if;

  insert into public.study_sessions (
    user_id, subject_id, subject_name, subject_color, study_date,
    started_at, last_heartbeat_at, actual_seconds, status, source
  ) values (
    v_user.id,
    p_subject_id,
    v_subject_name,
    v_subject_color,
    v_today,
    v_now,
    v_now,
    0,
    'active',
    'server_verified'
  );

  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_start_session(text, text, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_start_session(text, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 8. RPC: tb_study_heartbeat_session
--    - Splits elapsed interval [last_heartbeat_at, now()] across midnight(s)
--    - Updates last_heartbeat_at atomically & returns refreshed profile
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_heartbeat_session(
  p_user_id text,
  p_session_id uuid,
  p_timezone text default 'Asia/Kolkata'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_now timestamptz := pg_catalog.now();
  v_user public.users%rowtype;
  v_active public.study_sessions%rowtype;
  v_elapsed integer;
  v_remaining integer;
  v_credit_end timestamptz;
begin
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
    return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
  end if;

  v_remaining := greatest(0, 43200 - v_active.actual_seconds);
  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int);
  v_elapsed := least(v_elapsed, v_remaining);
  v_credit_end := least(v_now, v_active.last_heartbeat_at + pg_catalog.make_interval(secs => v_elapsed));

  update public.study_sessions
    set last_heartbeat_at = v_now,
        actual_seconds = least(43200, v_active.actual_seconds + v_elapsed)
  where id = v_active.id;

  if v_elapsed > 0 then
    perform public._tb_split_and_credit_study_interval(
      p_user_id,
      v_active.subject_id,
      v_active.subject_name,
      v_active.subject_color,
      v_active.last_heartbeat_at,
      v_credit_end,
      v_tz
    );
  end if;

  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_heartbeat_session(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_heartbeat_session(text, uuid, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 9. RPC: tb_study_stop_session
--    - Idempotent: repeated stop/replay requests never double-credit
--    - Splits final elapsed interval across local midnight(s)
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_stop_session(
  p_user_id text,
  p_session_id uuid,
  p_timezone text default 'Asia/Kolkata'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_now timestamptz := pg_catalog.now();
  v_user public.users%rowtype;
  v_active public.study_sessions%rowtype;
  v_elapsed integer;
  v_remaining integer;
  v_credit_end timestamptz;
begin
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
    v_remaining := greatest(0, 43200 - v_active.actual_seconds);
    v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int);
    v_elapsed := least(v_elapsed, v_remaining);
    v_credit_end := least(v_now, v_active.last_heartbeat_at + pg_catalog.make_interval(secs => v_elapsed));

    update public.study_sessions
      set status = 'completed',
          ended_at = v_now,
          last_heartbeat_at = v_now,
          actual_seconds = least(43200, v_active.actual_seconds + v_elapsed)
    where id = v_active.id;

    if v_elapsed > 0 then
      perform public._tb_split_and_credit_study_interval(
        p_user_id,
        v_active.subject_id,
        v_active.subject_name,
        v_active.subject_color,
        v_active.last_heartbeat_at,
        v_credit_end,
        v_tz
      );
    end if;
  end if;

  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_stop_session(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_stop_session(text, uuid, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 10. RPC: tb_study_reset_day
--     Policy: Reset discards the uncredited trailing interval of matching active
--     session(s) and resets ONLY the current local day's study_history entry.
--     Previous calendar dates (including legacy history) remain completely intact.
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_reset_day(
  p_user_id text,
  p_subject_id text,
  p_timezone text default 'Asia/Kolkata'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_now timestamptz := pg_catalog.now();
  v_today text := pg_catalog.to_char(v_now at time zone v_tz, 'YYYY-MM-DD');
  v_user public.users%rowtype;
  v_hist public.study_history%rowtype;
  v_new_map jsonb := '{}'::jsonb;
  v_new_total integer := 0;
  v_kv record;
begin
  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  -- Interrupt matching active session(s), discarding any uncredited trailing interval
  update public.study_sessions
    set status = 'reset',
        ended_at = v_now,
        last_heartbeat_at = v_now
  where user_id = v_user.id
    and status = 'active'
    and (p_subject_id is null or subject_id = p_subject_id);

  -- Read authoritative TODAY row from study_history ONLY (never yesterday's users.study_subjects!)
  select * into v_hist
  from public.study_history
  where user_id = v_user.id
    and date = v_today
  for update;

  if found then
    if p_subject_id is null then
      -- Only remove today's server_verified row; preserve legacy historical records if any
      delete from public.study_history
      where id = v_hist.id
        and source = 'server_verified';
    else
      if v_hist.source = 'server_verified' then
        for v_kv in select key, value from pg_catalog.jsonb_each(coalesce(v_hist.subjects, '{}'::jsonb)) loop
          if v_kv.key <> p_subject_id then
            v_new_map := v_new_map || pg_catalog.jsonb_build_object(v_kv.key, v_kv.value);
            v_new_total := v_new_total + greatest(0, coalesce((v_kv.value ->> 'secs')::int, 0));
          end if;
        end loop;

        if v_new_total <= 0 then
          delete from public.study_history where id = v_hist.id;
        else
          update public.study_history
            set subjects = v_new_map,
                total_secs = least(86400, v_new_total),
                updated_at = v_now
          where id = v_hist.id;
        end if;
      end if;
    end if;
  end if;

  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_reset_day(text, text, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_reset_day(text, text, text)
  to service_role;

-- ----------------------------------------------------------------------------
-- 11. RPC: tb_study_sync_subjects
--     - Syncs subject metadata (names/colors/membership, max 10)
--     - Updates matching active study_sessions metadata atomically
--     - Finalizes & split-credits an active session before deleting its subject
--     - Completely ignores any client-supplied `secs` values
-- ----------------------------------------------------------------------------
create or replace function public.tb_study_sync_subjects(
  p_user_id text,
  p_subjects jsonb,
  p_timezone text default 'Asia/Kolkata'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tz text := public._tb_validate_timezone(p_timezone);
  v_now timestamptz := pg_catalog.now();
  v_user public.users%rowtype;
  v_item jsonb;
  v_new_subjects jsonb := '[]'::jsonb;
  v_seen_ids text[] := array[]::text[];
  v_id text;
  v_name text;
  v_color text;
  v_active public.study_sessions%rowtype;
  v_active_match jsonb := null;
  v_elapsed integer;
  v_remaining integer;
  v_credit_end timestamptz;
begin
  if pg_catalog.jsonb_typeof(coalesce(p_subjects, '[]'::jsonb)) <> 'array' then
    raise exception 'p_subjects must be a JSON array' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(coalesce(p_subjects, '[]'::jsonb)) > 10 then
    raise exception 'Maximum 10 subjects allowed' using errcode = '22023';
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  for v_item in select * from pg_catalog.jsonb_array_elements(coalesce(p_subjects, '[]'::jsonb)) loop
    v_id := left(pg_catalog.btrim(coalesce(v_item ->> 'id', '')), 64);
    if v_id = '' then
      raise exception 'Subject id is required' using errcode = '22023';
    end if;
    if v_id = any(v_seen_ids) then
      raise exception 'Duplicate subject id' using errcode = '22023';
    end if;
    v_seen_ids := pg_catalog.array_append(v_seen_ids, v_id);

    v_name := left(coalesce(nullif(pg_catalog.btrim(v_item ->> 'name'), ''), 'Subject'), 80);
    v_color := coalesce(nullif(pg_catalog.btrim(v_item ->> 'color'), ''), '#D6F25A');

    v_new_subjects := v_new_subjects || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', v_id,
        'name', v_name,
        'color', v_color,
        'secs', 0
      )
    );
  end loop;

  -- Synchronize or safely finalize any active study session
  select * into v_active
  from public.study_sessions
  where user_id = v_user.id
    and status = 'active'
  for update;

  if found then
    for v_item in select * from pg_catalog.jsonb_array_elements(v_new_subjects) loop
      if v_item ->> 'id' = v_active.subject_id then
        v_active_match := v_item;
        exit;
      end if;
    end loop;

    if v_active_match is not null then
      -- Keep active session metadata in sync so next heartbeat never reverts rename/recolor
      update public.study_sessions
        set subject_name = v_active_match ->> 'name',
            subject_color = v_active_match ->> 'color'
      where id = v_active.id;
    else
      -- Subject deleted: finalize & credit accepted elapsed interval before closing session
      v_remaining := greatest(0, 43200 - v_active.actual_seconds);
      v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_active.last_heartbeat_at)))::int);
      v_elapsed := least(v_elapsed, v_remaining);
      v_credit_end := least(v_now, v_active.last_heartbeat_at + pg_catalog.make_interval(secs => v_elapsed));

      update public.study_sessions
        set status = 'completed',
            ended_at = v_now,
            last_heartbeat_at = v_now,
            actual_seconds = least(43200, v_active.actual_seconds + v_elapsed)
      where id = v_active.id;

      if v_elapsed > 0 then
        perform public._tb_split_and_credit_study_interval(
          p_user_id,
          v_active.subject_id,
          v_active.subject_name,
          v_active.subject_color,
          v_active.last_heartbeat_at,
          v_credit_end,
          v_tz
        );
      end if;
    end if;
  end if;

  update public.users
    set study_subjects = v_new_subjects
  where id = v_user.id;

  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_sync_subjects(text, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_sync_subjects(text, jsonb, text)
  to service_role;

commit;

-- ============================================================================
-- ROLLBACK GUIDANCE (manual only — preserves all study_history/session data):
--   begin;
--   drop view if exists public.leaderboard_verified_view;
--   drop function if exists public.tb_study_sync_subjects(text, jsonb, text);
--   drop function if exists public.tb_study_reset_day(text, text, text);
--   drop function if exists public.tb_study_stop_session(text, uuid, text);
--   drop function if exists public.tb_study_heartbeat_session(text, uuid, text);
--   drop function if exists public.tb_study_start_session(text, text, text);
--   drop function if exists public._tb_refresh_user_study_snapshot(text, text);
--   drop function if exists public._tb_split_and_credit_study_interval(text, text, text, text, timestamptz, timestamptz, text);
--   drop function if exists public._tb_validate_timezone(text);
--   -- Re-apply 20261220000100 RPC definitions if reverting application code.
--   commit;
-- ============================================================================
