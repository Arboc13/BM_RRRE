-- Offline Club v2 (OC22): the agreed feature list (docs/functionalitati.md).
--
--   places                   predefined places (public or paying partner), opening hours
--   activities (extended)    generated activities: category, format, min/max, place, women only,
--                            statuses open -> confirmed -> verified | cancelled; cancelled 3 h before
--                            the start if still under the minimum (deadline = starts_at - 3 h)
--   join_activity()          join within the seat limit; confirms at the minimum
--   leave_activity()         withdraw; late withdrawals are recorded (trust -5)
--   cancel_unfilled_activities()  cancels open activities still under the minimum 3 h before
--   activity_cards           read model for the feed: activity + place + seats + participants
--   activity_suggestions     the 5 (or 7) activities of the day per user
--   onboarding_answers       the initial questionnaire
--   profiles                 + max_activity_hour, gender 'X' ("prefer să nu spun")
--   friend_requests          only between people with a verified activity together
--
-- Existing migrations are not edited; old person-to-person columns and statuses stay valid.

-- ---------------------------------------------------------------------------
-- profiles: latest hour for activities and "prefer not to say".
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint profiles_gender_check;
alter table public.profiles
  add constraint profiles_gender_check check (gender in ('M', 'F', 'X'));

alter table public.profiles
  add column max_activity_hour smallint not null default 22
    check (max_activity_hour in (20, 22, 24));

comment on column public.profiles.max_activity_hour is
  'Latest hour the user can be at an activity (20, 22 or 24 = midnight). Activities must end by then.';

-- ---------------------------------------------------------------------------
-- places
-- ---------------------------------------------------------------------------
create table public.places (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 1 and 120),
  -- cafe, board_game_cafe, bar, park, sport, culture, library, coworking, music, other
  kind           text not null,
  -- Activity template keys this place suits (board-games, chess, film, karaoke, ...).
  activity_types text[] not null default '{}',
  address        text,
  neighborhood   text,
  city           text not null default 'Cluj-Napoca',
  lat            double precision not null check (lat between -90 and 90),
  lng            double precision not null check (lng between -180 and 180),
  -- {"mon": [["10:00", "22:00"]], "tue": [...], ...}; a missing day means closed.
  opening_hours  jsonb not null default '{}',
  -- Paying partner (shown as "partener"); otherwise a public place.
  is_partner     boolean not null default false,
  is_public      boolean not null default true,
  capacity       smallint check (capacity > 0),
  created_at     timestamptz not null default now()
);

create index places_city_idx on public.places (city);

comment on table public.places is
  'Predefined places checked by the team. Partners pay for promotion and are always labelled.';

alter table public.places enable row level security;
create policy places_select_all on public.places
  for select to anon, authenticated using (true);
grant select on public.places to anon, authenticated;
grant all on public.places to service_role;

-- ---------------------------------------------------------------------------
-- activities: generated activities.
-- ---------------------------------------------------------------------------
alter table public.activities drop constraint activities_status_check;
alter table public.activities
  add constraint activities_status_check
    check (status in ('proposed', 'accepted', 'open', 'confirmed', 'verified', 'cancelled'));

-- Generated activities have no creator.
alter table public.activities alter column created_by drop not null;

alter table public.activities
  add column category         text check (category in ('games', 'social', 'short-video', 'streaming', 'music')),
  add column format           text not null default 'group' check (format in ('one_on_one', 'group')),
  add column min_participants smallint not null default 2 check (min_participants >= 2),
  add column max_participants smallint not null default 6,
  add column duration_minutes smallint not null default 90 check (duration_minutes between 15 and 600),
  add column place_id         uuid references public.places (id) on delete set null,
  add column women_only       boolean not null default false,
  add column is_generated     boolean not null default false,
  add constraint activities_seats_check check (max_participants >= min_participants),
  add constraint activities_one_on_one_check check (format <> 'one_on_one' or max_participants = 2);

create index activities_open_idx on public.activities (status, starts_at) where status in ('open', 'confirmed');
create index activities_place_idx on public.activities (place_id);

-- The creator trigger must skip generated activities (no creator).
create or replace function private.activities_add_creator_as_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.activity_participants (activity_id, user_id)
    values (new.id, new.created_by)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

-- Women-only activities are visible to women only.
create or replace function private.can_see_women_only(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_user and gender = 'F');
$$;

-- Open generated activities are visible to every signed-in user who may join them.
create policy activities_select_open on public.activities
  for select to authenticated
  using (
    is_generated
    and status in ('open', 'confirmed')
    and starts_at > now()
    and (not women_only or private.can_see_women_only((select auth.uid())))
  );

-- Generated activities change only through the functions below (security definer):
-- users cannot create them, edit them (status, seats, place) or delete them.
create policy activities_insert_not_generated on public.activities
  as restrictive for insert to authenticated
  with check (not is_generated);
create policy activities_update_not_generated on public.activities
  as restrictive for update to authenticated
  using (not is_generated) with check (not is_generated);
create policy activities_delete_not_generated on public.activities
  as restrictive for delete to authenticated
  using (not is_generated);

-- Joining generated activities goes through join_activity() only.
drop policy activity_participants_insert on public.activity_participants;
create policy activity_participants_insert on public.activity_participants
  for insert to authenticated
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_id
        and not a.is_generated
        and a.status in ('proposed', 'accepted')
        and (
          (a.created_by = (select auth.uid())
            and not private.is_blocked_between(a.created_by, user_id))
          or (user_id = (select auth.uid())
            and a.group_id is not null
            and private.is_group_member(a.group_id, user_id))
        )
    )
  );

-- Withdrawing from a generated activity goes through leave_activity() only.
drop policy activity_participants_delete_self on public.activity_participants;
create policy activity_participants_delete_self on public.activity_participants
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and confirmed_at is null
    and not exists (select 1 from public.activities a where a.id = activity_id and a.is_generated)
  );

-- ---------------------------------------------------------------------------
-- activity_withdrawals: who left and whether it was late (< 3 h before), for trust (-5).
-- ---------------------------------------------------------------------------
create table public.activity_withdrawals (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  late        boolean not null,
  at          timestamptz not null default now(),
  primary key (activity_id, user_id, at)
);

alter table public.activity_withdrawals enable row level security;
create policy activity_withdrawals_select_own on public.activity_withdrawals
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.activity_withdrawals to authenticated;
grant all on public.activity_withdrawals to service_role;

-- ---------------------------------------------------------------------------
-- join_activity: join within the seat limit. Returns the activity status.
-- Errors: P0001 with a Romanian message (shown as is by the site).
-- ---------------------------------------------------------------------------
create or replace function public.join_activity(p_activity uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_act    public.activities%rowtype;
  v_count  int;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if private.is_suspended(v_user) then
    raise exception 'Contul tău e suspendat.';
  end if;

  select * into v_act from public.activities where id = p_activity for update;
  if not found or not v_act.is_generated then
    raise exception 'Activitatea nu există.';
  end if;
  if v_act.status not in ('open', 'confirmed') or v_act.starts_at <= now() then
    raise exception 'Activitatea nu mai primește înscrieri.';
  end if;
  if v_act.women_only and not private.can_see_women_only(v_user) then
    raise exception 'Activitatea e doar pentru femei.';
  end if;
  if exists (
    select 1 from public.activity_participants ap
     where ap.activity_id = p_activity and private.is_blocked_between(ap.user_id, v_user)
  ) then
    raise exception 'Nu te poți înscrie la această activitate.';
  end if;

  select count(*) into v_count from public.activity_participants where activity_id = p_activity;
  if exists (select 1 from public.activity_participants where activity_id = p_activity and user_id = v_user) then
    return v_act.status;
  end if;
  if v_count >= v_act.max_participants then
    raise exception 'Nu mai sunt locuri.';
  end if;

  insert into public.activity_participants (activity_id, user_id) values (p_activity, v_user);

  if v_act.status = 'open' and v_count + 1 >= v_act.min_participants then
    update public.activities set status = 'confirmed' where id = p_activity;
    return 'confirmed';
  end if;
  return v_act.status;
end;
$$;

-- ---------------------------------------------------------------------------
-- leave_activity: withdraw before the start. Under 3 h before it counts as late.
-- A confirmed activity that falls under the minimum goes back to open.
-- ---------------------------------------------------------------------------
create or replace function public.leave_activity(p_activity uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_act   public.activities%rowtype;
  v_count int;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_act from public.activities where id = p_activity for update;
  if not found or not v_act.is_generated then
    raise exception 'Activitatea nu există.';
  end if;
  if v_act.starts_at <= now() or v_act.status not in ('open', 'confirmed') then
    raise exception 'Nu te mai poți retrage de la această activitate.';
  end if;

  delete from public.activity_participants where activity_id = p_activity and user_id = v_user;
  if not found then
    return v_act.status;
  end if;
  insert into public.activity_withdrawals (activity_id, user_id, late)
  values (p_activity, v_user, now() >= v_act.starts_at - interval '3 hours');

  select count(*) into v_count from public.activity_participants where activity_id = p_activity;
  if v_act.status = 'confirmed' and v_count < v_act.min_participants then
    update public.activities set status = 'open' where id = p_activity;
    return 'open';
  end if;
  return v_act.status;
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_unfilled_activities: open activities still under the minimum at the
-- cancel deadline become cancelled. Safe to call often (the feed calls it).
-- Returns how many were cancelled.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_unfilled_activities()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.activities a
     set status = 'cancelled'
   where a.is_generated
     and a.status = 'open'
     and now() >= a.starts_at - interval '3 hours'
     and (select count(*) from public.activity_participants ap where ap.activity_id = a.id) < a.min_participants;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- activity_cards: everything a feed card needs, for activities the viewer may
-- see (open/confirmed generated ones, or ones they take part in). Participants
-- appear with display name and trust level only.
-- ---------------------------------------------------------------------------
create or replace view public.activity_cards
with (security_invoker = false) as
select
  a.id,
  a.title,
  a.template_key,
  a.category,
  a.format,
  a.status,
  a.starts_at,
  a.duration_minutes,
  a.starts_at - interval '3 hours' as cancel_deadline,
  a.min_participants,
  a.max_participants,
  a.women_only,
  a.place_id,
  pl.name         as place_name,
  pl.kind         as place_kind,
  pl.neighborhood as place_neighborhood,
  pl.address      as place_address,
  pl.lat          as place_lat,
  pl.lng          as place_lng,
  pl.is_partner   as place_is_partner,
  (select count(*) from public.activity_participants ap where ap.activity_id = a.id)::int as joined_count,
  private.is_activity_participant(a.id, auth.uid()) as i_joined,
  coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id,
             'display_name', p.display_name,
             'trust_level', case
               when p.trust_score >= 85 then 'core'
               when p.trust_score >= 60 then 'trusted'
               when p.trust_score >= 30 then 'verified'
               else 'new' end)
             order by ap.joined_at)
      from public.activity_participants ap
      join public.profiles p on p.id = ap.user_id
     where ap.activity_id = a.id
  ), '[]'::jsonb) as participants
from public.activities a
left join public.places pl on pl.id = a.place_id
where auth.uid() is not null
  and a.is_generated
  and (
    private.is_activity_participant(a.id, auth.uid())
    or (a.status in ('open', 'confirmed') and a.starts_at > now()
        and (not a.women_only or private.can_see_women_only(auth.uid())))
  );

revoke all on public.activity_cards from anon, public;
grant select on public.activity_cards to authenticated;

-- ---------------------------------------------------------------------------
-- activity_suggestions: the activities of the day per user (5, or 7 after the
-- "no phone" challenge). Written server-side; users read their own.
-- ---------------------------------------------------------------------------
create table public.activity_suggestions (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  day         date not null default current_date,
  rank        smallint not null check (rank between 1 and 7),
  activity_id uuid not null references public.activities (id) on delete cascade,
  score       numeric(6, 4),
  -- Why we suggest it, e.g. {"habit": "games", "habit_minutes": 75, "km": 0.6}.
  reason      jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  primary key (user_id, day, rank),
  unique (user_id, day, activity_id)
);

alter table public.activity_suggestions enable row level security;
create policy activity_suggestions_select_own on public.activity_suggestions
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.activity_suggestions to authenticated;
grant all on public.activity_suggestions to service_role;

-- ---------------------------------------------------------------------------
-- onboarding_answers: the initial questionnaire (used for habits until the
-- phone has 3 days of data).
-- ---------------------------------------------------------------------------
create table public.onboarding_answers (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  -- Categories the user says they spend time on: games, social, short-video, streaming, music.
  categories    text[] not null default '{}'
                  check (categories <@ array['games', 'social', 'short-video', 'streaming', 'music']::text[]),
  -- [{"category": "games", "from_hour": 18, "to_hour": 20, "days": [1, 2, 3, 4]}], days 1 = Monday.
  time_windows  jsonb not null default '[]' check (jsonb_typeof(time_windows) = 'array'),
  -- Categories the user wants to spend less time on.
  want_less     text[] not null default '{}'
                  check (want_less <@ array['games', 'social', 'short-video', 'streaming', 'music']::text[]),
  updated_at    timestamptz not null default now()
);

alter table public.onboarding_answers enable row level security;
create policy onboarding_answers_select_own on public.onboarding_answers
  for select to authenticated using (user_id = (select auth.uid()));
create policy onboarding_answers_insert_own on public.onboarding_answers
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy onboarding_answers_update_own on public.onboarding_answers
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.onboarding_answers to authenticated;
grant all on public.onboarding_answers to service_role;

-- ---------------------------------------------------------------------------
-- Friendship only after a verified activity together.
-- ---------------------------------------------------------------------------
create or replace function private.shared_verified_activity(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.activity_participants x
      join public.activity_participants y on y.activity_id = x.activity_id
      join public.activities a on a.id = x.activity_id
     where x.user_id = p_a and y.user_id = p_b and a.status = 'verified'
  );
$$;

drop policy friend_requests_insert_sender on public.friend_requests;
create policy friend_requests_insert_sender on public.friend_requests
  for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and status = 'pending'
    and not private.is_suspended(from_user)
    and not private.is_blocked_between(from_user, to_user)
    and private.shared_verified_activity(from_user, to_user)
  );

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function private.can_see_women_only(uuid)           from public;
revoke all on function private.shared_verified_activity(uuid, uuid) from public;
grant execute on function private.can_see_women_only(uuid)         to authenticated, service_role;
grant execute on function private.shared_verified_activity(uuid, uuid) to authenticated, service_role;

revoke all on function public.join_activity(uuid)          from public, anon;
revoke all on function public.leave_activity(uuid)         from public, anon;
revoke all on function public.cancel_unfilled_activities() from public, anon;
grant execute on function public.join_activity(uuid)          to authenticated;
grant execute on function public.leave_activity(uuid)         to authenticated;
grant execute on function public.cancel_unfilled_activities() to authenticated, service_role;
