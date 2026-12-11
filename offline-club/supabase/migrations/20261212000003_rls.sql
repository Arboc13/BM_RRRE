-- Offline Club: Row Level Security.
-- Principles:
--   * users read/write their own rows;
--   * other users' profiles are read through public.public_profiles only
--     (no exact location, no birth date, no screen-time data, level not score);
--   * screen_time_hourly is readable only by its owner; scoring runs with the
--     service role (which bypasses RLS);
--   * reports are visible only to the reporter, never to the reported user;
--   * impressions are public positive tags (all authenticated users);
--   * activities / participants are visible to participants (and group members
--     for group activities).

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies don't recurse through RLS).
-- They live in the non-exposed "private" schema.
-- ---------------------------------------------------------------------------
create or replace function private.is_activity_participant(p_activity uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.activity_participants ap
    where ap.activity_id = p_activity and ap.user_id = p_user
  );
$$;

create or replace function private.is_group_member(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group and gm.user_id = p_user
  );
$$;

create or replace function private.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker = p_a and b.blocked = p_b)
       or (b.blocker = p_b and b.blocked = p_a)
  );
$$;

create or replace function private.is_suspended(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.suspended from public.profiles p where p.id = p_user), false);
$$;

-- Women-only groups accept only women; full groups accept nobody.
create or replace function private.can_join_group(p_group uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.groups g
    join public.profiles p on p.id = p_user
    where g.id = p_group
      and not p.suspended
      and (not g.women_only or p.gender = 'F')
      and (select count(*) from public.group_members gm where gm.group_id = g.id) < g.max_size
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_activity_participant(uuid, uuid) to authenticated, service_role;
grant execute on function private.is_group_member(uuid, uuid)         to authenticated, service_role;
grant execute on function private.is_blocked_between(uuid, uuid)      to authenticated, service_role;
grant execute on function private.is_suspended(uuid)                  to authenticated, service_role;
grant execute on function private.can_join_group(uuid, uuid)          to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere.
-- ---------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.hobbies               enable row level security;
alter table public.user_hobbies          enable row level security;
alter table public.groups                enable row level security;
alter table public.group_members         enable row level security;
alter table public.screen_time_hourly    enable row level security;
alter table public.pairing_codes         enable row level security;
alter table public.friend_requests       enable row level security;
alter table public.blocks                enable row level security;
alter table public.activities            enable row level security;
alter table public.activity_participants enable row level security;
alter table public.impressions           enable row level security;
alter table public.reports               enable row level security;
alter table public.daily_suggestions     enable row level security;

-- ---------------------------------------------------------------------------
-- profiles: own row only on the base table.
-- ---------------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- No delete policy: account deletion cascades from auth.users.

-- Public card/profile data for other users. Runs with the view owner's rights
-- (bypasses profiles RLS on purpose) and exposes only safe columns: no lat/lng,
-- no birth date (age only), no baseline_daily_minutes, trust level not score.
-- Suspended users and users blocked in either direction are hidden.
create or replace view public.public_profiles
with (security_invoker = false) as
select
  p.id,
  p.display_name,
  date_part('year', age(p.birth_date))::int as age,
  p.gender,
  p.city,
  p.social_style,
  p.share_habits,
  p.face_verified_at is not null as face_verified,
  -- Levels (spec): Nou 0-29, Verificat 30-59, De incredere 60-84, Membru de baza 85-100.
  case
    when p.trust_score >= 85 then 'core'
    when p.trust_score >= 60 then 'trusted'
    when p.trust_score >= 30 then 'verified'
    else 'new'
  end as trust_level,
  p.created_at
from public.profiles p
where not p.suspended
  and auth.uid() is not null
  and not private.is_blocked_between(auth.uid(), p.id);

revoke all on public.public_profiles from anon, public;
grant select on public.public_profiles to authenticated;

-- ---------------------------------------------------------------------------
-- hobbies: public catalog, read-only (written by seed / service role).
-- ---------------------------------------------------------------------------
create policy hobbies_select_all on public.hobbies
  for select to anon, authenticated using (true);

-- user_hobbies: shared hobbies are shown on cards.
create policy user_hobbies_select_auth on public.user_hobbies
  for select to authenticated using (true);
create policy user_hobbies_insert_own on public.user_hobbies
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy user_hobbies_delete_own on public.user_hobbies
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- groups / group_members
-- ---------------------------------------------------------------------------
create policy groups_select_auth on public.groups
  for select to authenticated using (true);
create policy groups_insert_own on public.groups
  for insert to authenticated
  with check (created_by = (select auth.uid()) and not private.is_suspended((select auth.uid())));
create policy groups_update_own on public.groups
  for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy groups_delete_own on public.groups
  for delete to authenticated using (created_by = (select auth.uid()));

create policy group_members_select_auth on public.group_members
  for select to authenticated using (true);
create policy group_members_insert_self on public.group_members
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_join_group(group_id, user_id));
create policy group_members_delete_self on public.group_members
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- screen_time_hourly: owner only. The Android app writes through the
-- public.submit_screen_time RPC; direct writes are allowed for the owner
-- (e.g. the iPhone screenshot import).
-- ---------------------------------------------------------------------------
create policy screen_time_select_own on public.screen_time_hourly
  for select to authenticated using (user_id = (select auth.uid()));
create policy screen_time_insert_own on public.screen_time_hourly
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy screen_time_update_own on public.screen_time_hourly
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy screen_time_delete_own on public.screen_time_hourly
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- pairing_codes: owner can list and revoke; codes are created by
-- public.create_pairing_code().
-- ---------------------------------------------------------------------------
create policy pairing_codes_select_own on public.pairing_codes
  for select to authenticated using (user_id = (select auth.uid()));
create policy pairing_codes_delete_own on public.pairing_codes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- friend_requests: visible to sender and recipient. Only the recipient
-- answers; the sender may withdraw (delete) a request.
-- ---------------------------------------------------------------------------
create policy friend_requests_select_party on public.friend_requests
  for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
create policy friend_requests_insert_sender on public.friend_requests
  for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and status = 'pending'
    and not private.is_suspended(from_user)
    and not private.is_blocked_between(from_user, to_user)
  );
create policy friend_requests_update_recipient on public.friend_requests
  for update to authenticated
  using (to_user = (select auth.uid()))
  with check (to_user = (select auth.uid()) and status in ('accepted', 'declined'));
create policy friend_requests_delete_sender on public.friend_requests
  for delete to authenticated using (from_user = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- blocks: private to the blocker.
-- ---------------------------------------------------------------------------
create policy blocks_select_own on public.blocks
  for select to authenticated using (blocker = (select auth.uid()));
create policy blocks_insert_own on public.blocks
  for insert to authenticated with check (blocker = (select auth.uid()));
create policy blocks_delete_own on public.blocks
  for delete to authenticated using (blocker = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- activities: creator, participants, and (for group activities) group members.
-- ---------------------------------------------------------------------------
create policy activities_select_involved on public.activities
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or private.is_activity_participant(id, (select auth.uid()))
    or (group_id is not null and private.is_group_member(group_id, (select auth.uid())))
  );
create policy activities_insert_own on public.activities
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and not private.is_suspended(created_by)
    and (group_id is null or private.is_group_member(group_id, created_by))
  );
-- Participants can accept / cancel; 'verified' is blocked by a trigger.
create policy activities_update_involved on public.activities
  for update to authenticated
  using (
    created_by = (select auth.uid())
    or private.is_activity_participant(id, (select auth.uid()))
  )
  with check (
    created_by = (select auth.uid())
    or private.is_activity_participant(id, (select auth.uid()))
  );
create policy activities_delete_creator on public.activities
  for delete to authenticated
  using (created_by = (select auth.uid()) and status in ('proposed', 'cancelled'));

-- ---------------------------------------------------------------------------
-- activity_participants
-- confirm_code is hidden with column privileges: authenticated users can only
-- select/insert the non-secret columns. Always select explicit columns from
-- this table (select=* fails). Codes: public.my_confirm_code(),
-- public.confirm_activity_code().
-- ---------------------------------------------------------------------------
revoke select, insert, update on public.activity_participants from anon, authenticated;
grant select (activity_id, user_id, confirmed_at, no_show, joined_at)
  on public.activity_participants to authenticated;
grant insert (activity_id, user_id) on public.activity_participants to authenticated;

create policy activity_participants_select_involved on public.activity_participants
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_activity_participant(activity_id, (select auth.uid()))
  );
-- The creator invites people (not blocked); anyone joins a group activity of
-- a group they belong to.
create policy activity_participants_insert on public.activity_participants
  for insert to authenticated
  with check (
    exists (
      select 1 from public.activities a
      where a.id = activity_id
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
create policy activity_participants_delete_self on public.activity_participants
  for delete to authenticated
  using (user_id = (select auth.uid()) and confirmed_at is null);

-- ---------------------------------------------------------------------------
-- impressions: public; only between participants of a verified activity.
-- ---------------------------------------------------------------------------
create policy impressions_select_auth on public.impressions
  for select to authenticated using (true);
create policy impressions_insert_participant on public.impressions
  for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and private.is_activity_participant(activity_id, from_user)
    and private.is_activity_participant(activity_id, to_user)
    and exists (
      select 1 from public.activities a
      where a.id = activity_id and a.status = 'verified'
    )
  );
create policy impressions_delete_own on public.impressions
  for delete to authenticated using (from_user = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- reports: reporter only. Never readable by the reported user. Moderation
-- (status changes) uses the service role.
-- ---------------------------------------------------------------------------
create policy reports_select_reporter on public.reports
  for select to authenticated using (reporter = (select auth.uid()));
create policy reports_insert_reporter on public.reports
  for insert to authenticated
  with check (reporter = (select auth.uid()) and status = 'open');

-- ---------------------------------------------------------------------------
-- daily_suggestions: owner reads; written by the feed API with the service role.
-- ---------------------------------------------------------------------------
create policy daily_suggestions_select_own on public.daily_suggestions
  for select to authenticated using (user_id = (select auth.uid()));
