-- Offline Club v2: places in Cluj-Napoca, generated activities and daily
-- suggestions (task OC27). See SEED_V2.md.
--
-- Run AFTER all migrations (including 20261212000008_activities_v2.sql), as
-- `postgres`: Supabase Dashboard -> SQL Editor -> paste -> Run. RLS is bypassed.
--
-- Works with or without the old demo personas (seed.sql). If they exist, some of
-- them are added as participants so the seats look real.
--
-- Re-runnable, and meant to be re-run (e.g. every morning of the demo):
--   * places: fixed ids, upserted;
--   * activities: one id per (local date, slot), md5('oc27:<date>:<slot>')::uuid,
--     so re-running adds the new days and never duplicates an existing one;
--   * persona participants: only added to seeded activities that have nobody yet;
--   * activity_suggestions: deleted and rebuilt for today + the next 6 days
--     (Europe/Bucharest dates) for EVERY profile.
--
-- Place ids:     0c270000-0000-4000-8000-0000000000NN  (NN = 01..17)
-- Activity ids:  md5('oc27:' || local_date || ':' || slot_key)::uuid

do $seed$
begin

-- The whole seed is ONE statement (a DO block), so it runs atomically however
-- the SQL Editor sends it. Scratch tables live in the non-exposed "private"
-- schema and are dropped at the start and the end.
drop table if exists private._oc27_slots, private._oc27_habits, private._oc27_hobby_map;

-- ---------------------------------------------------------------------------
-- 0. Hobby catalog (same as seed.sql), so onboarding works without the old seed.
-- ---------------------------------------------------------------------------
insert into public.hobbies (slug, name_ro) values
  ('alergare',      'alergare'),
  ('sah',           'șah'),
  ('fotografie',    'fotografie'),
  ('gaming',        'gaming'),
  ('board_games',   'jocuri de societate'),
  ('citit',         'citit'),
  ('gatit',         'gătit'),
  ('drumetii',      'drumeții'),
  ('muzica',        'muzică'),
  ('desen',         'desen'),
  ('handmade',      'handmade'),
  ('film',          'film'),
  ('limbi_straine', 'limbi străine'),
  ('fitness',       'fitness'),
  ('dans',          'dans'),
  ('ciclism',       'ciclism'),
  ('yoga',          'yoga')
on conflict (slug) do update set name_ro = excluded.name_ro;

-- ---------------------------------------------------------------------------
-- 1. Places. Real, well-known places in Cluj-Napoca. Coordinates are
--    approximate (good to ~100 m). Where the street number is uncertain only
--    the neighborhood is given. is_partner is DEMO data: no real agreement.
--    opening_hours: {"mon": [["10:00", "22:00"]], ...}; a missing day = closed;
--    "24:00" = midnight.
-- ---------------------------------------------------------------------------
insert into public.places
  (id, name, kind, activity_types, address, neighborhood, city, lat, lng, opening_hours, is_partner, is_public, capacity)
values
  ('0c270000-0000-4000-8000-000000000001', 'Joben Bistro', 'cafe',
   '{board-games-night,card-game,chess-cafe,coffee-chat,language-exchange-cafe}',
   'Str. Avram Iancu 29', 'Centru', 'Cluj-Napoca', 46.7697, 23.5958,
   '{"mon":[["09:00","24:00"]],"tue":[["09:00","24:00"]],"wed":[["09:00","24:00"]],"thu":[["09:00","24:00"]],"fri":[["09:00","24:00"]],"sat":[["10:00","24:00"]],"sun":[["10:00","24:00"]]}',
   true, true, 60),
  ('0c270000-0000-4000-8000-000000000002', 'Insomnia Café', 'cafe',
   '{chess-cafe,language-exchange-cafe,board-games-night,movie-night-discussion}',
   'Str. Universității 2', 'Centru', 'Cluj-Napoca', 46.7678, 23.5889,
   '{"mon":[["10:00","24:00"]],"tue":[["10:00","24:00"]],"wed":[["10:00","24:00"]],"thu":[["10:00","24:00"]],"fri":[["10:00","24:00"]],"sat":[["12:00","24:00"]],"sun":[["12:00","24:00"]]}',
   true, true, 50),
  ('0c270000-0000-4000-8000-000000000003', 'Casa de Cultură a Studenților', 'culture',
   '{board-games-night,chess-tournament,improv,dance-class}',
   'Piața Lucian Blaga 1-3', 'Centru', 'Cluj-Napoca', 46.7664, 23.5833,
   '{"mon":[["09:00","22:00"]],"tue":[["09:00","22:00"]],"wed":[["09:00","22:00"]],"thu":[["09:00","22:00"]],"fri":[["09:00","22:00"]],"sat":[["10:00","22:00"]]}',
   false, true, 80),
  ('0c270000-0000-4000-8000-000000000004', 'Flying Circus Pub', 'music',
   '{karaoke-night,jam-session,concert-night}',
   'Str. Iuliu Maniu 2', 'Centru', 'Cluj-Napoca', 46.7701, 23.5886,
   '{"mon":[["18:00","24:00"]],"tue":[["18:00","24:00"]],"wed":[["18:00","24:00"]],"thu":[["18:00","24:00"]],"fri":[["18:00","24:00"]],"sat":[["18:00","24:00"]],"sun":[["18:00","24:00"]]}',
   true, true, 120),
  ('0c270000-0000-4000-8000-000000000005', 'Form Space', 'music',
   '{concert-night,vinyl-night}',
   'Str. Horea 4', 'Centru', 'Cluj-Napoca', 46.7745, 23.5868,
   '{"thu":[["19:00","24:00"]],"fri":[["19:00","24:00"]],"sat":[["19:00","24:00"]]}',
   false, true, 400),
  ('0c270000-0000-4000-8000-000000000006', 'Cinema Victoria', 'culture',
   '{movie-night-discussion}',
   'Bd. Eroilor 51', 'Centru', 'Cluj-Napoca', 46.7700, 23.5944,
   '{"mon":[["12:00","24:00"]],"tue":[["12:00","24:00"]],"wed":[["12:00","24:00"]],"thu":[["12:00","24:00"]],"fri":[["12:00","24:00"]],"sat":[["12:00","24:00"]],"sun":[["12:00","24:00"]]}',
   false, true, 300),
  ('0c270000-0000-4000-8000-000000000007', 'Cinema Arta', 'culture',
   '{movie-night-discussion}',
   'Str. Universității 3', 'Centru', 'Cluj-Napoca', 46.7674, 23.5893,
   '{"mon":[["14:00","24:00"]],"tue":[["14:00","24:00"]],"wed":[["14:00","24:00"]],"thu":[["14:00","24:00"]],"fri":[["14:00","24:00"]],"sat":[["14:00","24:00"]],"sun":[["14:00","24:00"]]}',
   false, true, 200),
  ('0c270000-0000-4000-8000-000000000008', 'Casa Tranzit', 'culture',
   '{improv,movie-night-discussion,jam-session,drawing-workshop}',
   'Str. Baal Shem Tov 2', 'Centru', 'Cluj-Napoca', 46.7735, 23.5895,
   '{"mon":[["16:00","23:00"]],"tue":[["16:00","23:00"]],"wed":[["16:00","23:00"]],"thu":[["16:00","23:00"]],"fri":[["16:00","23:00"]],"sat":[["16:00","23:00"]],"sun":[["16:00","23:00"]]}',
   false, true, 100),
  ('0c270000-0000-4000-8000-000000000009', 'Fabrica de Pensule', 'culture',
   '{drawing-workshop,handmade-workshop,photo-walk}',
   'Str. Henri Barbusse 59-61', 'Mărăști', 'Cluj-Napoca', 46.7787, 23.6140,
   '{"tue":[["12:00","20:00"]],"wed":[["12:00","20:00"]],"thu":[["12:00","20:00"]],"fri":[["12:00","20:00"]],"sat":[["12:00","20:00"]],"sun":[["12:00","20:00"]]}',
   false, true, 150),
  ('0c270000-0000-4000-8000-000000000010', 'Parcul Central Simion Bărnuțiu', 'park',
   '{photo-walk,running-together,nature-walk,chess-cafe}',
   null, 'Centru', 'Cluj-Napoca', 46.7696, 23.5790,
   '{"mon":[["06:00","23:00"]],"tue":[["06:00","23:00"]],"wed":[["06:00","23:00"]],"thu":[["06:00","23:00"]],"fri":[["06:00","23:00"]],"sat":[["06:00","23:00"]],"sun":[["06:00","23:00"]]}',
   false, true, null),
  ('0c270000-0000-4000-8000-000000000011', 'Iulius Parc', 'park',
   '{running-together,photo-walk,nature-walk}',
   null, 'Gheorgheni', 'Cluj-Napoca', 46.7710, 23.6270,
   '{"mon":[["00:00","24:00"]],"tue":[["00:00","24:00"]],"wed":[["00:00","24:00"]],"thu":[["00:00","24:00"]],"fri":[["00:00","24:00"]],"sat":[["00:00","24:00"]],"sun":[["00:00","24:00"]]}',
   false, true, null),
  ('0c270000-0000-4000-8000-000000000012', 'Parcul Sportiv Iuliu Hațieganu', 'sport',
   '{ping-pong,basketball,running-together}',
   null, 'Centru', 'Cluj-Napoca', 46.7640, 23.5700,
   '{"mon":[["08:00","22:00"]],"tue":[["08:00","22:00"]],"wed":[["08:00","22:00"]],"thu":[["08:00","22:00"]],"fri":[["08:00","22:00"]],"sat":[["08:00","22:00"]],"sun":[["08:00","22:00"]]}',
   false, true, 60),
  ('0c270000-0000-4000-8000-000000000013', 'Biblioteca Județeană Octavian Goga', 'library',
   '{language-exchange-cafe,book-club,reading-cafe}',
   'Calea Dorobanților 104', 'Gheorgheni', 'Cluj-Napoca', 46.7783, 23.6170,
   '{"mon":[["08:00","20:00"]],"tue":[["08:00","20:00"]],"wed":[["08:00","20:00"]],"thu":[["08:00","20:00"]],"fri":[["08:00","20:00"]],"sat":[["09:00","14:00"]]}',
   false, true, 40),
  ('0c270000-0000-4000-8000-000000000014', 'Grădina Botanică „Alexandru Borza”', 'park',
   '{photo-walk,nature-walk}',
   'Str. Republicii 42', 'Zorilor', 'Cluj-Napoca', 46.7616, 23.5885,
   '{"mon":[["09:00","17:00"]],"tue":[["09:00","17:00"]],"wed":[["09:00","17:00"]],"thu":[["09:00","17:00"]],"fri":[["09:00","17:00"]],"sat":[["09:00","17:00"]],"sun":[["09:00","17:00"]]}',
   false, true, null),
  ('0c270000-0000-4000-8000-000000000015', 'Dealul Cetățuia', 'park',
   '{photo-walk,nature-walk}',
   null, 'Centru', 'Cluj-Napoca', 46.7755, 23.5807,
   '{"mon":[["00:00","24:00"]],"tue":[["00:00","24:00"]],"wed":[["00:00","24:00"]],"thu":[["00:00","24:00"]],"fri":[["00:00","24:00"]],"sat":[["00:00","24:00"]],"sun":[["00:00","24:00"]]}',
   false, true, null),
  ('0c270000-0000-4000-8000-000000000016', 'Piața Unirii', 'other',
   '{photo-walk,cafe-walk}',
   null, 'Centru', 'Cluj-Napoca', 46.7697, 23.5899,
   '{"mon":[["00:00","24:00"]],"tue":[["00:00","24:00"]],"wed":[["00:00","24:00"]],"thu":[["00:00","24:00"]],"fri":[["00:00","24:00"]],"sat":[["00:00","24:00"]],"sun":[["00:00","24:00"]]}',
   false, true, null),
  ('0c270000-0000-4000-8000-000000000017', 'Teatrul Reactor', 'culture',
   '{improv,standup-comedy}',
   null, 'Centru', 'Cluj-Napoca', 46.7712, 23.5930,
   '{"mon":[["17:00","23:00"]],"tue":[["17:00","23:00"]],"wed":[["17:00","23:00"]],"thu":[["17:00","23:00"]],"fri":[["17:00","23:00"]],"sat":[["17:00","23:00"]],"sun":[["17:00","23:00"]]}',
   false, true, 60)
on conflict (id) do update set
  name           = excluded.name,
  kind           = excluded.kind,
  activity_types = excluded.activity_types,
  address        = excluded.address,
  neighborhood   = excluded.neighborhood,
  city           = excluded.city,
  lat            = excluded.lat,
  lng            = excluded.lng,
  opening_hours  = excluded.opening_hours,
  is_partner     = excluded.is_partner,
  is_public      = excluded.is_public,
  capacity       = excluded.capacity;

-- ---------------------------------------------------------------------------
-- 2. Activity slots: what happens on which weekday (ISO: 1 = Monday ... 7 =
--    Sunday), from the habit -> activity table in docs/algoritm.md:
--      games        -> board games, ping-pong (group 3-6/3-8); chess or cards 1 la 1
--      short-video  -> photo walk, improv, basketball (group 3-8)
--      social       -> coffee, language exchange (1 la 1, or small group 2-4)
--      streaming    -> film followed by a discussion (group 4-10)
--      music        -> karaoke, jam session, local concert (group 3-8)
--    Every slot ends by 22:00 except the late karaoke (starts 22:00, group only).
--    Each weekday has >= 3 open 1 la 1 slots and >= 4 group slots, so every
--    social style gets its format mix. Template keys not in lib/templates
--    (ping-pong, card-game, improv, basketball, coffee-chat, jam-session) are new.
-- ---------------------------------------------------------------------------
create table private._oc27_slots (
  key          text primary key,
  title        text     not null,
  template_key text     not null,
  category     text     not null,
  format       text     not null,
  min_p        smallint not null,
  max_p        smallint not null,
  duration     smallint not null,
  place_no     int      not null,
  start_time   time     not null,
  dows         int[]    not null,
  women_only   boolean  not null default false
);

insert into private._oc27_slots values
  -- key            title                                         template_key              category       format        min max dur place start    dows               women
  ('board-joben',   'Seară de board games',                       'board-games-night',      'games',       'group',       3,  6, 120,  1, '18:30', '{1,3,5}',         false),
  ('board-small',   'Board games în patru',                       'board-games-night',      'games',       'group',       3,  4, 120,  3, '19:00', '{2,4,6}',         false),
  ('ping-pong',     'Turneu de ping-pong',                        'ping-pong',              'games',       'group',       3,  8, 120, 12, '18:00', '{2,5,7}',         false),
  ('chess-insomnia','Șah 1 la 1',                                 'chess-cafe',             'games',       'one_on_one',  2,  2,  60,  2, '18:00', '{1,2,3,4,5,6,7}', false),
  ('chess-joben',   'Șah 1 la 1, seara',                          'chess-cafe',             'games',       'one_on_one',  2,  2,  60,  1, '20:00', '{2,4,6}',         false),
  ('cards',         'Joc de cărți 1 la 1',                        'card-game',              'games',       'one_on_one',  2,  2,  60,  1, '19:30', '{1,3,4,6,7}',     false),
  ('board-women',   'Board games, doar fete',                     'board-games-night',      'games',       'group',       3,  5, 120,  2, '18:00', '{3}',             true),
  ('photo-night',   'Plimbare de fotografie: Clujul noaptea',     'photo-walk',             'short-video', 'group',       3,  8,  90, 16, '17:30', '{2,6,7}',         false),
  ('photo-hill',    'Fotografie pe Cetățuie, la apus',            'photo-walk',             'short-video', 'group',       3,  6,  90, 15, '16:00', '{6}',             false),
  ('photo-women',   'Plimbare de fotografie, doar fete',          'photo-walk',             'short-video', 'group',       3,  6,  90, 14, '14:00', '{7}',             true),
  ('improv',        'Atelier de improvizație',                    'improv',                 'short-video', 'group',       3,  8,  90, 17, '19:00', '{1,4}',           false),
  ('basketball',    'Baschet 3x3',                                'basketball',             'short-video', 'group',       4,  6,  90, 12, '20:00', '{1,3,6}',         false),
  ('coffee',        'Cafea și conversație',                       'coffee-chat',            'social',      'one_on_one',  2,  2,  60,  1, '17:00', '{1,2,3,4,5}',     false),
  ('coffee-women',  'Cafea și conversație, doar fete',            'coffee-chat',            'social',      'one_on_one',  2,  2,  60,  1, '17:30', '{2,5}',           true),
  ('lang-1on1',     'Schimb de limbi 1 la 1',                     'language-exchange-cafe', 'social',      'one_on_one',  2,  2,  60, 13, '17:30', '{1,3,5}',         false),
  ('lang-group',    'Schimb de limbi la o cafea, în grup mic',    'language-exchange-cafe', 'social',      'group',       2,  4,  90,  2, '19:00', '{1,2,4,7}',       false),
  ('cafe-walk',     'Cafea și o plimbare prin centru',            'cafe-walk',              'social',      'one_on_one',  2,  2,  60, 16, '17:00', '{6,7}',           false),
  ('film-victoria', 'Seară de film, apoi o discuție',             'movie-night-discussion', 'streaming',   'group',       4, 10, 150,  6, '19:30', '{2,5}',           false),
  ('film-arta',     'Film de autor și o discuție după',           'movie-night-discussion', 'streaming',   'group',       4,  8, 120,  7, '20:00', '{4,6}',           false),
  ('series-talk',   'Discuție despre seriale, în patru',          'movie-night-discussion', 'streaming',   'group',       3,  4,  90,  8, '20:30', '{1,3,7}',         false),
  ('karaoke',       'Seară de karaoke',                           'karaoke-night',          'music',       'group',       3,  8,  90,  4, '20:30', '{4,5,6}',         false),
  ('karaoke-late',  'Karaoke târziu',                             'karaoke-night',          'music',       'group',       4,  8, 120,  4, '22:00', '{5,6}',           false),
  ('jam',           'Jam session',                                'jam-session',            'music',       'group',       3,  6, 120,  8, '19:00', '{2,3,7}',         false),
  ('concert',       'Concert local, mergem împreună',             'concert-night',          'music',       'group',       3,  8, 120,  5, '20:00', '{5,6}',           false);

-- ---------------------------------------------------------------------------
-- 3. Generated activities for today (slots > 3 h away) and the next
--    6 days, in Europe/Bucharest local time.
-- ---------------------------------------------------------------------------
insert into public.activities (
  id, title, template_key, starts_at, place_name, is_public_place, group_id, created_by,
  status, category, format, min_participants, max_participants, duration_minutes,
  place_id, women_only, is_generated
)
select
  md5('oc27:' || d.local_date::text || ':' || s.key)::uuid,
  s.title,
  s.template_key,
  (d.local_date + s.start_time) at time zone 'Europe/Bucharest',
  pl.name,
  true,
  null,
  null,
  'open',
  s.category,
  s.format,
  s.min_p,
  s.max_p,
  s.duration,
  pl.id,
  s.women_only,
  true
from private._oc27_slots s
cross join lateral (
  select ((now() at time zone 'Europe/Bucharest')::date + n) as local_date
  from generate_series(0, 6) as n
) d
join public.places pl on pl.id = ('0c270000-0000-4000-8000-0000000000' || lpad(s.place_no::text, 2, '0'))::uuid
where extract(isodow from d.local_date)::int = any (s.dows)
  -- Today's slots only if they start in > 3 h (otherwise they'd be cancelled right away).
  and (d.local_date + s.start_time) at time zone 'Europe/Bucharest' > now() + interval '3 hours'
on conflict (id) do update set
  title            = excluded.title,
  template_key     = excluded.template_key,
  category         = excluded.category,
  place_id         = excluded.place_id,
  place_name       = excluded.place_name,
  duration_minutes = excluded.duration_minutes;

-- ---------------------------------------------------------------------------
-- 4. Demo personas (from seed.sql, only if they exist) as participants. Only
--    seeded activities that start in more than 3 hours and have nobody yet.
--    1 la 1: sometimes 1 person (one seat left). Group: 0-3 people, always at
--    least one free seat. An activity that reaches its minimum is confirmed.
--    Ana (01, the main demo login), George (14, not verified) and Alex (15,
--    Turda) are left out.
-- ---------------------------------------------------------------------------
-- (nested block)
declare
  v_act    record;
  v_people uuid[];
  v_h      int;
  v_n      int;
  i        int;
begin
  for v_act in
    select a.id, a.format, a.max_participants, a.women_only
      from public.activities a
     where a.is_generated
       and a.created_by is null
       and a.place_id::text like '0c270000-0000-4000-8000-%'
       and a.status = 'open'
       and a.starts_at > now() + interval '3 hours'
       and not exists (select 1 from public.activity_participants ap where ap.activity_id = a.id)
     order by a.starts_at, a.id
  loop
    -- Deterministic 0..999 per activity (hashtext can be negative).
    v_h := ((hashtext(v_act.id::text)::bigint % 1000) + 1000) % 1000;

    select array_agg(pr.id order by md5(pr.id::text || v_act.id::text))
      into v_people
      from public.profiles pr
     where pr.id in (
             'de0c0000-0000-4000-8000-000000000002', 'de0c0000-0000-4000-8000-000000000003',
             'de0c0000-0000-4000-8000-000000000004', 'de0c0000-0000-4000-8000-000000000005',
             'de0c0000-0000-4000-8000-000000000006', 'de0c0000-0000-4000-8000-000000000007',
             'de0c0000-0000-4000-8000-000000000008', 'de0c0000-0000-4000-8000-000000000009',
             'de0c0000-0000-4000-8000-000000000010', 'de0c0000-0000-4000-8000-000000000011',
             'de0c0000-0000-4000-8000-000000000012', 'de0c0000-0000-4000-8000-000000000013',
             'de0c0000-0000-4000-8000-000000000016', 'de0c0000-0000-4000-8000-000000000017')
       and not pr.suspended
       and (not v_act.women_only or pr.gender = 'F');

    if v_people is null then
      continue;
    end if;

    if v_act.format = 'one_on_one' then
      v_n := case when v_h % 3 = 0 then 1 else 0 end;
    else
      v_n := least(v_h % 4, v_act.max_participants - 1);
    end if;
    v_n := least(v_n, cardinality(v_people));

    for i in 1 .. v_n loop
      insert into public.activity_participants (activity_id, user_id, joined_at)
      values (v_act.id, v_people[i], now() - make_interval(mins => 40 * i + v_h % 30))
      on conflict do nothing;
    end loop;
  end loop;

  -- Seeded activities that reached their minimum are confirmed.
  update public.activities a
     set status = 'confirmed'
   where a.is_generated
     and a.created_by is null
     and a.place_id::text like '0c270000-0000-4000-8000-%'
     and a.status = 'open'
     and a.starts_at > now()
     and (select count(*) from public.activity_participants ap where ap.activity_id = a.id) >= a.min_participants;
end;


-- ---------------------------------------------------------------------------
-- 5. Habits per user, for the suggestion reasons and the O component:
--    from screen_time_hourly (last 14 days; best 2-hour window per category,
--    kept if >= 30 min/day), else from onboarding_answers. Category mapping =
--    lib/habits/categories.ts (known-app overrides, then the Android category).
-- ---------------------------------------------------------------------------
create table private._oc27_habits as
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
   where s.day >= (now() at time zone 'Europe/Bucharest')::date - 14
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
   where not exists (select 1 from from_phone fp where fp.user_id = o.user_id)
)
select * from from_phone
union all
select * from from_answers;

-- Hobby slug (seed.sql catalog) -> activity template keys it suits (H component).
create table private._oc27_hobby_map (template_key text, slug text);
insert into private._oc27_hobby_map values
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
  ('karaoke-night', 'muzica'), ('jam-session', 'muzica'), ('concert-night', 'muzica');

-- ---------------------------------------------------------------------------
-- 6. activity_suggestions: 5 a day for today + the next 6 days, for every
--    profile. Rebuilt on each run (old rows of those days are deleted).
--
--    Score = 0.40·O + 0.20·H + 0.15·D + 0.15·S + 0.10·M  (docs/algoritm.md)
--      O habit:    1 in the habit window (±1 h), 0.5 same category other hour,
--                  0 other category; 0.5 for everyone without habit data
--      H hobby:    1 matching hobby, 0 not; 0.5 without hobbies
--      D distance: 1 - km / 5 (profile location, else the city center)
--      S style:    introvert: 1 la 1 or groups <= 4; extrovert: group; middle: all
--      M minimum:  1 if one person is missing, 0.5 if two (or already confirmed)
--    Format mix: introvert 3 one_on_one + 2 group, middle 2 + 3, extrovert 1 + 4.
--    Candidates: open/confirmed generated activities on that day that start in
--    > 3 h (or are confirmed), with a free seat, visible to the user (women only
--    for F), ending by profiles.max_activity_hour. If a day runs short (e.g.
--    today in the evening), the next day's activities fill the gap.
-- ---------------------------------------------------------------------------
-- (nested block)
declare
  v_today       date := (now() at time zone 'Europe/Bucharest')::date;
  v_day         date;
  v_prof        record;
  v_q1          int;
  v_q2          int;
  v_has_habits  boolean;
  v_hobbies     text[];
  d             int;
begin
  for v_prof in
    select pr.id, pr.gender, pr.social_style, pr.max_activity_hour,
           coalesce(pr.lat, 46.7712) as lat, coalesce(pr.lng, 23.6236) as lng
      from public.profiles pr
  loop
    v_q1 := case v_prof.social_style when 'introvert' then 3 when 'extrovert' then 1 else 2 end;
    v_q2 := 5 - v_q1;
    v_has_habits := exists (select 1 from private._oc27_habits h where h.user_id = v_prof.id);
    select coalesce(array_agg(hb.slug), '{}') into v_hobbies
      from public.user_hobbies uh join public.hobbies hb on hb.id = uh.hobby_id
     where uh.user_id = v_prof.id;

    delete from public.activity_suggestions s
     where s.user_id = v_prof.id
       and s.day between v_today and v_today + 6;

    for d in 0 .. 6 loop
      v_day := v_today + d;

      insert into public.activity_suggestions (user_id, day, rank, activity_id, score, reason)
      with cand as (
        select a.id, a.category, a.format, a.template_key, a.min_participants, a.max_participants,
               extract(hour from l.local_start)::int as start_hour,
               (l.local_start::date = v_day) as same_day,
               (select count(*) from public.activity_participants ap where ap.activity_id = a.id)::int as joined,
               exists (select 1 from public.activity_participants ap
                        where ap.activity_id = a.id and ap.user_id = v_prof.id) as is_mine,
               case when pl.id is null then null
                    else 6371 * 2 * asin(sqrt(
                           power(sin(radians(pl.lat - v_prof.lat) / 2), 2)
                           + cos(radians(v_prof.lat)) * cos(radians(pl.lat))
                             * power(sin(radians(pl.lng - v_prof.lng) / 2), 2)))
               end as km
          from public.activities a
          left join public.places pl on pl.id = a.place_id
         cross join lateral (select a.starts_at at time zone 'Europe/Bucharest' as local_start) l
         where a.is_generated
           and a.status in ('open', 'confirmed')
           and l.local_start::date in (v_day, v_day + 1)
           and (a.starts_at > now() + interval '3 hours'
                or (a.status = 'confirmed' and a.starts_at > now()))
           and (not a.women_only or v_prof.gender = 'F')
           and l.local_start + make_interval(mins => a.duration_minutes)
               <= l.local_start::date + make_interval(hours => v_prof.max_activity_hour)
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
                                when exists (select 1 from private._oc27_hobby_map m
                                              where m.template_key = c.template_key and m.slug = any (v_hobbies)) then 1
                                else 0 end)
                 + 0.15 * (case when c.km is null then 0.5 else greatest(0, 1 - c.km / 5) end)::numeric
                 + 0.15 * (case v_prof.social_style
                             when 'introvert' then case when c.format = 'one_on_one' or c.max_participants <= 4 then 1 else 0.5 end
                             when 'extrovert' then case when c.format = 'group' then 1 else 0.5 end
                             else 1 end)
                 + 0.10 * (case when c.joined >= c.min_participants then 0.5
                                when c.min_participants - c.joined = 1 then 1
                                when c.min_participants - c.joined = 2 then 0.5
                                else 0 end)
                 -- Small deterministic jitter so equal scores don't always tie the same way.
                 + (((hashtext(v_prof.id::text || c.id::text)::bigint % 100) + 100) % 100) / 10000.0
               ))::numeric as score
          from cand c
          left join private._oc27_habits h on h.user_id = v_prof.id and h.category = c.category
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
      select v_prof.id,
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
        from final f;
    end loop;
  end loop;
end;


drop table if exists private._oc27_slots, private._oc27_habits, private._oc27_hobby_map;

end
$seed$;
