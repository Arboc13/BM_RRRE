-- Offline Club (OC75): extra bănuți for meeting up with people, a streak of days in a row with an
-- outing, and lower amounts for everything (an outing with 3 new people paid 100, now about 50).
--
--   met_up       +2 for every person you were with at a verified activity (both of you confirmed
--                with the code), old friends too, not only new people. first_meeting (once per
--                person ever) still stacks on top for someone new. At most 5 people count per
--                activity, and only activities that earned verified_activity (at most 3 a day),
--                so a big group or swapping codes all day is not a points farm.
--                ref "<activity id>:<person id>".
--   streak_day   one row per day (Bucharest time, the day the activity starts) with at least one
--                verified outing: +2 times the days in a row up to that day, at most +10
--                (day 1 +2, day 2 +4, ..., day 5 and after +10). ref "YYYY-MM-DD". The profile
--                counts the current streak from these refs (web/lib/points/logic.ts, streakDays).
--
--   New amounts (0014 had):  verified_activity 20 (30)   offline_week     10 (20)
--                            first_meeting      5 (10)   impression_received 5 (10)
--                            screen_time_drop  10 (15)
--   Rows already paid keep their amount: points are never taken back.
--
-- Values and labels mirror web/lib/points/rewards.ts.
--
-- Same rules as 0014: awarded only by the SECURITY DEFINER functions here, idempotent per
-- (user_id, reason, ref), never taken back. award_activity_points, award_screen_time_drops and
-- points_on_impression are replaced by their 0014 bodies with the new amounts (plus the two new
-- awards in award_activity_points), so the 0014 triggers and refresh_my_points pay them. Past
-- verified activities are backfilled at the end.

-- ---------------------------------------------------------------------------
-- point_events: the two new reasons. The amount rule from 0015 (only shop_purchase is negative)
-- stays as it is.
-- ---------------------------------------------------------------------------
alter table public.point_events drop constraint point_events_reason_check;
alter table public.point_events add constraint point_events_reason_check
  check (reason in ('verified_activity', 'first_meeting', 'impression_received',
                    'offline_week', 'screen_time_drop', 'shop_purchase',
                    'met_up', 'streak_day'));

-- ---------------------------------------------------------------------------
-- outing_streak: days in a row, ending on p_day, on which p_user confirmed with the code at a
-- verified activity. 0 if p_day itself has no such outing.
-- ---------------------------------------------------------------------------
create or replace function private.outing_streak(p_user uuid, p_day date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select distinct (a.starts_at at time zone 'Europe/Bucharest')::date as day
      from public.activity_participants ap
      join public.activities a on a.id = ap.activity_id
     where ap.user_id = p_user
       and ap.confirmed_at is not null
       and a.status = 'verified'
       and (a.starts_at at time zone 'Europe/Bucharest')::date <= p_day
  ), ranked as (
    -- Newest first: on an unbroken run, the n-th day back is exactly n days before p_day.
    select p_day - d.day as back, row_number() over (order by d.day desc) - 1 as idx
      from days d
  )
  select count(*)::integer from ranked r where r.back = r.idx;
$$;

-- ---------------------------------------------------------------------------
-- award_activity_points: the 0014 rules (verified activity, offline week, first meeting) with the
-- new amounts, then met_up and streak_day.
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

  -- +20 for the activity (0014: 30). At most 3 activities a day count, so two people cannot farm points
  -- by creating activities just to exchange codes.
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select ap.user_id, 'verified_activity', 20, p_activity::text, p_activity, ap.confirmed_at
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

  -- +10 for the first verified outing of that week (0014: 20).
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select ap.user_id, 'offline_week', 10, private.iso_week(v_day), p_activity, ap.confirmed_at
    from public.activity_participants ap
   where ap.activity_id = p_activity
     and ap.confirmed_at is not null
     and (p_user is null or ap.user_id = p_user)
  on conflict on constraint point_events_once do nothing;

  -- +5 for every person met for the first time (0014: 10; both confirmed, so both were there).
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select x.user_id, 'first_meeting', 5, y.user_id::text, p_activity,
         greatest(x.confirmed_at, y.confirmed_at)
    from public.activity_participants x
    join public.activity_participants y
      on y.activity_id = x.activity_id and y.user_id <> x.user_id
   where x.activity_id = p_activity
     and x.confirmed_at is not null
     and y.confirmed_at is not null
     and (p_user is null or p_user in (x.user_id, y.user_id))
  on conflict on constraint point_events_once do nothing;

  -- +2 for every person you met up with here, new or not (OC75). Only if this activity earned
  -- verified_activity for you (the 3-a-day cap above), and at most 5 people per activity: the
  -- ones already paid plus the new ones, in the order they confirmed.
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select c.user_id, 'met_up', 2, p_activity::text || ':' || c.other_id::text, p_activity, c.at
    from (
      select x.user_id, y.user_id as other_id, greatest(x.confirmed_at, y.confirmed_at) as at,
             row_number() over (partition by x.user_id
                                order by greatest(x.confirmed_at, y.confirmed_at), y.user_id) as n
        from public.activity_participants x
        join public.activity_participants y
          on y.activity_id = x.activity_id and y.user_id <> x.user_id
       where x.activity_id = p_activity
         and x.confirmed_at is not null
         and y.confirmed_at is not null
         and (p_user is null or p_user in (x.user_id, y.user_id))
         and exists (
           select 1 from public.point_events pe
            where pe.user_id = x.user_id
              and pe.reason = 'verified_activity'
              and pe.ref = p_activity::text
         )
         and not exists (
           select 1 from public.point_events pe
            where pe.user_id = x.user_id
              and pe.reason = 'met_up'
              and pe.ref = p_activity::text || ':' || y.user_id::text
         )
    ) c
   where c.n + (
           select count(*) from public.point_events pe
            where pe.user_id = c.user_id
              and pe.reason = 'met_up'
              and pe.activity_id = p_activity
         ) <= 5
  on conflict on constraint point_events_once do nothing;

  -- Streak: once per day with an outing, +2 for each day in a row up to this one, at most +10
  -- (OC75).
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  select ap.user_id, 'streak_day', least(2 * private.outing_streak(ap.user_id, v_day), 10),
         to_char(v_day::timestamp, 'YYYY-MM-DD'), p_activity, ap.confirmed_at
    from public.activity_participants ap
   where ap.activity_id = p_activity
     and ap.confirmed_at is not null
     and (p_user is null or ap.user_id = p_user)
  on conflict on constraint point_events_once do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- award_screen_time_drops: 0014 unchanged except the amount, +10 (0014: 15) for each of the last
-- 4 finished weeks with less phone time per day than the week before (4+ days of data in both).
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
  select p_user, 'screen_time_drop', 10, private.iso_week(w.week_start)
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

comment on function public.refresh_my_points() is
  'Awards +10 for each of the last 4 finished weeks with less phone time per day than the week '
  'before (at least 4 days of data in both). Idempotent. Returns how many weeks were new.';

-- ---------------------------------------------------------------------------
-- points_on_impression: 0014 unchanged except the amount, +5 (0014: 10) for the receiver. The
-- trigger from 0014 keeps calling it.
-- ---------------------------------------------------------------------------
create or replace function private.points_on_impression()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.point_events (user_id, reason, amount, ref, activity_id, created_at)
  values (new.to_user, 'impression_received', 5,
          new.activity_id::text || ':' || new.from_user::text, new.activity_id, new.created_at)
  on conflict on constraint point_events_once do nothing;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges. Same as 0014: the private helpers are not exposed; be explicit anyway.
-- ---------------------------------------------------------------------------
revoke all on function private.outing_streak(uuid, date)           from public, anon, authenticated;
revoke all on function private.award_activity_points(uuid, uuid)   from public, anon, authenticated;
revoke all on function private.award_screen_time_drops(uuid, date) from public, anon, authenticated;
revoke all on function private.points_on_impression()              from public, anon, authenticated;
grant execute on function private.outing_streak(uuid, date)           to service_role;
grant execute on function private.award_activity_points(uuid, uuid)   to service_role;
grant execute on function private.award_screen_time_drops(uuid, date) to service_role;

-- ---------------------------------------------------------------------------
-- One-off backfill: past verified activities, oldest first, so each day's streak is counted with
-- the days before it. Rewards that already exist are skipped (on conflict do nothing) and keep
-- their old amount; only the new met_up and streak_day rows are added, at the new amounts.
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
end;
$$;
