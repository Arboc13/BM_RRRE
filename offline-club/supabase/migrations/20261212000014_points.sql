-- Offline Club (OC49): points ("bănuți") earned only from what you do offline.
--
--   point_events                    one row per award; the balance is the sum of amount
--   private.award_activity_points   verified activity +30 (max 3 a day), first verified outing of
--                                   the week +20, +10 for every person met for the first time
--   points_on_* triggers            award when an activity becomes verified, when a participant
--                                   confirms with the code later, and when an impression arrives
--   private.award_screen_time_drops +15 for a finished week with less phone time per day than the
--                                   week before
--   refresh_my_points()             RPC the profile calls; it only looks at finished weeks of
--                                   phone data, so opening the app earns nothing by itself
--   backfill                        awards past verified activities and impressions once (end)
--
-- Values and labels mirror web/lib/points/rewards.ts (model: lib/demo2/hamster.ts, OC29).
--
-- Every award is idempotent: (user_id, reason, ref) is unique and every insert is
-- "on conflict do nothing", so a trigger firing twice, the backfill and repeated refreshes never
-- pay twice. Points are never taken back.
--
-- Users can only read their own rows. Nothing is granted for insert, update or delete: rows are
-- written only by the SECURITY DEFINER functions below (owned by postgres, which bypasses RLS).
--
-- Independent of 0012 (OC43, trust rules): different table, different trigger names. Both sets of
-- triggers fire on the same events and do not touch each other's tables.

-- ---------------------------------------------------------------------------
-- point_events
-- ---------------------------------------------------------------------------
create table public.point_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  reason      text not null
                constraint point_events_reason_check
                check (reason in ('verified_activity', 'first_meeting', 'impression_received',
                                  'offline_week', 'screen_time_drop')),
  amount      integer not null constraint point_events_amount_check check (amount > 0),
  -- What earned it. Unique per user and reason:
  --   verified_activity    activity id
  --   first_meeting        the other person's id (once per person, ever)
  --   impression_received  "<activity id>:<from user id>" (deleting and re-adding pays nothing)
  --   offline_week         ISO week, e.g. "2026-W50" (Monday to Sunday, Bucharest time)
  --   screen_time_drop     ISO week that had less phone time than the one before
  ref         text not null check (char_length(ref) between 1 and 80),
  -- Where it happened, for the history on the profile (null for screen time).
  activity_id uuid references public.activities (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint point_events_once unique (user_id, reason, ref)
);

comment on table public.point_events is
  'Points (bănuți) earned offline. Balance = sum(amount). Private: only the owner reads them.';

alter table public.point_events enable row level security;
create policy point_events_select_own on public.point_events
  for select to authenticated using (user_id = (select auth.uid()));

-- Explicit, in case the project still has default privileges on public (TRUNCATE skips RLS).
revoke all on public.point_events from anon, authenticated;
grant select on public.point_events to authenticated;
grant all on public.point_events to service_role;

-- Week key used in refs: ISO year and week of a calendar day.
create or replace function private.iso_week(p_day date)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_day::timestamp, 'IYYY-"W"IW');
$$;

-- ---------------------------------------------------------------------------
-- award_activity_points: everything a verified activity earns. With p_user, only the awards that
-- involve that participant (used when someone confirms after the activity was already verified).
-- Only participants who confirmed with a code count: they were actually there.
-- ---------------------------------------------------------------------------
create or replace function private.award_activity_points(p_activity uuid, p_user uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day date;
begin
  select (a.starts_at at time zone 'Europe/Bucharest')::date
    into v_day
    from public.activities a
   where a.id = p_activity and a.status = 'verified';
  if v_day is null then
    return;
  end if;

  -- +30 for the activity. At most 3 activities a day count, so two people cannot farm points
  -- by creating activities just to exchange codes.
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select ap.user_id, 'verified_activity', 30, p_activity::text, p_activity, ap.confirmed_at
    from public.activity_participants ap
   where ap.activity_id = p_activity
     and ap.confirmed_at is not null
     and (p_user is null or ap.user_id = p_user)
     and (
       select count(*)
         from public.point_events pe
         join public.activities a2 on a2.id = pe.activity_id
        where pe.user_id = ap.user_id
          and pe.reason = 'verified_activity'
          and (a2.starts_at at time zone 'Europe/Bucharest')::date = v_day
     ) < 3
  on conflict on constraint point_events_once do nothing;

  -- +20 for the first verified outing of that week.
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select ap.user_id, 'offline_week', 20, private.iso_week(v_day), p_activity, ap.confirmed_at
    from public.activity_participants ap
   where ap.activity_id = p_activity
     and ap.confirmed_at is not null
     and (p_user is null or ap.user_id = p_user)
  on conflict on constraint point_events_once do nothing;

  -- +10 for every person met for the first time (both confirmed, so both were there).
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select x.user_id, 'first_meeting', 10, y.user_id::text, p_activity,
         greatest(x.confirmed_at, y.confirmed_at)
    from public.activity_participants x
    join public.activity_participants y
      on y.activity_id = x.activity_id and y.user_id <> x.user_id
   where x.activity_id = p_activity
     and x.confirmed_at is not null
     and y.confirmed_at is not null
     and (p_user is null or p_user in (x.user_id, y.user_id))
  on conflict on constraint point_events_once do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- award_screen_time_drops: +15 for each of the last 4 finished weeks (Monday to Sunday) whose
-- average phone minutes per day are lower than the week before. Both weeks need data on at
-- least 4 days, so a phone that was off or not syncing does not count as "less screen time".
-- Returns how many weeks were newly awarded.
-- ---------------------------------------------------------------------------
create or replace function private.award_screen_time_drops(p_user uuid, p_today date)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_this_week date := date_trunc('week', p_today::timestamp)::date;
  v_count     integer;
begin
  with days as (
    select st.day, sum(st.minutes) as minutes
      from public.screen_time_hourly st
     where st.user_id = p_user
       and st.day >= v_this_week - 35
       and st.day < v_this_week
     group by st.day
  ), weeks as (
    select date_trunc('week', d.day::timestamp)::date as week_start,
           count(*) as days,
           sum(d.minutes)::numeric / count(*) as per_day
      from days d
     group by 1
  )
  insert into public.point_events (user_id, reason, amount, ref)
  select p_user, 'screen_time_drop', 15, private.iso_week(w.week_start)
    from weeks w
    join weeks prev on prev.week_start = w.week_start - 7
   where w.week_start >= v_this_week - 28
     and w.days >= 4
     and prev.days >= 4
     and w.per_day < prev.per_day
  on conflict on constraint point_events_once do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- refresh_my_points: the signed-in user's screen-time weeks. Everything else is awarded by the
-- triggers below as it happens. Returns how many weeks were newly awarded.
-- ---------------------------------------------------------------------------
create or replace function public.refresh_my_points()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return private.award_screen_time_drops(v_user, (now() at time zone 'Europe/Bucharest')::date);
end;
$$;

comment on function public.refresh_my_points() is
  'Awards +15 for each of the last 4 finished weeks with less phone time per day than the week '
  'before (at least 4 days of data in both). Idempotent. Returns how many weeks were new.';

-- ---------------------------------------------------------------------------
-- Triggers. AFTER, row level, SECURITY DEFINER with an empty search_path.
-- ---------------------------------------------------------------------------

-- activities: becoming verified (confirm_activity_code), or inserted verified (seed data).
create or replace function private.points_on_activity_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.award_activity_points(new.id, null);
  return null;
end;
$$;

drop trigger if exists points_on_activity_verified on public.activities;
create trigger points_on_activity_verified
  after insert or update of status on public.activities
  for each row
  when (new.status = 'verified')
  execute function private.points_on_activity_verified();

-- activity_participants: someone confirms with a code (or is inserted confirmed, seed data).
-- Before the activity is verified this does nothing; the activity trigger pays everyone then.
create or replace function private.points_on_participant_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.award_activity_points(new.activity_id, new.user_id);
  return null;
end;
$$;

drop trigger if exists points_on_participant_confirmed on public.activity_participants;
create trigger points_on_participant_confirmed
  after insert or update of confirmed_at on public.activity_participants
  for each row
  when (new.confirmed_at is not null)
  execute function private.points_on_participant_confirmed();

-- impressions: every impression is positive by design (0002); +10 for the receiver.
create or replace function private.points_on_impression()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  values (new.to_user, 'impression_received', 10,
          new.activity_id::text || ':' || new.from_user::text, new.activity_id, new.created_at)
  on conflict on constraint point_events_once do nothing;
  return null;
end;
$$;

drop trigger if exists points_on_impression on public.impressions;
create trigger points_on_impression
  after insert on public.impressions
  for each row execute function private.points_on_impression();

-- ---------------------------------------------------------------------------
-- Privileges. The private helpers are not exposed through the Data API; be explicit anyway.
-- ---------------------------------------------------------------------------
revoke all on function private.iso_week(date)                        from public, anon, authenticated;
revoke all on function private.award_activity_points(uuid, uuid)     from public, anon, authenticated;
revoke all on function private.award_screen_time_drops(uuid, date)   from public, anon, authenticated;
revoke all on function private.points_on_activity_verified()         from public, anon, authenticated;
revoke all on function private.points_on_participant_confirmed()     from public, anon, authenticated;
revoke all on function private.points_on_impression()                from public, anon, authenticated;
grant execute on function private.award_activity_points(uuid, uuid)   to service_role;
grant execute on function private.award_screen_time_drops(uuid, date) to service_role;

revoke all on function public.refresh_my_points() from public, anon;
grant execute on function public.refresh_my_points() to authenticated;

-- ---------------------------------------------------------------------------
-- One-off backfill: verified activities (oldest first, so "first meeting" lands on the first
-- one) and impressions that existed before this migration.
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select a.id from public.activities a where a.status = 'verified' order by a.starts_at, a.id
  loop
    perform private.award_activity_points(r.id, null);
  end loop;

  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select i.to_user, 'impression_received', 10,
         i.activity_id::text || ':' || i.from_user::text, i.activity_id, i.created_at
    from public.impressions i
  on conflict on constraint point_events_once do nothing;
end;
$$;
