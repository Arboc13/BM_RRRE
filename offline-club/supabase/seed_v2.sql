-- Offline Club v2: places in Cluj-Napoca, generated activities and daily
-- suggestions (task OC27). See SEED_V2.md.
--
-- Run AFTER all migrations (including 20261212000023_suggestions_fixes.sql), as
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
--   * activity_suggestions: ranks 1-5 from today on are deleted and today is rebuilt
--     for EVERY profile by private.build_suggestions; ranks 6-7 (challenge bonus) stay.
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
  ('lang-1on1',     'Discuții interculturale într-o limbă străină, 1 la 1', 'language-exchange-cafe', 'social',      'one_on_one',  2,  2,  60, 13, '17:30', '{1,3,5}',         false),
  ('lang-group',    'Discuții interculturale într-o limbă străină, în grup mic', 'language-exchange-cafe', 'social',      'group',       2,  4,  90,  2, '19:00', '{1,2,4,7}',       false),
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
-- 5. activity_suggestions: ranks 1-5 of today, for every profile, built by
--    private.build_suggestions (migration 20261212000023_suggestions_fixes.sql,
--    the same code the feed calls). Rows from today on are rebuilt; ranks 6-7
--    (the "no phone" challenge bonus) are kept. Later days are built on demand
--    when the feed opens them.
-- ---------------------------------------------------------------------------
delete from public.activity_suggestions s
 where s.day >= (now() at time zone 'Europe/Bucharest')::date
   and s.rank <= 5;

perform private.build_suggestions(p.id, (now() at time zone 'Europe/Bucharest')::date, 1)
   from public.profiles p;


drop table if exists private._oc27_slots;

end
$seed$;
