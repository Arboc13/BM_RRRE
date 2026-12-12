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

revoke all on function private.attended_verified(uuid, uuid) from public;
grant execute on function private.attended_verified(uuid, uuid) to authenticated, service_role;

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
    when auth.uid() is null or private.is_blocked_between(auth.uid(), p_user) then 0
    else (
      select count(*)::int
        from public.activity_participants ap
        join public.activities a on a.id = ap.activity_id
       where ap.user_id = p_user and a.status = 'verified'
         and ap.confirmed_at is not null and not ap.no_show
    )
  end;
$$;
