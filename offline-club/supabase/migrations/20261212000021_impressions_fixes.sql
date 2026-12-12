-- OutThere (OC42 review): impressions, friend requests and the verified-activity count need
-- both people to have actually attended, not just to have joined.
--
--   private.attended_verified(activity, user)  the user confirmed with a code (confirmed_at set,
--                                              not a no-show) in that activity, and it is verified
--   impressions_insert_participant             both sides attended (was: both joined)
--   private.shared_verified_activity()         both attended the same verified activity; used by
--                                              friend_requests_insert_sender (0008), so friendship
--                                              and with it activity invites (0011) follow
--   public.verified_activity_count()           counts attended verified activities only
--
-- Idempotent: safe on a DB with 0001-0013 applied and on a fresh one in order.

create or replace function private.attended_verified(p_activity uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.activity_participants ap
      join public.activities a on a.id = ap.activity_id
     where ap.activity_id = p_activity
       and ap.user_id = p_user
       and a.status = 'verified'
       and ap.confirmed_at is not null
       and not ap.no_show
  );
$$;

revoke all on function private.attended_verified(uuid, uuid) from public, anon;
grant execute on function private.attended_verified(uuid, uuid) to authenticated, service_role;

-- Explicit revoke including public so default privileges cannot leave TRUNCATE open.
revoke all on public.activity_invites from public, anon, authenticated;
grant select on public.activity_invites to authenticated;
grant all on public.activity_invites to service_role;

drop policy if exists impressions_insert_participant on public.impressions;
create policy impressions_insert_participant on public.impressions
  for insert to authenticated
  with check (
    from_user = (select auth.uid())
    and private.attended_verified(activity_id, from_user)
    and private.attended_verified(activity_id, to_user)
  );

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
       and x.confirmed_at is not null and not x.no_show
       and y.confirmed_at is not null and not y.no_show
  );
$$;

create or replace function public.verified_activity_count(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null
      or p_user is null
      or private.is_blocked_between(auth.uid(), p_user)
      or (p_user <> auth.uid() and private.is_suspended(p_user))
    then 0
    else (
      select count(*)::int
        from public.activity_participants ap
        join public.activities a on a.id = ap.activity_id
       where ap.user_id = p_user and a.status = 'verified'
         and ap.confirmed_at is not null and not ap.no_show
    )
  end;
$$;

-- Tighten invite_to_activity: also block invites when p_friend is blocked with another
-- existing participant or violates same_gender_only (in either direction).
create or replace function public.invite_to_activity(p_activity uuid, p_friend uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user          uuid := auth.uid();
  v_act           public.activities%rowtype;
  v_friend_gender text;
  v_friend_same   boolean;
  v_count         int;
  v_id            uuid;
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

  select pr.gender, pr.same_gender_only
    into v_friend_gender, v_friend_same
    from public.profiles pr
   where pr.id = p_friend;
  if exists (
    select 1
      from public.activity_participants ap
      join public.profiles op on op.id = ap.user_id
     where ap.activity_id = p_activity
       and (
         private.is_blocked_between(ap.user_id, p_friend)
         or ((coalesce(v_friend_same, false) or op.same_gender_only)
             and op.gender is distinct from v_friend_gender)
       )
  ) then
    raise exception 'Nu poți invita această persoană la această activitate.';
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
