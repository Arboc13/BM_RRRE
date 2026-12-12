-- Offline Club (OC44 review fixes): daily suggestions that follow the feed rules.
--
-- Replaces the functions of 20261212000013_auto_suggestions.sql. The rules now mirror
-- web/lib/scoring/activity.ts:
--   * hide rules = activityHiddenReason: women only (viewer not F), full (people in without
--     the viewer >= max), too far (> 5 km), same gender (viewer has same_gender_only and
--     someone in has another gender), group too big (introvert, group with max > 4), plus a
--     participant blocked by / blocking the viewer (private.is_blocked_between, as join_activity).
--     "started" is covered by the join window: > 3 h away, or confirmed and not started.
--   * score = 0.40·O + 0.20·H + 0.15·D + 0.15·S + 0.10·M, with
--       O = share of the activity inside a habit window of its category on that weekday
--           (habits as lib/habits/detect.ts buildHabitProfile; no habits -> 0),
--       H = 1 one of the viewer's hobbies, 0.5 a related one, 0 otherwise (no hobbies -> 0),
--       D = 1 - km / 5 (0.5 when the activity has no place),
--       S = 1 when the format suits the style (both suit "middle"), 0.5 otherwise,
--       M = 0.5 confirmed, 1 one person missing, else joined / min (joined without the viewer);
--   * 5 a day split 1 la 1 / group by social style, the rest filled by score (buildDailyFeed).
-- Kept from 0013 (not in the TS): activities end by profiles.max_activity_hour, and the next
-- day's activities fill a short day (with a -1 sort penalty).
--
-- Only today is built (ensure_my_suggestions), and today is topped up: rank 1-5 rows whose
-- activity is no longer a valid candidate (full, cancelled, started, now hidden) are deleted
-- and the missing ranks refilled, unless the viewer joined that activity. Ranks 6-7 (the
-- challenge bonus, OC41) are never touched, and activities already suggested that day are
-- skipped. Concurrent calls are serialized per user and day by an advisory lock; inserts use
-- on conflict do nothing.
--
-- Checks: supabase/tests/oc44_checks.sql. Safe to run more than once in the SQL Editor.

-- ---------------------------------------------------------------------------
-- Habits of one user (lib/habits/detect.ts buildHabitProfile): with >= 3 days of phone data in
-- the last 14 days, 2-hour windows whose weekday average is > 45 min on >= 3 weekdays, best
-- first, at most 5 (OC43), two windows of one category at least 2 h apart; then questionnaire
-- windows (onboarding_answers.time_windows) for categories the phone did not find, up to 5 in all.
-- days: 0 = Monday ... 6 = Sunday. minutes: average in the window (phone only).
-- ---------------------------------------------------------------------------
drop function if exists private.user_habits(uuid);
create function private.user_habits(p_user uuid)
returns table (category text, days int[], from_hour int, to_hour int, minutes int)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_today date := (now() at time zone 'Europe/Bucharest')::date;
  v_cats  text[] := '{}';
  v_froms int[]  := '{}';
  v_n     int    := 0;
  c       record;
begin
  if (select count(distinct s.day) from public.screen_time_hourly s
       where s.user_id = p_user and s.day between v_today - 13 and v_today) >= 3 then
    for c in
      with st as (
        select s.day, s.hour::int as hour, greatest(0, least(60, s.minutes))::numeric as mins,
               case
                 when s.app_package in ('com.zhiliaoapp.musically', 'com.ss.android.ugc.trill') then 'short-video'
                 when s.app_package in ('com.instagram.android', 'com.facebook.katana', 'com.snapchat.android',
                                        'com.twitter.android', 'com.reddit.frontpage', 'com.whatsapp', 'com.discord') then 'social'
                 when s.app_package in ('com.google.android.youtube', 'com.netflix.mediaclient', 'com.disney.disneyplus',
                                        'com.hbo.hbonow', 'tv.twitch.android.app') then 'streaming'
                 when s.app_package in ('com.spotify.music', 'com.google.android.apps.youtube.music',
                                        'com.apple.android.music') then 'music'
                 when lower(s.app_category) in ('game', 'games') then 'games'
                 when lower(s.app_category) = 'social' then 'social'
                 when lower(s.app_category) in ('video', 'streaming') then 'streaming'
                 when lower(s.app_category) in ('audio', 'music') then 'music'
                 when lower(s.app_category) = 'short-video' then 'short-video'
               end as cat
          from public.screen_time_hourly s
         where s.user_id = p_user and s.day between v_today - 13 and v_today
      ),
      -- Average per category, weekday and hour over the user's observed span (up to 14 days),
      -- so new accounts with 3-7 days of data do not get their real averages halved.
      span as (
        select min(st.day) as earliest from st
      ),
      wd_counts as (
        select extract(isodow from d::date)::int - 1 as wd, count(*)::numeric as cnt
          from span sp, generate_series(sp.earliest, v_today, interval '1 day') as d
         group by 1
      ),
      grid as (
        select st.cat, extract(isodow from st.day)::int - 1 as wd, st.hour,
               sum(st.mins) / greatest(1, wc.cnt) as avg
          from st
          join wd_counts wc on wc.wd = extract(isodow from st.day)::int - 1
         where st.cat is not null
         group by st.cat, extract(isodow from st.day), st.hour, wc.cnt
      ),
      win as (
        select g.cat, f.h0, g.wd, sum(g.avg) as mins
          from grid g
          join generate_series(0, 22) as f(h0) on g.hour in (f.h0, f.h0 + 1)
         group by g.cat, f.h0, g.wd
      )
      select w.cat, w.h0, array_agg(w.wd order by w.wd) as wds,
             sum(w.mins) as weight, round(sum(w.mins) / count(*))::int as avg_minutes
        from win w
       where w.mins > 45
       group by w.cat, w.h0
      having count(*) >= 3
       order by weight desc, w.h0
    loop
      exit when v_n >= 5;
      continue when exists (
        select 1 from unnest(v_cats, v_froms) as p(cat, f)
         where p.cat = c.cat and c.h0 < p.f + 4 and p.f < c.h0 + 4);
      category := c.cat; days := c.wds; from_hour := c.h0; to_hour := c.h0 + 2;
      minutes := c.avg_minutes;
      return next;
      v_cats := v_cats || c.cat;
      v_froms := v_froms || c.h0;
      v_n := v_n + 1;
    end loop;
  end if;

  for c in
    select w.e ->> 'category' as cat, (w.e ->> 'from_hour')::int as f, (w.e ->> 'to_hour')::int as t,
           coalesce((select array_agg(distinct x.v::int - 1 order by x.v::int - 1)
                       from jsonb_array_elements_text(
                              case when jsonb_typeof(w.e -> 'days') = 'array' then w.e -> 'days' else '[]' end) x(v)
                      where x.v ~ '^[1-7]$'),
                    array[0, 1, 2, 3, 4, 5, 6]) as wds
      from public.onboarding_answers o
     cross join lateral jsonb_array_elements(o.time_windows) with ordinality as w(e, n)
     where o.user_id = p_user
       and jsonb_typeof(w.e) = 'object'
       and w.e ->> 'category' in ('games', 'social', 'short-video', 'streaming', 'music')
       and jsonb_typeof(w.e -> 'from_hour') = 'number' and w.e ->> 'from_hour' ~ '^[0-9]{1,2}$'
       and jsonb_typeof(w.e -> 'to_hour') = 'number' and w.e ->> 'to_hour' ~ '^[0-9]{1,2}$'
       and (w.e ->> 'to_hour')::int <= 24
       and (w.e ->> 'from_hour')::int < (w.e ->> 'to_hour')::int
     order by w.n
  loop
    exit when v_n >= 5;
    continue when c.cat = any (v_cats);
    category := c.cat; days := c.wds; from_hour := c.f; to_hour := c.t; minutes := null;
    return next;
    v_n := v_n + 1;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Activities one user may be suggested for p_day (that day or the next), after every hide
-- rule. Also decides which existing rank 1-5 rows are still valid.
-- joined = people in without the viewer.
-- ---------------------------------------------------------------------------
create or replace function private.suggestion_candidates(p_user uuid, p_day date)
returns table (id uuid, category text, format text, template_key text,
               min_participants int, max_participants int, local_start timestamp,
               duration_minutes int, joined int, km double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.category, a.format, a.template_key, a.min_participants::int, a.max_participants::int,
         l.local_start, a.duration_minutes::int, j.joined, d.km
    from public.profiles pr
    join public.activities a on a.is_generated and a.status in ('open', 'confirmed')
    left join public.places pl on pl.id = a.place_id
   cross join lateral (select a.starts_at at time zone 'Europe/Bucharest' as local_start) l
   cross join lateral (
     select count(*)::int as joined from public.activity_participants ap
      where ap.activity_id = a.id and ap.user_id <> p_user) j
   cross join lateral (
     select case when pl.id is null then null
                 else 6371 * 2 * asin(sqrt(least(1.0,
                        power(sin(radians(pl.lat - coalesce(pr.lat, 46.7712)) / 2), 2)
                        + cos(radians(coalesce(pr.lat, 46.7712))) * cos(radians(pl.lat))
                          * power(sin(radians(pl.lng - coalesce(pr.lng, 23.6236)) / 2), 2))))
            end as km) d
   where pr.id = p_user
     and not pr.suspended
     and l.local_start::date in (p_day, p_day + 1)
     and (a.starts_at > now() + interval '3 hours'
          or (a.status = 'confirmed' and a.starts_at > now()))
     and l.local_start + make_interval(mins => a.duration_minutes)
         <= l.local_start::date + make_interval(hours => pr.max_activity_hour)
     -- activityHiddenReason, in its order.
     and (not a.women_only or pr.gender is not distinct from 'F')                 -- women_only
     and j.joined < a.max_participants                                             -- full
     and (d.km is null or d.km <= 5)                                               -- too_far
     and not exists (                                                              -- same_gender (either side)
           select 1 from public.activity_participants ap
             join public.profiles op on op.id = ap.user_id
            where ap.activity_id = a.id and ap.user_id <> p_user
              and (pr.same_gender_only or op.same_gender_only)
              and op.gender is distinct from pr.gender)
     and not (pr.social_style = 'introvert' and a.format = 'group'                 -- group_too_big
              and a.max_participants > 4)
     and not exists (                                                              -- blocked
           select 1 from public.activity_participants ap
            where ap.activity_id = a.id and private.is_blocked_between(ap.user_id, p_user));
$$;

-- ---------------------------------------------------------------------------
-- Fills ranks 1-5 of one user for the days in [p_from, p_from + p_days): keeps valid rows,
-- deletes stale ones, refills the missing ranks. Returns how many days got new rows.
-- ---------------------------------------------------------------------------
create or replace function private.build_suggestions(p_user uuid, p_from date, p_days int)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_style  text;
  v_q1     int;
  v_have1  int;
  v_haveg  int;
  v_need   int;
  v_day    date;
  v_filled int := 0;
  d        int;
begin
  select pr.social_style into v_style
    from public.profiles pr
   where pr.id = p_user and not pr.suspended;
  if not found then
    return 0;
  end if;
  v_q1 := case v_style when 'introvert' then 3 when 'extrovert' then 1 else 2 end;

  for d in 0 .. p_days - 1 loop
    v_day := p_from + d;

    -- Cheap exit: 5 valid rows already (valid = still a candidate, or joined and not cancelled).
    continue when (
      select count(*) from public.activity_suggestions s
       where s.user_id = p_user and s.day = v_day and s.rank <= 5
         and (s.activity_id in (select c.id from private.suggestion_candidates(p_user, v_day) c)
              or exists (select 1 from public.activity_participants ap
                           join public.activities a on a.id = ap.activity_id
                          where ap.activity_id = s.activity_id and ap.user_id = p_user
                            and a.status <> 'cancelled'))
    ) >= 5;

    perform pg_advisory_xact_lock(hashtextextended('oc44:' || p_user::text || ':' || v_day::text, 0));

    delete from public.activity_suggestions s
     where s.user_id = p_user and s.day = v_day and s.rank <= 5
       and s.activity_id not in (select c.id from private.suggestion_candidates(p_user, v_day) c)
       and not exists (select 1 from public.activity_participants ap
                         join public.activities a on a.id = ap.activity_id
                        where ap.activity_id = s.activity_id and ap.user_id = p_user
                          and a.status <> 'cancelled');

    select count(*) filter (where a.format = 'one_on_one'), count(*) filter (where a.format <> 'one_on_one')
      into v_have1, v_haveg
      from public.activity_suggestions s
      join public.activities a on a.id = s.activity_id
     where s.user_id = p_user and s.day = v_day and s.rank <= 5;
    v_need := 5 - v_have1 - v_haveg;
    continue when v_need <= 0;

    insert into public.activity_suggestions (user_id, day, rank, activity_id, score, reason)
    with habits as materialized (
      select * from private.user_habits(p_user)
    ),
    hob as (
      select hb.slug from public.user_hobbies uh join public.hobbies hb on hb.id = uh.hobby_id
       where uh.user_id = p_user
    ),
    -- DEFAULT_RELATED_HOBBIES with the slugs of the hobbies table (the others have no slug).
    related(slug, rel) as (values ('board_games', 'sah'), ('sah', 'board_games')),
    cand as (
      select c.*,
             extract(isodow from c.local_start)::int - 1 as wd,
             (extract(hour from c.local_start) * 60 + extract(minute from c.local_start))::int as start_min,
             (c.local_start::date = v_day) as same_day
        from private.suggestion_candidates(p_user, v_day) c
       where not exists (select 1 from public.activity_suggestions sx
                          where sx.user_id = p_user and sx.day = v_day and sx.activity_id = c.id)
         and not exists (select 1 from public.activity_participants ap
                          where ap.activity_id = c.id and ap.user_id = p_user)
    ),
    scored as (
      select c.*,
             h.category as habit_category, h.from_hour as habit_from, h.to_hour as habit_to,
             h.minutes as habit_minutes, coalesce(h.overlap, 0) > 0 as in_window,
             (  0.40 * least(1, greatest(0, coalesce(h.overlap, 0))::numeric / c.duration_minutes)
              + 0.20 * (case when exists (select 1 from private.hobby_template_map() m join hob on hob.slug = m.slug
                                           where m.template_key = c.template_key) then 1
                             when exists (select 1 from private.hobby_template_map() m
                                            join related r on r.rel = m.slug join hob on hob.slug = r.slug
                                           where m.template_key = c.template_key) then 0.5
                             else 0 end)
              + 0.15 * (case when c.km is null then 0.5 else greatest(0, 1 - c.km / 5) end)::numeric
              + 0.15 * (case when v_style = 'middle' then 1
                             when (v_style = 'introvert') = (c.format = 'one_on_one') then 1
                             else 0.5 end)
              + 0.10 * (case when c.min_participants - c.joined <= 0 then 0.5
                             when c.min_participants - c.joined = 1 then 1
                             else c.joined::numeric / c.min_participants end)
             )::numeric as score
        from cand c
        -- The habit of that category that covers the activity best (overlap only on its weekdays).
        left join lateral (
          select hh.category, hh.from_hour, hh.to_hour, hh.minutes,
                 case when c.wd = any (hh.days)
                      then greatest(0, least(c.start_min + c.duration_minutes, hh.to_hour * 60)
                                       - greatest(c.start_min, hh.from_hour * 60))
                      else 0 end as overlap
            from habits hh
           where hh.category = c.category
           order by overlap desc, hh.from_hour
           limit 1
        ) h on true
    ),
    ranked as (
      select s.*,
             s.score - case when s.same_day then 0 else 1 end as sort_key,
             row_number() over (partition by s.format
                                order by s.score - case when s.same_day then 0 else 1 end desc, s.id) as rn_fmt
        from scored s
    ),
    -- Format quota first (what the kept rows don't cover yet), then the best of the rest.
    picks as (
      select r.*,
             row_number() over (
               order by ((r.format = 'one_on_one' and r.rn_fmt <= greatest(0, v_q1 - v_have1))
                         or (r.format <> 'one_on_one' and r.rn_fmt <= greatest(0, 5 - v_q1 - v_haveg))) desc,
                        r.sort_key desc, r.id) as pick_no
        from ranked r
    ),
    final as (
      select p.*, row_number() over (order by p.sort_key desc, p.id) as k
        from picks p where p.pick_no <= v_need
    ),
    free_rank as (
      select r::smallint as rank, row_number() over (order by r) as k
        from generate_series(1, 5) r
       where not exists (select 1 from public.activity_suggestions s
                          where s.user_id = p_user and s.day = v_day and s.rank = r)
    )
    select p_user,
           v_day,
           fr.rank,
           f.id,
           round(f.score, 4),
           jsonb_strip_nulls(jsonb_build_object(
             'habit',         f.category,
             'habit_minutes', f.habit_minutes,
             -- Habit window only when the user really has that habit.
             'from_hour',     f.habit_from,
             'to_hour',       f.habit_to,
             'km',            round(f.km::numeric, 1),
             'note',
               case
                 when not exists (select 1 from habits) then 'Ales după program și distanță, până avem date de pe telefon.'
                 when f.in_window then
                   case f.category
                     when 'games'       then 'Joci des pe telefon la ora asta. Aici joci cu oameni reali.'
                     when 'short-video' then 'În loc de scroll pe clipuri scurte, ceva ce chiar trăiești.'
                     when 'social'      then 'O conversație față în față în loc de feed.'
                     when 'streaming'   then 'Un film văzut împreună, cu o discuție după.'
                     when 'music'       then 'Muzică live în loc de playlist în căști.'
                     else 'Se potrivește cu obiceiul tău.'
                   end
                 when f.habit_category is not null then 'Același tip de obicei, la altă oră decât de obicei.'
                 else 'Nu e obiceiul tău principal, dar se potrivește cu programul tău.'
               end
               || case when f.min_participants - f.joined = 1
                       then ' Mai lipsește un singur om ca să fie confirmată.' else '' end
           ))
      from final f
      join free_rank fr on fr.k = f.k
    on conflict do nothing;
    if found then
      v_filled := v_filled + 1;
    end if;
  end loop;
  return v_filled;
end;
$$;

-- Called by the feed: builds / tops up today for the signed-in user.
create or replace function public.ensure_my_suggestions()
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
  return private.build_suggestions(v_user, (now() at time zone 'Europe/Bucharest')::date, 1);
end;
$$;

revoke all on function private.user_habits(uuid)                  from public, anon, authenticated;
revoke all on function private.suggestion_candidates(uuid, date)  from public, anon, authenticated;
revoke all on function private.build_suggestions(uuid, date, int) from public, anon, authenticated;
grant execute on function private.build_suggestions(uuid, date, int) to service_role;

revoke all on function public.ensure_my_suggestions() from public, anon;
grant execute on function public.ensure_my_suggestions() to authenticated;

-- 0013 froze 7 days with the old rules. Future ranks 1-5 are dropped (built on their day);
-- today is checked again for everyone. Ranks 6-7 stay.
delete from public.activity_suggestions
 where rank <= 5 and day > (now() at time zone 'Europe/Bucharest')::date;

do $$
begin
  perform private.build_suggestions(p.id, (now() at time zone 'Europe/Bucharest')::date, 1)
     from public.profiles p;
end;
$$;
