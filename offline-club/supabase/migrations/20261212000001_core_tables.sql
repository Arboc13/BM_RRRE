-- Offline Club: core tables (profiles, hobbies, groups, screen time, pairing codes).
-- RLS policies live in 20261212000003_rls.sql, RPCs in 20261212000004_rpc.sql.

-- Schema for internal helper functions. It is NOT exposed through the Supabase
-- Data API (PostgREST only exposes "public" by default), so the helpers can't be
-- called as RPCs, but RLS policies can still use them.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user, created by the onboarding flow.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                     uuid primary key references auth.users (id) on delete cascade,
  display_name           text not null check (char_length(display_name) between 1 and 60),
  -- Nullable until onboarding finishes; the feed only considers complete profiles.
  birth_date             date check (birth_date <= (current_date - interval '18 years')::date),
  gender                 text check (gender in ('M', 'F')),
  city                   text,
  lat                    double precision check (lat between -90 and 90),
  lng                    double precision check (lng between -180 and 180),
  social_style           text not null default 'middle'
                           check (social_style in ('introvert', 'middle', 'extrovert')),
  same_gender_only       boolean not null default false,
  age_range_years        smallint not null default 5 check (age_range_years between 1 and 20),
  -- Opt-in: show the shared phone habit on feed cards (only if both users allow it).
  share_habits           boolean not null default false,
  face_verified_at       timestamptz,
  trust_score            smallint not null default 0 check (trust_score between 0 and 100),
  -- Average daily screen time of the first week (minutes); private, used for P.
  baseline_daily_minutes integer check (baseline_daily_minutes >= 0),
  suspended              boolean not null default false,
  created_at             timestamptz not null default now()
);

comment on table public.profiles is
  'User profile. Readable by other users only through the public_profiles view '
  '(no exact location, no screen-time data, trust level instead of score).';
comment on column public.profiles.face_verified_at is
  'GDPR / biometrics promise: selfies, profile photos used for the check and face '
  'descriptors are NEVER stored. Only the timestamp of a successful face check is kept.';
comment on column public.profiles.baseline_daily_minutes is
  'Screen-time data: never exposed to other users.';

create index profiles_city_idx on public.profiles (city);

-- Users may not grant themselves trust, verification or un-suspend themselves.
-- These columns are written by the service role (scoring / trust jobs) or by
-- SECURITY DEFINER RPCs (e.g. public.mark_face_verified()).
create or replace function private.profiles_guard_protected_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.trust_score            := 0;
      new.face_verified_at       := null;
      new.baseline_daily_minutes := null;
      new.suspended              := false;
      new.created_at             := now();
    else
      new.id                     := old.id;
      new.trust_score            := old.trust_score;
      new.face_verified_at       := old.face_verified_at;
      new.baseline_daily_minutes := old.baseline_daily_minutes;
      new.suspended              := old.suspended;
      new.created_at             := old.created_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_protected_columns
  before insert or update on public.profiles
  for each row execute function private.profiles_guard_protected_columns();

-- ---------------------------------------------------------------------------
-- hobbies (catalog, filled by seed) and user_hobbies
-- ---------------------------------------------------------------------------
create table public.hobbies (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9_]+$'),
  name_ro    text not null,
  created_at timestamptz not null default now()
);

create table public.user_hobbies (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  hobby_id   uuid not null references public.hobbies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, hobby_id)
);

create index user_hobbies_hobby_idx on public.user_hobbies (hobby_id);

-- ---------------------------------------------------------------------------
-- groups and group_members
-- ---------------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  description text,
  hobby_id    uuid references public.hobbies (id) on delete set null,
  max_size    smallint not null default 8 check (max_size between 2 and 50),
  women_only  boolean not null default false,
  -- Quiet groups (calm activities) are preferred for introverts.
  quiet       boolean not null default false,
  city        text,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  -- Null for demo groups created by the team via seed.
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index groups_hobby_idx on public.groups (hobby_id);
create index groups_city_idx on public.groups (city);

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_idx on public.group_members (user_id);

-- The creator of a group is automatically its first member.
create or replace function private.groups_add_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.group_members (group_id, user_id)
    values (new.id, new.created_by)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger groups_add_creator_as_member
  after insert on public.groups
  for each row execute function private.groups_add_creator_as_member();

-- ---------------------------------------------------------------------------
-- screen_time_hourly: minutes per app per hour, sent by the Android app.
-- Per the spec only the user's top-10 apps are stored (enforced in
-- public.submit_screen_time). Private: readable only by its owner; scoring
-- runs server-side with the service role.
-- ---------------------------------------------------------------------------
create table public.screen_time_hourly (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  app_package  text not null check (char_length(app_package) between 1 and 255),
  -- e.g. games, social, video, music, language, fitness, photo (see OC10 templates).
  app_category text,
  day          date not null,
  hour         smallint not null check (hour between 0 and 23),
  minutes      smallint not null check (minutes between 0 and 60),
  created_at   timestamptz not null default now(),
  unique (user_id, app_package, day, hour)
);

comment on table public.screen_time_hourly is
  'Private screen-time profile (app x hour). Never shown to other users.';

create index screen_time_hourly_user_day_idx on public.screen_time_hourly (user_id, day);

-- ---------------------------------------------------------------------------
-- pairing_codes: short codes that link the Android app to a web account.
-- The Android app only has the anon key; it calls public.submit_screen_time
-- with the code, which acts as a device token until it expires.
-- ---------------------------------------------------------------------------
create table public.pairing_codes (
  id         uuid primary key default gen_random_uuid(),
  code       char(6) not null unique check (code ~ '^[A-Z0-9]{6}$'),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  -- First time the code was used by the Android app.
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

create index pairing_codes_user_idx on public.pairing_codes (user_id);
