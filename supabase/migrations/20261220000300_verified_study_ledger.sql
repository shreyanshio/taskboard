-- ============================================================================
-- TASKBOARD — Isolated Verified Study Ledger & Safe Personal-History Projection
-- Local-only migration: 20261220000300_verified_study_ledger.sql
--
-- PREREQUISITES:
--   20261220000100_security_hardening_study_integrity.sql
--   20261220000200_study_accounting_public_leaderboard.sql
--
-- WHY THIS MIGRATION EXISTS:
--   The previous daily-credit routine could change an existing legacy row's
--   source to server_verified after merging new seconds into it. That could
--   attribute old, unverified seconds to the public leaderboard.
--
--   This migration snapshots all current personal history as legacy baseline,
--   creates a separate server-only verified ledger, and moves public rankings
--   to that isolated ledger. Existing history totals and subject records remain
--   available to the user; existing leaderboard scores are deliberately not
--   grandfathered because their verified/unverified composition is unknowable.
--
-- SAFE DEPLOYMENT:
--   Apply after 001 and 002, before deploying application code that reads the
--   verified ledger. This migration is transactional and preserves existing
--   study_history rows and values.
-- ============================================================================

begin;

-- 1. Snapshot every existing history row before changing provenance.
create table if not exists public.study_history_legacy_archive as
select user_id, date, subjects, total_secs, source, updated_at
from public.study_history
where false;

alter table public.study_history_legacy_archive
  add column if not exists archived_at timestamptz not null default pg_catalog.now();

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conrelid = 'public.study_history_legacy_archive'::regclass
      and contype = 'p'
  ) then
    alter table public.study_history_legacy_archive
      add constraint study_history_legacy_archive_pkey primary key (user_id, date);
  end if;
end
$$;

insert into public.study_history_legacy_archive (
  user_id, date, subjects, total_secs, source, updated_at
)
select user_id, date, subjects, total_secs, source, updated_at
from public.study_history
on conflict (user_id, date) do nothing;

-- Existing source labels cannot prove which seconds were verified.
-- Preserve every value as legacy baseline and never promote it to verified.
update public.study_history
set source = 'legacy_unverified'
where source is distinct from 'legacy_unverified';

alter table public.study_history_legacy_archive enable row level security;
revoke all on public.study_history_legacy_archive from public, anon, authenticated, service_role;

-- 2. Create a separate authoritative ledger. No old or mixed rows are copied.
create table if not exists public.study_history_verified as
select user_id, date, subjects, total_secs, updated_at
from public.study_history
where false;

alter table public.study_history_verified
  alter column user_id set not null,
  alter column date set not null,
  alter column subjects set default '{}'::jsonb,
  alter column subjects set not null,
  alter column total_secs set default 0,
  alter column total_secs set not null,
  alter column updated_at set default pg_catalog.now(),
  alter column updated_at set not null;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.study_history_verified'::regclass
      and contype = 'p'
  ) then
    alter table public.study_history_verified
      add constraint study_history_verified_pkey primary key (user_id, date);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.study_history_verified'::regclass
      and conname = 'study_history_verified_user_fk'
  ) then
    alter table public.study_history_verified
      add constraint study_history_verified_user_fk
      foreign key (user_id) references public.users(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.study_history_verified'::regclass
      and conname = 'study_history_verified_total_check'
  ) then
    alter table public.study_history_verified
      add constraint study_history_verified_total_check
      check (total_secs between 0 and 86400);
  end if;
end
$$;

create index if not exists idx_study_history_verified_date_total
  on public.study_history_verified (date, total_secs desc);

alter table public.study_history_verified enable row level security;
revoke all on public.study_history_verified from public, anon, authenticated;
grant select on public.study_history_verified to service_role;

-- 3. Rebuild the all-time public leaderboard exclusively from the new ledger.
create or replace view public.leaderboard_verified_view as
select
  u.id,
  u.name,
  u.avatar_url,
  coalesce(sum(greatest(0, sh.total_secs)), 0)::bigint as total_study_seconds,
  u.xp_total,
  u.current_level
from public.users u
join public.study_history_verified sh
  on sh.user_id = u.id
where nullif(pg_catalog.btrim(coalesce(u.name, '')), '') is not null
group by u.id, u.name, u.avatar_url, u.xp_total, u.current_level
having coalesce(sum(greatest(0, sh.total_secs)), 0) > 0;

revoke all on public.leaderboard_verified_view from public, anon, authenticated;
grant select on public.leaderboard_verified_view to service_role;

-- 4. Internal projection: preserve legacy personal history and add verified
--    seconds without ever mixing the two provenance sources in the ledger.
create or replace function public._tb_rebuild_study_history_projection(
  p_user_id text,
  p_study_date text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_legacy public.study_history_legacy_archive%rowtype;
  v_verified public.study_history_verified%rowtype;
  v_legacy_found boolean := false;
  v_verified_found boolean := false;
  v_owner_id public.users.id%type;
  v_map jsonb := '{}'::jsonb;
  v_legacy_subject jsonb;
  v_verified_subject jsonb;
  v_kv record;
  v_legacy_secs integer;
  v_verified_secs integer;
  v_combined_secs integer;
  v_legacy_total integer := 0;
  v_verified_total integer := 0;
  v_combined_total integer := 0;
  v_source text := 'server_verified';
begin
  select * into v_legacy
  from public.study_history_legacy_archive
  where user_id::text = p_user_id
    and date = p_study_date;
  v_legacy_found := found;

  select * into v_verified
  from public.study_history_verified
  where user_id::text = p_user_id
    and date = p_study_date;
  v_verified_found := found;

  if not v_legacy_found and not v_verified_found then
    delete from public.study_history
    where user_id::text = p_user_id
      and date = p_study_date;
    return;
  end if;

  if v_legacy_found then
    v_owner_id := v_legacy.user_id;
    v_map := coalesce(v_legacy.subjects, '{}'::jsonb);
    v_legacy_total := greatest(0, coalesce(v_legacy.total_secs, 0));
    v_source := 'legacy_unverified';
  end if;

  if v_verified_found then
    v_owner_id := v_verified.user_id;
    v_verified_total := greatest(0, coalesce(v_verified.total_secs, 0));

    for v_kv in
      select key, value
      from pg_catalog.jsonb_each(coalesce(v_verified.subjects, '{}'::jsonb))
    loop
      v_legacy_subject := v_map -> v_kv.key;
      v_verified_subject := v_kv.value;

      v_legacy_secs := greatest(
        0,
        coalesce((v_legacy_subject ->> 'secs')::integer, 0)
      );
      v_verified_secs := greatest(
        0,
        coalesce((v_verified_subject ->> 'secs')::integer, 0)
      );
      v_combined_secs := least(
        2147483647::bigint,
        v_legacy_secs::bigint + v_verified_secs::bigint
      )::integer;

      v_map := v_map || pg_catalog.jsonb_build_object(
        v_kv.key,
        pg_catalog.jsonb_build_object(
          'name',
          coalesce(
            nullif(pg_catalog.btrim(v_verified_subject ->> 'name'), ''),
            nullif(pg_catalog.btrim(v_legacy_subject ->> 'name'), ''),
            'Subject'
          ),
          'color',
          coalesce(
            nullif(pg_catalog.btrim(v_verified_subject ->> 'color'), ''),
            nullif(pg_catalog.btrim(v_legacy_subject ->> 'color'), ''),
            '#D6F25A'
          ),
          'secs', v_combined_secs
        )
      );
    end loop;
  end if;

  v_combined_total := least(
    2147483647::bigint,
    v_legacy_total::bigint + v_verified_total::bigint
  )::integer;

  insert into public.study_history (
    user_id, date, subjects, total_secs, updated_at, source
  )
  values (
    v_owner_id, p_study_date, v_map, v_combined_total, pg_catalog.now(), v_source
  )
  on conflict (user_id, date) do update
    set subjects = excluded.subjects,
        total_secs = excluded.total_secs,
        updated_at = pg_catalog.now(),
        source = excluded.source;
end;
$$;

revoke all on function public._tb_rebuild_study_history_projection(text, text)
  from public, anon, authenticated, service_role;

-- 5. Replace interval crediting. The daily cap is measured against verified
--    seconds only; legacy values cannot inflate or block verified time.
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
  v_user public.users%rowtype;
  v_cursor timestamptz := p_start_ts;
  v_end timestamptz := p_end_ts;
  v_remaining_session_cap integer := 43200;
  v_total_credited integer := 0;
  v_next_midnight timestamptz;
  v_slice_end timestamptz;
  v_slice_secs integer;
  v_day_key text;
  v_hist public.study_history_verified%rowtype;
  v_subjects_map jsonb;
  v_existing_total integer;
  v_existing_subject jsonb;
  v_existing_subject_secs integer;
  v_applied integer;
  v_new_total integer;
  v_safe_name text := left(coalesce(nullif(pg_catalog.btrim(p_subject_name), ''), 'Subject'), 80);
  v_safe_color text := coalesce(nullif(pg_catalog.btrim(p_subject_color), ''), '#D6F25A');
begin
  if p_start_ts is null or p_end_ts is null or p_end_ts <= p_start_ts then
    return 0;
  end if;

  select * into v_user
  from public.users
  where id::text = p_user_id
  for update;

  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  if v_end - v_cursor > pg_catalog.make_interval(secs => v_remaining_session_cap) then
    v_cursor := v_end - pg_catalog.make_interval(secs => v_remaining_session_cap);
  end if;

  while v_cursor < v_end and v_remaining_session_cap > 0 loop
    v_day_key := pg_catalog.to_char(v_cursor at time zone v_tz, 'YYYY-MM-DD');
    v_next_midnight :=
      (pg_catalog.date_trunc('day', v_cursor at time zone v_tz) + interval '1 day')
      at time zone v_tz;
    v_slice_end := least(v_end, v_next_midnight);
    v_slice_secs := least(
      v_remaining_session_cap,
      greatest(0, floor(extract(epoch from (v_slice_end - v_cursor)))::integer)
    );

    if v_slice_secs > 0 then
      select * into v_hist
      from public.study_history_verified
      where user_id = v_user.id
        and date = v_day_key
      for update;

      if found then
        v_subjects_map := coalesce(v_hist.subjects, '{}'::jsonb);
        v_existing_total := greatest(0, coalesce(v_hist.total_secs, 0));
      else
        v_subjects_map := '{}'::jsonb;
        v_existing_total := 0;
      end if;

      v_applied := greatest(0, least(v_slice_secs, 86400 - v_existing_total));

      if v_applied > 0 then
        v_existing_subject := v_subjects_map -> p_subject_id;
        v_existing_subject_secs := greatest(
          0,
          coalesce((v_existing_subject ->> 'secs')::integer, 0)
        );

        v_subjects_map := v_subjects_map || pg_catalog.jsonb_build_object(
          p_subject_id,
          pg_catalog.jsonb_build_object(
            'name', v_safe_name,
            'color', v_safe_color,
            'secs', least(86400, v_existing_subject_secs + v_applied)
          )
        );
        v_new_total := least(86400, v_existing_total + v_applied);

        insert into public.study_history_verified (
          user_id, date, subjects, total_secs, updated_at
        )
        values (
          v_user.id, v_day_key, v_subjects_map, v_new_total, pg_catalog.now()
        )
        on conflict (user_id, date) do update
          set subjects = excluded.subjects,
              total_secs = excluded.total_secs,
              updated_at = pg_catalog.now();

        perform public._tb_rebuild_study_history_projection(p_user_id, v_day_key);
        v_total_credited := v_total_credited + v_applied;
      end if;

      v_remaining_session_cap := v_remaining_session_cap - v_slice_secs;
    end if;

    v_cursor := v_slice_end;
  end loop;

  return v_total_credited;
end;
$$;

revoke all on function public._tb_split_and_credit_study_interval(
  text, text, text, text, timestamptz, timestamptz, text
) from public, anon, authenticated, service_role;

-- 6. Reset only the verified ledger. The archived legacy baseline remains
--    visible in personal history and is never counted in public rankings.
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
  v_hist public.study_history_verified%rowtype;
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

  update public.study_sessions
  set status = 'reset',
      ended_at = v_now,
      last_heartbeat_at = v_now
  where user_id = v_user.id
    and status = 'active'
    and (p_subject_id is null or subject_id = p_subject_id);

  select * into v_hist
  from public.study_history_verified
  where user_id = v_user.id
    and date = v_today
  for update;

  if found then
    if p_subject_id is null then
      delete from public.study_history_verified
      where user_id = v_user.id
        and date = v_today;
    else
      for v_kv in
        select key, value
        from pg_catalog.jsonb_each(coalesce(v_hist.subjects, '{}'::jsonb))
      loop
        if v_kv.key <> p_subject_id then
          v_new_map := v_new_map || pg_catalog.jsonb_build_object(v_kv.key, v_kv.value);
          v_new_total := v_new_total + greatest(
            0,
            coalesce((v_kv.value ->> 'secs')::integer, 0)
          );
        end if;
      end loop;

      if v_new_total <= 0 then
        delete from public.study_history_verified
        where user_id = v_user.id
          and date = v_today;
      else
        update public.study_history_verified
        set subjects = v_new_map,
            total_secs = least(86400, v_new_total),
            updated_at = v_now
        where user_id = v_user.id
          and date = v_today;
      end if;
    end if;
  end if;

  perform public._tb_rebuild_study_history_projection(p_user_id, v_today);
  return public._tb_refresh_user_study_snapshot(p_user_id, v_tz);
end;
$$;

revoke all on function public.tb_study_reset_day(text, text, text)
  from public, anon, authenticated;
grant execute on function public.tb_study_reset_day(text, text, text)
  to service_role;

commit;

-- ============================================================================
-- POST-MIGRATION VERIFICATION (run in Supabase SQL Editor):
--
-- select count(*) as preserved_legacy_rows
-- from public.study_history_legacy_archive;
-- select count(*) as verified_rows
-- from public.study_history_verified;
-- select table_name, grantee, privilege_type
-- from information_schema.role_table_grants
-- where table_schema = 'public'
--   and table_name = 'study_history_verified';
--
-- Existing personal history is preserved; verified leaderboard starts fresh.
-- ============================================================================