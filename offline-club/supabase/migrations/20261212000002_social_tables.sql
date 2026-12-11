-- Offline Club: social tables (friend requests, blocks, activities, impressions,
-- reports, daily suggestions). Depends on 20261212000001_core_tables.sql.

-- ---------------------------------------------------------------------------
-- friend_requests. Accepted in either direction = friends.
-- Declined within the last 30 days (responded_at) is excluded by the feed filter.
-- ---------------------------------------------------------------------------
create table public.friend_requests (
  id           uuid primary key default gen_random_uuid(),
  from_user    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user      uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending'
                 check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (from_user <> to_user)
);

create index friend_requests_to_user_idx on public.friend_requests (to_user, status);
create index friend_requests_from_user_idx on public.friend_requests (from_user, status);
-- At most one open request per direction.
create unique index friend_requests_one_pending_idx
  on public.friend_requests (from_user, to_user) where status = 'pending';

-- Sender/recipient are immutable; responded_at is stamped when status changes.
create or replace function private.friend_requests_on_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.from_user  := old.from_user;
  new.to_user    := old.to_user;
  new.created_at := old.created_at;
  if new.status is distinct from old.status then
    new.responded_at := now();
  end if;
  return new;
end;
$$;

create trigger friend_requests_on_update
  before update on public.friend_requests
  for each row execute function private.friend_requests_on_update();

-- ---------------------------------------------------------------------------
-- blocks (private: only the blocker sees them)
-- ---------------------------------------------------------------------------
create table public.blocks (
  blocker    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create index blocks_blocked_idx on public.blocks (blocked);

-- ---------------------------------------------------------------------------
-- activities and activity_participants
-- Safety rules (first meeting with someone new only in a public place, after
-- 22:00 only group/online) are applied by the templates module (OC10).
-- ---------------------------------------------------------------------------
create table public.activities (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 1 and 120),
  template_key    text,
  starts_at       timestamptz not null,
  place_name      text,
  is_public_place boolean not null default true,
  group_id        uuid references public.groups (id) on delete cascade,
  created_by      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status          text not null default 'proposed'
                    check (status in ('proposed', 'accepted', 'verified', 'cancelled')),
  -- Activity chat closes 24h after the activity (defaults to starts_at + 24h).
  chat_closes_at  timestamptz,
  created_at      timestamptz not null default now()
);

create index activities_created_by_idx on public.activities (created_by);
create index activities_group_idx on public.activities (group_id);
create index activities_starts_at_idx on public.activities (starts_at);

create or replace function private.activities_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if new.starts_at is distinct from old.starts_at
       and new.chat_closes_at is not distinct from old.chat_closes_at then
      new.chat_closes_at := null; -- recompute below
    end if;
  end if;

  -- 'verified' is only reachable through public.confirm_activity_code().
  if current_user in ('anon', 'authenticated')
     and new.status = 'verified'
     and (tg_op = 'INSERT' or old.status <> 'verified') then
    raise exception 'activities can only be verified by exchanging confirmation codes';
  end if;

  if new.chat_closes_at is null then
    new.chat_closes_at := new.starts_at + interval '24 hours';
  end if;
  return new;
end;
$$;

create trigger activities_before_write
  before insert or update on public.activities
  for each row execute function private.activities_before_write();

create table public.activity_participants (
  activity_id  uuid not null references public.activities (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- 4-digit code this participant shows to the others. Secret: column-level
  -- grants hide it; read your own via public.my_confirm_code().
  confirm_code char(4) not null
                 default lpad((floor(random() * 10000))::int::text, 4, '0')
                 check (confirm_code ~ '^[0-9]{4}$'),
  -- Set when this participant entered another participant's code.
  confirmed_at timestamptz,
  no_show      boolean not null default false,
  joined_at    timestamptz not null default now(),
  primary key (activity_id, user_id)
);

create index activity_participants_user_idx on public.activity_participants (user_id);

-- The creator of an activity is automatically a participant.
create or replace function private.activities_add_creator_as_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity_participants (activity_id, user_id)
  values (new.id, new.created_by)
  on conflict do nothing;
  return new;
end;
$$;

create trigger activities_add_creator_as_participant
  after insert on public.activities
  for each row execute function private.activities_add_creator_as_participant();

-- ---------------------------------------------------------------------------
-- impressions: 1-3 positive tags from a fixed list, public.
-- Tags are stable slugs; the web app maps them to Romanian labels.
-- ---------------------------------------------------------------------------
create table public.impressions (
  id          uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  from_user   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user     uuid not null references public.profiles (id) on delete cascade,
  tags        text[] not null check (
                cardinality(tags) between 1 and 3
                and tags <@ array[
                  'punctual',       -- punctual
                  'easy_to_talk',   -- ușor de vorbit cu el/ea
                  'good_at_chess',  -- bun la șah
                  'good_energy',    -- energie bună
                  'organized',      -- organizat
                  'friendly',       -- prietenos
                  'good_listener',  -- ascultă cu atenție
                  'funny',          -- cu umor
                  'respectful',     -- respectuos
                  'helpful',        -- săritor
                  'team_player',    -- bun coechipier
                  'open_minded'     -- deschis la idei noi
                ]::text[]
              ),
  created_at  timestamptz not null default now(),
  unique (activity_id, from_user, to_user),
  check (from_user <> to_user)
);

create index impressions_to_user_idx on public.impressions (to_user);

-- ---------------------------------------------------------------------------
-- reports: private, go to moderation. Trust score drops only after a report
-- is confirmed by moderation (status = 'confirmed', set with the service role).
-- ---------------------------------------------------------------------------
create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  activity_id uuid references public.activities (id) on delete set null,
  reporter    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported    uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(reason) between 1 and 2000),
  status      text not null default 'open'
                check (status in ('open', 'confirmed', 'dismissed')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  check (reporter <> reported)
);

create index reports_reported_idx on public.reports (reported, status);
create index reports_reporter_idx on public.reports (reporter);

-- ---------------------------------------------------------------------------
-- daily_suggestions: the 10 cards of the day, persisted so the feed is stable.
-- Written server-side (service role) by the feed API; users read their own.
-- ---------------------------------------------------------------------------
create table public.daily_suggestions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  day                   date not null default current_date,
  rank                  smallint not null check (rank between 1 and 10),
  kind                  text not null check (kind in ('person', 'group')),
  target_user_id        uuid references public.profiles (id) on delete cascade,
  target_group_id       uuid references public.groups (id) on delete cascade,
  score                 numeric(6, 4),
  proposed_template_key text,
  created_at            timestamptz not null default now(),
  -- The unique index on (user_id, day, rank) also serves lookups by (user_id, day).
  unique (user_id, day, rank),
  check (
    (kind = 'person' and target_user_id is not null and target_group_id is null)
    or (kind = 'group' and target_group_id is not null and target_user_id is null)
  ),
  check (target_user_id is distinct from user_id)
);

-- Supports the visibility guarantee ("how many feeds did X appear in today").
create index daily_suggestions_target_user_idx on public.daily_suggestions (target_user_id, day);
