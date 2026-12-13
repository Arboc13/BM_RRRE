-- OutThere (OC72): onboarding v2.
--
--   profiles            + first_name, last_name, username (unique), phone (E.164);
--                       max_activity_hour is now any hour 18..24 (24 = no curfew)
--   onboarding_answers  + target_apps, daily_goal_minutes, free_windows
--
-- All new profiles columns stay private: public_profiles (20261212000003) lists its
-- columns explicitly and is not changed, so other users still see only display_name,
-- which the form now fills with the first name. Row access is the existing own-row
-- RLS; authenticated already has table-level insert/update on both tables
-- (20261212000005, 20261212000008), so no new grants are needed.
-- Columns are nullable: existing accounts fill them when they go through the form again.

-- ---------------------------------------------------------------------------
-- profiles: names, username, phone.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists first_name text check (char_length(first_name) between 1 and 40),
  add column if not exists last_name  text check (char_length(last_name) between 1 and 60),
  add column if not exists username   text check (username ~ '^[a-z0-9_.]{3,20}$'),
  add column if not exists phone      text check (phone ~ '^\+[1-9][0-9]{7,14}$');

-- A taken username fails the save with 23505 on this index; the app shows a field error.
create unique index if not exists profiles_username_key on public.profiles (username);

comment on column public.profiles.first_name is
  'Shown to other users (copied into display_name by the onboarding form).';
comment on column public.profiles.last_name is 'Private: never exposed to other users.';
comment on column public.profiles.username is
  'Unique handle, lower case a-z 0-9 _ . (3-20). Private for now (not in public_profiles).';
comment on column public.profiles.phone is
  'Private, E.164 (+40712345678). Not verified (no SMS).';

-- ---------------------------------------------------------------------------
-- profiles: curfew. Any whole hour 18..24; 24 = "Fără oră limită". The functions
-- reading the column (activity generation, suggestions) already treat it as an hour.
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_max_activity_hour_check;
alter table public.profiles
  add constraint profiles_max_activity_hour_check check (max_activity_hour between 18 and 24);

comment on column public.profiles.max_activity_hour is
  'Latest hour the user can be at an activity (18..24; 24 = no curfew). Activities must end by then.';

-- ---------------------------------------------------------------------------
-- onboarding_answers: apps to cut down on, daily goal, free time.
-- ---------------------------------------------------------------------------
alter table public.onboarding_answers
  add column if not exists target_apps text[] not null default '{}'
    check (target_apps <@ array['instagram', 'facebook', 'tiktok', 'youtube', 'snapchat',
                                'reddit', 'x', 'netflix', 'twitch', 'games']::text[]),
  add column if not exists daily_goal_minutes smallint
    check (daily_goal_minutes between 15 and 720),
  add column if not exists free_windows jsonb not null default '[]'
    check (jsonb_typeof(free_windows) = 'array');

comment on column public.onboarding_answers.target_apps is
  'Apps the user wants to use less (ids of TARGET_APPS in app/onboarding/questionnaire.ts). '
  'categories and want_less are derived from them by the form.';
comment on column public.onboarding_answers.daily_goal_minutes is
  'Daily phone-time goal in minutes (15..720, multiples of 15 in the form).';
comment on column public.onboarding_answers.free_windows is
  'When the user is free: [{"from_hour": 18, "to_hour": 22, "days": [1, 2, 3, 4, 5]}], days 1 = Monday.';
