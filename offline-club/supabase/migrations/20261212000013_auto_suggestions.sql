-- Offline Club (OC44): daily suggestions created on demand for every account.
--
-- Until now activity_suggestions were filled only by seed_v2.sql, for the profiles that
-- existed when it ran, so a new account (Darius) had an empty feed. The feed now calls
-- public.ensure_my_suggestions(), which fills the missing days (today + 6) for the caller
-- with the same rules as seed_v2.sql section 6 (score 0.40·O + 0.20·H + 0.15·D + 0.15·S +
-- 0.10·M, 1 la 1 / group mix by social style, max hour, women only, free seats).
-- Days that already have suggestions are left alone (bonus ranks 6-7 from the challenge too).
--
-- Activities themselves still come from seed_v2.sql (or the generator, OC26).
-- Safe to run more than once in the Supabase SQL Editor (no temp tables).

-- Habits of one user: best 2-hour window per category from the last 14 days of phone data
-- (>= 30 min/day), else the onboarding questionnaire. Same as seed_v2.sql section 5.
create or replace function private.user_habits(p_user uuid)
returns table (user_id uuid, category text, from_hour int, to_hour int, minutes int)
language sql
stable
security definer
set search_path = ''
as $$
with st as (
  select s.user_id, s.day, s.hour, s.minutes,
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
         end as category
    from public.screen_time_hourly s
   where s.user_id = p_user
     and s.day >= (now() at time zone 'Europe/Bucharest')::date - 14
),
nd as (
  select st.user_id, count(distinct st.day)::numeric as days from st group by st.user_id
),
ht as (
  select st.user_id, st.category, st.hour::int as hour, sum(st.minutes)::numeric as total
    from st where st.category is not null
   group by st.user_id, st.category, st.hour
),
win as (
  select a.user_id, a.category, a.hour as from_hour, a.total + coalesce(b.total, 0) as total
    from ht a
    left join ht b on b.user_id = a.user_id and b.category = a.category and b.hour = a.hour + 1
),
best as (
  select distinct on (w.user_id, w.category)
         w.user_id, w.category, w.from_hour, least(24, w.from_hour + 2) as to_hour,
         round(w.total / nd.days)::int as minutes
    from win w join nd on nd.user_id = w.user_id
   order by w.user_id, w.category, w.total desc, w.from_hour
),
from_phone as (
  select b.user_id, b.category, b.from_hour, b.to_hour, b.minutes from best b where b.minutes >= 30
),
from_answers as (
  select o.user_id, c.category, tw.from_hour, tw.to_hour, null::int as minutes
    from public.onboarding_answers o
   cross join unnest(o.categories) as c(category)
    left join lateral (
      select (e ->> 'from_hour')::int as from_hour, (e ->> 'to_hour')::int as to_hour
        from jsonb_array_elements(o.time_windows) e
       where e ->> 'category' = c.category
       order by (e ->> 'from_hour')::int
       limit 1
    ) tw on true
   where o.user_id = p_user
     and not exists (select 1 from from_phone fp where fp.user_id = o.user_id)
)
select * from from_phone
union all
select * from from_answers;
$$;

-- Hobby slug -> activity template keys it suits (H component). Same as seed_v2.sql.
create or replace function private.hobby_template_map()
returns table (template_key text, slug text)
language sql
immutable
set search_path = ''
as $$
  select * from (values
  ('board-games-night', 'board_games'), ('board-games-night', 'gaming'),
  ('card-game', 'board_games'), ('card-game', 'gaming'),
  ('chess-cafe', 'sah'),
  ('ping-pong', 'gaming'), ('ping-pong', 'alergare'),
  ('ping-pong', 'fitness'),
  ('basketball', 'alergare'), ('basketball', 'fitness'),
  ('photo-walk', 'fotografie'), ('photo-walk', 'drumetii'),
  ('improv', 'film'), ('improv', 'dans'),
  ('language-exchange-cafe', 'limbi_straine'),
  ('coffee-chat', 'citit'), ('cafe-walk', 'citit'),
  ('movie-night-discussion', 'film'),
  ('karaoke-night', 'muzica'), ('jam-session', 'muzica'), ('concert-night', 'muzica')
  ) as m(template_key, slug);
$$;

-- Fills the suggestions of one user for the days in [p_from, p_from + p_days) that have none.
-- Returns how many days were filled.
create or replace function private.build_suggestions(p_user uuid, p_from date, p_days int)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_day         date;
  v_q1          int;
  v_q2          int;
  v_has_habits  boolean;
  v_hobbies     text[];
  v_prof_gender text;
  v_prof_social_style text;
  v_prof_max_activity_hour smallint;
  v_prof_lat    double precision;
  v_prof_lng    double precision;
  v_filled      int := 0;
  d             int;
begin
  select pr.gender, pr.social_style, pr.max_activity_hour,
         coalesce(pr.lat, 46.7712), coalesce(pr.lng, 23.6236)
    into v_prof_gender, v_prof_social_style, v_prof_max_activity_hour, v_prof_lat, v_prof_lng
    from public.profiles pr
   where pr.id = p_user and not pr.suspended;
  if not found then
    return 0;
  end if;

  v_q1 := case v_prof_social_style when 'introvert' then 3 when 'extrovert' then 1 else 2 end;
  v_q2 := 5 - v_q1;
  v_has_habits := exists (select 1 from private.user_habits(p_user));
  select coalesce(array_agg(hb.slug), '{}') into v_hobbies
    from public.user_hobbies uh join public.hobbies hb on hb.id = uh.hobby_id
   where uh.user_id = p_user;

  for d in 0 .. p_days - 1 loop
    v_day := p_from + d;
    continue when exists (
      select 1 from public.activity_suggestions s
       where s.user_id = p_user and s.day = v_day and s.rank <= 5
    );

      insert into public.activity_suggestions (user_id, day, rank, activity_id, score, reason)
      with cand as (
        select a.id, a.category, a.format, a.template_key, a.min_participants, a.max_participants,
               extract(hour from l.local_start)::int as start_hour,
               (l.local_start::date = v_day) as same_day,
               (select count(*) from public.activity_participants ap where ap.activity_id = a.id)::int as joined,
               exists (select 1 from public.activity_participants ap
                        where ap.activity_id = a.id and ap.user_id = p_user) as is_mine,
               case when pl.id is null then null
                    else 6371 * 2 * asin(sqrt(
                           power(sin(radians(pl.lat - v_prof_lat) / 2), 2)
                           + cos(radians(v_prof_lat)) * cos(radians(pl.lat))
                             * power(sin(radians(pl.lng - v_prof_lng) / 2), 2)))
               end as km
          from public.activities a
          left join public.places pl on pl.id = a.place_id
         cross join lateral (select a.starts_at at time zone 'Europe/Bucharest' as local_start) l
         where a.is_generated
           and a.status in ('open', 'confirmed')
           and l.local_start::date in (v_day, v_day + 1)
           and (a.starts_at > now() + interval '3 hours'
                or (a.status = 'confirmed' and a.starts_at > now()))
           and (not a.women_only or v_prof_gender = 'F')
           and l.local_start + make_interval(mins => a.duration_minutes)
               <= l.local_start::date + make_interval(hours => v_prof_max_activity_hour)
           -- Skip activities already suggested that day (e.g. the challenge bonus, ranks 6-7).
           and not exists (select 1 from public.activity_suggestions sx
                            where sx.user_id = p_user and sx.day = v_day and sx.activity_id = a.id)
      ),
      scored as (
        select c.*,
               h.category as habit_category, h.from_hour as habit_from, h.to_hour as habit_to,
               h.minutes as habit_minutes,
               (h.category is not null
                and (h.from_hour is null or c.start_hour between h.from_hour - 1 and h.to_hour)) as in_window,
               least(1.0, (
                   0.40 * (case when not v_has_habits then 0.5
                                when h.category is null then 0
                                when h.from_hour is null then 0.75
                                when c.start_hour between h.from_hour - 1 and h.to_hour then 1
                                else 0.5 end)
                 + 0.20 * (case when cardinality(v_hobbies) = 0 then 0.5
                                when exists (select 1 from private.hobby_template_map() m
                                              where m.template_key = c.template_key and m.slug = any (v_hobbies)) then 1
                                else 0 end)
                 + 0.15 * (case when c.km is null then 0.5 else greatest(0, 1 - c.km / 5) end)::numeric
                 + 0.15 * (case v_prof_social_style
                             when 'introvert' then case when c.format = 'one_on_one' or c.max_participants <= 4 then 1 else 0.5 end
                             when 'extrovert' then case when c.format = 'group' then 1 else 0.5 end
                             else 1 end)
                 + 0.10 * (case when c.joined >= c.min_participants then 0.5
                                when c.min_participants - c.joined = 1 then 1
                                when c.min_participants - c.joined = 2 then 0.5
                                else 0 end)
                 -- Small deterministic jitter so equal scores don't always tie the same way.
                 + (((hashtext(p_user::text || c.id::text)::bigint % 100) + 100) % 100) / 10000.0
               ))::numeric as score
          from cand c
          left join private.user_habits(p_user) h on h.category = c.category
         where c.joined < c.max_participants or c.is_mine
      ),
      ranked as (
        select s.*,
               s.score - case when s.same_day then 0 else 1 end as sort_key,
               row_number() over (partition by s.format
                                  order by s.score - case when s.same_day then 0 else 1 end desc, s.id) as rn_fmt
          from scored s
      ),
      first_pick as (
        select r.* from ranked r
         where (r.format = 'one_on_one' and r.rn_fmt <= v_q1)
            or (r.format = 'group' and r.rn_fmt <= v_q2)
      ),
      fill as (
        select r.*, row_number() over (order by r.sort_key desc, r.id) as rn_fill
          from ranked r
         where r.id not in (select fp.id from first_pick fp)
      ),
      final as (
        select fp.id, fp.category, fp.start_hour, fp.km, fp.joined, fp.min_participants,
               fp.habit_category, fp.habit_from, fp.habit_to, fp.habit_minutes, fp.in_window,
               fp.score, fp.sort_key
          from first_pick fp
        union all
        select f.id, f.category, f.start_hour, f.km, f.joined, f.min_participants,
               f.habit_category, f.habit_from, f.habit_to, f.habit_minutes, f.in_window,
               f.score, f.sort_key
          from fill f
         where f.rn_fill <= 5 - (select count(*) from first_pick)
      )
      select p_user,
             v_day,
             (row_number() over (order by f.sort_key desc, f.id))::smallint,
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
                   when not v_has_habits then 'Ales după program și distanță, până avem date de pe telefon.'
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
                 || case when f.joined < f.min_participants and f.min_participants - f.joined = 1
                         then ' Mai lipsește un singur om ca să fie confirmată.' else '' end
             ))
        from final f
      on conflict do nothing;
    if found then
      v_filled := v_filled + 1;
    end if;
  end loop;
  return v_filled;
end;
$$;

-- Called by the feed: fills today + the next 6 days for the signed-in user when missing.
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
  return private.build_suggestions(v_user, (now() at time zone 'Europe/Bucharest')::date, 7);
end;
$$;

revoke all on function private.user_habits(uuid)                  from public, anon, authenticated;
revoke all on function private.hobby_template_map()               from public, anon, authenticated;
revoke all on function private.build_suggestions(uuid, date, int) from public, anon, authenticated;
grant execute on function private.build_suggestions(uuid, date, int) to service_role;

revoke all on function public.ensure_my_suggestions() from public, anon;
grant execute on function public.ensure_my_suggestions() to authenticated;

-- Fill the gap now for every account that has no suggestions for today.
do $$
begin
  perform private.build_suggestions(p.id, (now() at time zone 'Europe/Bucharest')::date, 7)
     from public.profiles p;
end;
$$;
