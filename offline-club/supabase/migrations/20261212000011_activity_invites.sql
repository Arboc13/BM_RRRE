-- Offline Club (OC42): invite friends to an activity, plus a public verified-activity count.
--
--   activity_invites            who invited whom to which activity (pending/accepted/declined)
--   invite_to_activity()        a participant invites an accepted friend while seats are left
--   respond_invite()            the invited friend accepts (joins via join_activity) or declines
--   verified_activity_count()   number of verified activities of a user, for public profiles
--                               (replaces a service-role count in /api/impressions/summary)
--
-- Impressions, reports, blocks and friend requests need nothing new: the RLS policies from
-- 0003/0008 already let a participant of a verified activity (generated ones included) insert
-- impressions and friend requests directly with their own session.
--
-- Idempotent: safe to run again in the Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- activity_invites
-- ---------------------------------------------------------------------------
create table if not exists public.activity_invites (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.activities (id) on delete cascade,
  from_user    uuid not null references public.profiles (id) on delete cascade,
  to_user      uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending'
                 check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  -- One invite per inviter, friend and activity: inviting again does not spam.
  unique (activity_id, from_user, to_user),
  check (from_user <> to_user)
);

create index if not exists activity_invites_to_user_idx on public.activity_invites (to_user, status);
create index if not exists activity_invites_from_user_idx on public.activity_invites (from_user, activity_id);

comment on table public.activity_invites is
  'Invitations from a participant to an accepted friend. Written only by invite_to_activity() and respond_invite().';

alter table public.activity_invites enable row level security;

-- Parties see their own invites; writes go through the functions below only.
drop policy if exists activity_invites_select_party on public.activity_invites;
create policy activity_invites_select_party on public.activity_invites
  for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

revoke all on public.activity_invites from anon, authenticated;
grant select on public.activity_invites to authenticated;
grant all on public.activity_invites to service_role;

-- ---------------------------------------------------------------------------
-- private.are_friends: an accepted friend request in either direction.
-- ---------------------------------------------------------------------------
create or replace function private.are_friends(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friend_requests fr
     where fr.status = 'accepted'
       and ((fr.from_user = p_a and fr.to_user = p_b) or (fr.from_user = p_b and fr.to_user = p_a))
  );
$$;

revoke all on function private.are_friends(uuid, uuid) from public;
grant execute on function private.are_friends(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- invite_to_activity: the caller (a participant) invites an accepted friend.
-- Returns the invite id. Inviting the same friend again returns the existing invite.
-- Errors: P0001 with a Romanian message (shown as is by the site).
-- ---------------------------------------------------------------------------
create or replace function public.invite_to_activity(p_activity uuid, p_friend uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_act   public.activities%rowtype;
  v_count int;
  v_id    uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_friend is null or p_friend = v_user then
    raise exception 'Alege un prieten.';
  end if;
  if private.is_suspended(v_user) then
    raise exception 'Contul tău e suspendat.';
  end if;

  select * into v_act from public.activities where id = p_activity;
  if not found or not v_act.is_generated then
    raise exception 'Activitatea nu există.';
  end if;
  if not private.is_activity_participant(p_activity, v_user) then
    raise exception 'Poți invita doar la activitățile la care ești înscris.';
  end if;
  if v_act.status not in ('open', 'confirmed') or v_act.starts_at <= now() then
    raise exception 'Activitatea nu mai primește înscrieri.';
  end if;
  if not private.are_friends(v_user, p_friend) then
    raise exception 'Poți invita doar prieteni.';
  end if;
  if private.is_blocked_between(v_user, p_friend) or private.is_suspended(p_friend) then
    raise exception 'Nu poți invita această persoană.';
  end if;
  if v_act.women_only and not private.can_see_women_only(p_friend) then
    raise exception 'Activitatea e doar pentru femei.';
  end if;
  if private.is_activity_participant(p_activity, p_friend) then
    raise exception 'E deja înscris la activitate.';
  end if;

  select id into v_id from public.activity_invites
   where activity_id = p_activity and from_user = v_user and to_user = p_friend;
  if found then
    return v_id;
  end if;

  select count(*) into v_count from public.activity_participants where activity_id = p_activity;
  if v_count >= v_act.max_participants then
    raise exception 'Nu mai sunt locuri.';
  end if;

  insert into public.activity_invites (activity_id, from_user, to_user)
  values (p_activity, v_user, p_friend)
  on conflict (activity_id, from_user, to_user) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.activity_invites
     where activity_id = p_activity and from_user = v_user and to_user = p_friend;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- respond_invite: the invited user accepts or declines.
-- Accept joins through public.join_activity (same rules: seats, status, start time,
-- women only, blocks, suspension) and returns the activity status; a failed join rolls
-- the whole call back and its Romanian message reaches the site. Decline returns 'declined'.
-- Other pending invites of the caller to the same activity follow the answer.
-- ---------------------------------------------------------------------------
create or replace function public.respond_invite(p_invite uuid, p_accept boolean)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_inv    public.activity_invites%rowtype;
  v_status text;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_inv from public.activity_invites where id = p_invite for update;
  if not found or v_inv.to_user <> v_user then
    raise exception 'Invitația nu există.';
  end if;

  if coalesce(p_accept, false) then
    if v_inv.status = 'declined' then
      raise exception 'Ai refuzat deja invitația.';
    end if;
    -- Idempotent: join_activity returns the current status if already joined.
    v_status := public.join_activity(v_inv.activity_id);
    update public.activity_invites
       set status = 'accepted', responded_at = now()
     where to_user = v_user and activity_id = v_inv.activity_id and status = 'pending';
    return v_status;
  end if;

  if v_inv.status = 'accepted' then
    raise exception 'Ai acceptat deja invitația.';
  end if;
  update public.activity_invites
     set status = 'declined', responded_at = now()
   where to_user = v_user and activity_id = v_inv.activity_id and status = 'pending';
  return 'declined';
end;
$$;

-- ---------------------------------------------------------------------------
-- verified_activity_count: public profile stat (a count only, no activity details).
-- Hidden (0) for users blocked in either direction, like public_profiles.
-- ---------------------------------------------------------------------------
create or replace function public.verified_activity_count(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null or private.is_blocked_between(auth.uid(), p_user) then 0
    else (
      select count(*)::int
        from public.activity_participants ap
        join public.activities a on a.id = ap.activity_id
       where ap.user_id = p_user and a.status = 'verified'
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.invite_to_activity(uuid, uuid)   from public, anon;
revoke all on function public.respond_invite(uuid, boolean)    from public, anon;
revoke all on function public.verified_activity_count(uuid)    from public, anon;
grant execute on function public.invite_to_activity(uuid, uuid) to authenticated;
grant execute on function public.respond_invite(uuid, boolean)  to authenticated;
grant execute on function public.verified_activity_count(uuid)  to authenticated;
