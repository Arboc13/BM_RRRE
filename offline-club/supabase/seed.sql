-- Offline Club: demo seed data (task OC13).
--
-- Run AFTER the four migrations, as `postgres` (Supabase SQL editor, or
-- `supabase db reset` locally). See SEED.md for logins and what each persona shows.
--
-- DEMO ONLY. Every demo account shares the password 'demo-parola-2026'.
-- Never run this on a database with real users you care about.
--
-- Re-runnable: fixed UUIDs + "on conflict". Re-running resets the demo personas'
-- profile fields, hobbies, group memberships and screen time (the screen time is
-- regenerated for the 7 days before current_date, so run it again on demo day).
--
-- Persona ids:   de0c0000-0000-4000-8000-0000000000NN   (NN = 01 Ana ... 17 Irina)
-- Group ids:     de0c0000-0000-4000-9000-0000000000NN
-- Activity ids:  de0c0000-0000-4000-a000-0000000000NN
--
-- Location: Cluj-Napoca. Ana lives at (46.7700, 23.6000); every other persona and
-- group sits at the distance (km) used by the static /demo page.

begin;

-- ---------------------------------------------------------------------------
-- 1. Hobby catalog. Slugs = keys of HOBBIES in web/lib/templates/catalog.ts.
--    Two catalog keys contain a space ('board games', 'limbi straine'), which
--    the slug check (^[a-z0-9_]+$) forbids, so they are stored with '_'.
--    Map '_' <-> ' ' when looking them up in the templates module.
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
-- 2. Personas (source of truth for the rest of this file).
--    now_minutes = average daily minutes of the last 7 days (drives the
--    generated screen time); baseline = profiles.baseline_daily_minutes.
-- ---------------------------------------------------------------------------
create temp table _demo_people (
  key          text primary key,
  id           uuid not null unique,
  name         text not null,
  age          int  not null,
  gender       text not null,
  city         text not null,
  lat          double precision not null,
  lng          double precision not null,
  social_style text not null,
  share_habits boolean not null,
  verified     boolean not null,
  trust        int  not null,
  baseline     int,
  now_minutes  int,
  joined_days  int  not null,  -- account age in days
  hobbies      text[] not null
) on commit drop;

insert into _demo_people values
  --  key        id                                      name       age g    city           lat      lng      style        share  verif  trust base now  joined hobbies
  ('ana',     'de0c0000-0000-4000-8000-000000000001', 'Ana',     20, 'F', 'Cluj-Napoca', 46.7700, 23.6000, 'middle',    true,  true,   45, 300, 270, 21, '{alergare,sah,fotografie}'),
  ('bogdan',  'de0c0000-0000-4000-8000-000000000002', 'Bogdan',  21, 'M', 'Cluj-Napoca', 46.7907, 23.6253, 'middle',    true,  true,   50, 360, 270, 30, '{alergare,sah}'),
  ('diana',   'de0c0000-0000-4000-8000-000000000003', 'Diana',   22, 'F', 'Cluj-Napoca', 46.7239, 23.4149, 'introvert', true,  true,  100, 100,  90, 60, '{fotografie}'),
  ('cristi',  'de0c0000-0000-4000-8000-000000000004', 'Cristi',  19, 'M', 'Cluj-Napoca', 46.7610, 23.6227, 'extrovert', true,  true,   30, 420, 420, 10, '{alergare,sah,fotografie,gaming}'),
  ('ioana',   'de0c0000-0000-4000-8000-000000000005', 'Ioana',   20, 'F', 'Cluj-Napoca', 46.7880, 23.5545, 'middle',    true,  true,   65, 260, 200, 40, '{alergare,citit}'),
  ('mihai',   'de0c0000-0000-4000-8000-000000000006', 'Mihai',   23, 'M', 'Cluj-Napoca', 46.7193, 23.5731, 'middle',    true,  true,   40, 360, 330, 25, '{sah,gaming}'),
  ('andreea', 'de0c0000-0000-4000-8000-000000000007', 'Andreea', 19, 'F', 'Cluj-Napoca', 46.7825, 23.7034, 'introvert', true,  true,   88, 240, 180, 55, '{fotografie,desen}'),
  ('radu',    'de0c0000-0000-4000-8000-000000000008', 'Radu',    24, 'M', 'Cluj-Napoca', 46.6726, 23.6251, 'extrovert', true,  true,   72, 110, 100, 50, '{alergare,drumetii}'),
  ('elena',   'de0c0000-0000-4000-8000-000000000009', 'Elena',   21, 'F', 'Cluj-Napoca', 46.8123, 23.6225, 'introvert', true,  true,   35, 300, 300, 14, '{sah,citit,film}'),
  ('vlad',    'de0c0000-0000-4000-8000-000000000010', 'Vlad',    18, 'M', 'Cluj-Napoca', 46.8401, 23.5409, 'middle',    true,  true,   30, 250, 220, 12, '{fotografie,muzica}'),
  ('sara',    'de0c0000-0000-4000-8000-000000000011', 'Sara',    22, 'F', 'Cluj-Napoca', 46.7497, 23.7681, 'extrovert', true,  true,   55, 280, 210, 35, '{alergare,fotografie}'),
  ('tudor',   'de0c0000-0000-4000-8000-000000000012', 'Tudor',   20, 'M', 'Cluj-Napoca', 46.7622, 23.5934, 'introvert', true,  true,   30, null, null, 2, '{sah}'),
  ('maria',   'de0c0000-0000-4000-8000-000000000013', 'Maria',   23, 'F', 'Cluj-Napoca', 46.7965, 23.3802, 'middle',    false, true,   60, 200, 160, 45, '{citit,alergare}'),
  ('george',  'de0c0000-0000-4000-8000-000000000014', 'George',  21, 'M', 'Cluj-Napoca', 46.7790, 23.6227, 'middle',    true,  false,   0, null, null, 1, '{sah}'),
  ('alex',    'de0c0000-0000-4000-8000-000000000015', 'Alex',    22, 'M', 'Turda',       46.5667, 23.7833, 'extrovert', true,  true,   60, null, null, 20, '{alergare}'),
  ('dan',     'de0c0000-0000-4000-8000-000000000016', 'Dan',     20, 'M', 'Cluj-Napoca', 46.7466, 23.6197, 'middle',    true,  true,   40, null, null, 15, '{fotografie}'),
  ('irina',   'de0c0000-0000-4000-8000-000000000017', 'Irina',   21, 'F', 'Cluj-Napoca', 46.7469, 23.5598, 'extrovert', true,  true,   50, null, null, 8, '{gaming,film}');

-- ---------------------------------------------------------------------------
-- 3. Auth users that can log in with email + password on hosted Supabase.
--    The token columns must be '' (not NULL) or GoTrue fails on login.
--    auth.identities.email and auth.users.confirmed_at are generated columns.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated',
  p.key || '@demo.offlineclub.test',
  extensions.crypt('demo-parola-2026', extensions.gen_salt('bf')),
  now() - make_interval(days => p.joined_days),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', p.name, 'demo', true),
  now() - make_interval(days => p.joined_days), now(),
  '', '', '', '', '', '', '', ''
from _demo_people p
on conflict do nothing;

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  p.id, p.id, p.id::text, 'email',
  jsonb_build_object('sub', p.id::text, 'email', p.key || '@demo.offlineclub.test',
                     'email_verified', true, 'phone_verified', false),
  now() - make_interval(days => p.joined_days),
  now() - make_interval(days => p.joined_days), now()
from _demo_people p
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Profiles. trust_score / face_verified_at / baseline_daily_minutes are
--    protected columns: private.profiles_guard_protected_columns() resets them
--    only when current_user is anon/authenticated. This file runs as postgres
--    (SQL editor, supabase db reset), so the values below are written; trust_score
--    is then recomputed from the seeded history at the end of the file.
-- ---------------------------------------------------------------------------
insert into public.profiles (
  id, display_name, birth_date, gender, city, lat, lng, social_style,
  same_gender_only, age_range_years, share_habits, face_verified_at,
  trust_score, baseline_daily_minutes, suspended, created_at
)
select
  p.id, p.name,
  -- birthday ~1-3 months ago, so the age stays right for a while
  (current_date - make_interval(years => p.age, days => 30 + (p.age * 7) % 60))::date,
  p.gender, p.city, p.lat, p.lng, p.social_style,
  false, 5, p.share_habits,
  case when p.verified then now() - make_interval(days => greatest(p.joined_days - 1, 0)) end,
  p.trust, p.baseline, false,
  now() - make_interval(days => p.joined_days)
from _demo_people p
on conflict (id) do update set
  display_name           = excluded.display_name,
  birth_date             = excluded.birth_date,
  gender                 = excluded.gender,
  city                   = excluded.city,
  lat                    = excluded.lat,
  lng                    = excluded.lng,
  social_style           = excluded.social_style,
  same_gender_only       = excluded.same_gender_only,
  age_range_years        = excluded.age_range_years,
  share_habits           = excluded.share_habits,
  face_verified_at       = excluded.face_verified_at,
  trust_score            = excluded.trust_score,
  baseline_daily_minutes = excluded.baseline_daily_minutes,
  suspended              = false;

delete from public.user_hobbies uh using _demo_people p where uh.user_id = p.id;

insert into public.user_hobbies (user_id, hobby_id)
select p.id, h.id
from _demo_people p
cross join lateral unnest(p.hobbies) as s(slug)
join public.hobbies h on h.slug = s.slug;

-- ---------------------------------------------------------------------------
-- 5. Screen time for the 7 days before current_date (always fresh).
--    Spans = [app, from hour, to hour (exclusive, wraps past midnight),
--    minutes per hour], copied from the /demo page. The rest of the persona's
--    daily minutes (now_minutes - spans) is spread over 10:00-19:59 on the
--    first app, so the daily total matches. +-15% deterministic jitter per day.
--    Personas without spans (Tudor, George, Alex, Dan, Irina) are "new" users
--    without screen-time data.
-- ---------------------------------------------------------------------------
create temp table _demo_apps (package text primary key, category text not null) on commit drop;
-- Categories match CATEGORY_BY_PACKAGE in web/lib/templates/categories.ts.
insert into _demo_apps values
  ('com.zhiliaoapp.musically',   'short-video'),  -- TikTok
  ('com.instagram.android',      'photo'),
  ('com.google.android.youtube', 'short-video'),
  ('com.strava',                 'fitness'),
  ('com.duolingo',               'language'),
  ('com.spotify.music',          'music'),
  ('com.pinterest',              'creative'),
  ('com.netflix.mediaclient',    'video'),
  ('com.roblox.client',          'games');

create temp table _demo_spans (
  key text, ord int, package text, h_from int, h_to int, minutes int
) on commit drop;

insert into _demo_spans values
  ('ana',     1, 'com.zhiliaoapp.musically',   22,  0, 50),
  ('ana',     2, 'com.instagram.android',      13, 14, 20),
  ('ana',     3, 'com.spotify.music',           8,  9, 15),
  ('bogdan',  1, 'com.zhiliaoapp.musically',   22,  0, 45),
  ('bogdan',  2, 'com.strava',                  7,  8, 15),
  ('diana',   1, 'com.instagram.android',      18, 19, 40),
  ('diana',   2, 'com.pinterest',              20, 21, 30),
  ('cristi',  1, 'com.google.android.youtube',  7, 12, 50),
  ('cristi',  2, 'com.roblox.client',          14, 18, 40),
  ('ioana',   1, 'com.zhiliaoapp.musically',   21, 23, 40),
  ('ioana',   2, 'com.duolingo',                8,  9, 15),
  ('mihai',   1, 'com.roblox.client',          20, 23, 50),
  ('mihai',   2, 'com.google.android.youtube', 23,  1, 30),
  ('andreea', 1, 'com.pinterest',              21, 23, 35),
  ('andreea', 2, 'com.instagram.android',      22,  0, 30),
  ('radu',    1, 'com.strava',                  6,  7, 25),
  ('radu',    2, 'com.spotify.music',           7,  9, 20),
  ('elena',   1, 'com.netflix.mediaclient',    21,  0, 40),
  ('elena',   2, 'com.zhiliaoapp.musically',   23,  1, 30),
  ('vlad',    1, 'com.spotify.music',          16, 19, 30),
  ('vlad',    2, 'com.instagram.android',      22, 23, 40),
  ('sara',    1, 'com.zhiliaoapp.musically',   22,  0, 35),
  ('sara',    2, 'com.strava',                 18, 19, 20),
  ('maria',   1, 'com.duolingo',                7,  8, 20),
  ('maria',   2, 'com.google.android.youtube', 19, 21, 30);

delete from public.screen_time_hourly st using _demo_people p where st.user_id = p.id;

with span_cells as (
  select s.key, s.package, (s.h_from + g.i) % 24 as hour, s.minutes
  from _demo_spans s
  cross join lateral generate_series(0, ((s.h_to - s.h_from + 24) % 24) - 1) as g(i)
),
span_totals as (
  select key, sum(minutes) as total from span_cells group by key
),
filler_cells as (
  select p.key, s.package, h.hour, (p.now_minutes - t.total) / 10 as minutes
  from _demo_people p
  join span_totals t on t.key = p.key
  join _demo_spans s on s.key = p.key and s.ord = 1
  cross join generate_series(10, 19) as h(hour)
  where p.now_minutes - t.total >= 10
),
cells as (
  select key, package, hour, least(sum(minutes), 60) as minutes
  from (select * from span_cells union all select * from filler_cells) c
  group by key, package, hour
)
insert into public.screen_time_hourly (user_id, app_package, app_category, day, hour, minutes)
select
  p.id, c.package, a.category, current_date - d.n, c.hour,
  least(60, greatest(1, round(c.minutes * (0.85 + ((d.n * 7 + c.hour * 3 + length(c.package)) % 7) * 0.05))))::smallint
from cells c
join _demo_people p on p.key = c.key
join _demo_apps a on a.package = c.package
cross join generate_series(1, 7) as d(n);

-- ---------------------------------------------------------------------------
-- 6. Groups (the 8 groups of the /demo page) and their members.
-- ---------------------------------------------------------------------------
insert into public.groups (id, name, description, hobby_id, max_size, women_only, quiet, city, lat, lng, created_by, created_at)
select g.id::uuid, g.name, g.description, h.id, g.max_size, g.women_only, g.quiet, 'Cluj-Napoca', g.lat, g.lng, null,
       now() - interval '20 days'
from (values
  ('de0c0000-0000-4000-9000-000000000001', 'Șah în pauză',                  'Partide scurte între cursuri, la cafeneaua facultății.',          'sah',        4, false, true,  46.7790, 23.6000),
  ('de0c0000-0000-4000-9000-000000000002', 'Cafea și șah',                  'Trei oameni, o tablă, fără grabă.',                                'sah',        3, false, true,  46.8012, 23.5737),
  ('de0c0000-0000-4000-9000-000000000003', 'Plimbare foto prin centru',     'Mergem încet, fotografiem, ne oprim la un ceai.',                  'fotografie', 4, false, true,  46.7509, 23.6279),
  ('de0c0000-0000-4000-9000-000000000004', 'Fete care aleargă',             'Grup doar pentru femei. 5 km în parc, ritm de conversație.',       'alergare',   8, true,  false, 46.7669, 23.5741),
  ('de0c0000-0000-4000-9000-000000000005', 'Alergare 5K sâmbăta',           'Pornim la 9:00 de la intrarea în parc, toate nivelurile.',         'alergare',  12, false, false, 46.7970, 23.6682),
  ('de0c0000-0000-4000-9000-000000000006', 'Turneu de șah rapid',           'Joi seara, 16 jucători, partide de 10 minute.',                    'sah',       16, false, false, 46.7080, 23.5840),
  ('de0c0000-0000-4000-9000-000000000007', 'Board games și șah',            'Seară de jocuri de masă pentru cei care stau mult pe jocuri.',     'gaming',     8, false, false, 46.7546, 23.6617),
  ('de0c0000-0000-4000-9000-000000000008', 'Atelier de fotografie pe film', 'Developăm împreună role vechi, o dată pe săptămână.',               'fotografie', 6, false, false, 46.8240, 23.4635)
) as g(id, name, description, hobby, max_size, women_only, quiet, lat, lng)
join public.hobbies h on h.slug = g.hobby
on conflict (id) do update set
  name = excluded.name, description = excluded.description, hobby_id = excluded.hobby_id,
  max_size = excluded.max_size, women_only = excluded.women_only, quiet = excluded.quiet,
  city = excluded.city, lat = excluded.lat, lng = excluded.lng;

delete from public.group_members gm
where gm.group_id in (select ('de0c0000-0000-4000-9000-0000000000' || lpad(n::text, 2, '0'))::uuid
                      from generate_series(1, 8) n);

-- Ana is in no group on purpose: all 8 groups are candidates for her feed.
insert into public.group_members (group_id, user_id, joined_at)
select ('de0c0000-0000-4000-9000-0000000000' || m.g)::uuid, p.id, now() - make_interval(days => m.days)
from (values
  ('01', 'mihai',   12), ('01', 'elena',  9),
  ('02', 'ioana',   15),
  ('03', 'andreea', 18), ('03', 'vlad',   10), ('03', 'diana', 18),
  ('04', 'ioana',   16), ('04', 'sara',   14), ('04', 'maria', 12),  -- women only
  ('05', 'radu',    19), ('05', 'sara',   11), ('05', 'bogdan', 8),
  ('06', 'bogdan',  17), ('06', 'mihai',  13),
  ('07', 'cristi',   7), ('07', 'irina',   5),
  ('08', 'diana',   20)
) as m(g, key, days)
join _demo_people p on p.key = m.key
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 7. History: verified activities between other personas, with impressions,
--    so trust levels and profile badges look alive. Ana is in none of them.
--    Inserting status 'verified' directly is allowed for postgres only.
-- ---------------------------------------------------------------------------
insert into public.activities (id, title, template_key, starts_at, place_name, is_public_place, group_id, created_by, status, created_at)
select a.id::uuid, a.title, a.template_key, a.starts_at, a.place, true, a.group_id::uuid, p.id, 'verified', a.starts_at - interval '2 days'
from (values
  ('de0c0000-0000-4000-a000-000000000001', 'Plimbare foto prin centru', 'photo-walk',
     date_trunc('day', now()) - interval '10 days' + interval '17 hours', 'Piața Unirii',
     'de0c0000-0000-4000-9000-000000000003', 'andreea'),
  ('de0c0000-0000-4000-a000-000000000002', 'Șah la cafea', 'chess-cafe',
     date_trunc('day', now()) - interval '6 days' + interval '18 hours', 'Cafeneaua din campus',
     null, 'mihai'),
  ('de0c0000-0000-4000-a000-000000000003', 'Alergare 5K sâmbăta', 'running-club',
     date_trunc('day', now()) - interval '3 days' + interval '9 hours', 'Parcul Central',
     'de0c0000-0000-4000-9000-000000000005', 'radu'),
  ('de0c0000-0000-4000-a000-000000000004', 'Fete care aleargă: 5 km', 'running-together',
     date_trunc('day', now()) - interval '8 days' + interval '8 hours', 'Parcul Central',
     'de0c0000-0000-4000-9000-000000000004', 'ioana')
) as a(id, title, template_key, starts_at, place, group_id, creator)
join _demo_people p on p.key = a.creator
on conflict (id) do nothing;

-- The creator is added by a trigger; this upsert also confirms the creator.
insert into public.activity_participants (activity_id, user_id, confirm_code, confirmed_at, joined_at)
select ap.activity_id::uuid, p.id, ap.code, a.starts_at + interval '1 hour', a.created_at
from (values
  ('de0c0000-0000-4000-a000-000000000001', 'andreea', '4821'),
  ('de0c0000-0000-4000-a000-000000000001', 'diana',   '1937'),
  ('de0c0000-0000-4000-a000-000000000001', 'vlad',    '5502'),
  ('de0c0000-0000-4000-a000-000000000002', 'mihai',   '7314'),
  ('de0c0000-0000-4000-a000-000000000002', 'bogdan',  '2068'),
  ('de0c0000-0000-4000-a000-000000000003', 'radu',    '3390'),
  ('de0c0000-0000-4000-a000-000000000003', 'sara',    '8147'),
  ('de0c0000-0000-4000-a000-000000000003', 'bogdan',  '6625'),
  ('de0c0000-0000-4000-a000-000000000004', 'ioana',   '9051'),
  ('de0c0000-0000-4000-a000-000000000004', 'maria',   '1284'),
  ('de0c0000-0000-4000-a000-000000000004', 'sara',    '4476')
) as ap(activity_id, key, code)
join _demo_people p on p.key = ap.key
join public.activities a on a.id = ap.activity_id::uuid
on conflict (activity_id, user_id) do update set
  confirm_code = excluded.confirm_code,
  confirmed_at = excluded.confirmed_at,
  no_show      = false;

-- Tags must be in the impressions check list (see migrations / IMPRESSION_TAGS).
insert into public.impressions (activity_id, from_user, to_user, tags, created_at)
select i.activity_id::uuid, f.id, t.id, i.tags::text[], a.starts_at + interval '3 hours'
from (values
  ('de0c0000-0000-4000-a000-000000000001', 'andreea', 'diana',   '{organized,good_energy}'),
  ('de0c0000-0000-4000-a000-000000000001', 'vlad',    'diana',   '{punctual,helpful}'),
  ('de0c0000-0000-4000-a000-000000000001', 'diana',   'andreea', '{friendly,open_minded}'),
  ('de0c0000-0000-4000-a000-000000000001', 'diana',   'vlad',    '{easy_to_talk}'),
  ('de0c0000-0000-4000-a000-000000000002', 'mihai',   'bogdan',  '{good_at_chess,punctual}'),
  ('de0c0000-0000-4000-a000-000000000002', 'bogdan',  'mihai',   '{funny,easy_to_talk}'),
  ('de0c0000-0000-4000-a000-000000000003', 'sara',    'radu',    '{punctual,team_player}'),
  ('de0c0000-0000-4000-a000-000000000003', 'bogdan',  'radu',    '{organized}'),
  ('de0c0000-0000-4000-a000-000000000003', 'radu',    'bogdan',  '{good_energy,punctual}'),
  ('de0c0000-0000-4000-a000-000000000003', 'radu',    'sara',    '{good_energy}'),
  ('de0c0000-0000-4000-a000-000000000004', 'ioana',   'maria',   '{good_listener,friendly}'),
  ('de0c0000-0000-4000-a000-000000000004', 'maria',   'ioana',   '{punctual,organized}'),
  ('de0c0000-0000-4000-a000-000000000004', 'sara',    'ioana',   '{good_energy}')
) as i(activity_id, from_key, to_key, tags)
join _demo_people f on f.key = i.from_key
join _demo_people t on t.key = i.to_key
join public.activities a on a.id = i.activity_id::uuid
on conflict (activity_id, from_user, to_user) do nothing;

-- ---------------------------------------------------------------------------
-- 8. Social state around Ana.
--    * Ioana -> Ana: pending friend request (shows up in Ana's inbox).
--    * Diana <-> Andreea: already friends (accepted).
--    * Ana blocked Dan: Dan never appears in Ana's feed, and vice versa.
-- ---------------------------------------------------------------------------
insert into public.friend_requests (id, from_user, to_user, status, created_at, responded_at) values
  ('de0c0000-0000-4000-b000-000000000001',
   'de0c0000-0000-4000-8000-000000000005', 'de0c0000-0000-4000-8000-000000000001',
   'pending', now() - interval '1 day', null),
  ('de0c0000-0000-4000-b000-000000000002',
   'de0c0000-0000-4000-8000-000000000007', 'de0c0000-0000-4000-8000-000000000003',
   'accepted', now() - interval '9 days', now() - interval '9 days')
on conflict do nothing;

insert into public.blocks (blocker, blocked, created_at) values
  ('de0c0000-0000-4000-8000-000000000001', 'de0c0000-0000-4000-8000-000000000016', now() - interval '4 days')
on conflict do nothing;

-- No daily_suggestions: the feed API (OC9) computes and persists them.

-- ---------------------------------------------------------------------------
-- Trust: recompute every profile with the database rules (migrations 0012/0020), so the
-- hand-set trust values above are replaced by scores consistent with the seeded history.
-- ---------------------------------------------------------------------------
select private.refresh_trust(id) from public.profiles;

commit;
