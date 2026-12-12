-- Offline Club (OC53): privacy and safety rules in the database.
--
--   private.same_gender_conflict(a, b)     the "doar același gen" rule for one pair, both sides
--                                          (same rule as web/lib/scoring/filter.ts)
--   private.has_participant_conflict(...)  someone in the activity is blocked either way, or the
--                                          same-gender rule fails for them
--   activity_cards (view)                  open activities with such a participant are hidden from
--                                          the viewer; activities the viewer joined stay visible.
--                                          Same columns as in 0008, women-only rule unchanged.
--   activity_participants_check_join       BEFORE INSERT trigger: nobody joins a generated activity
--                                          with someone blocked either way or against the
--                                          same-gender rule, whatever the insert path (join_activity,
--                                          respond_invite from 0011, anything later)
--   profiles_lock_gender                   BEFORE UPDATE trigger: once set, the gender can't be
--                                          changed by the user (women-only rules relied on it)
--   activities_guard_non_creator           BEFORE UPDATE trigger: on a non-generated activity, a
--                                          participant who is not the creator may change status only
--
-- Not changed: impressions_select_auth (0003). /api/impressions/summary reads another user's tags
-- with the user's own client, so limiting the policy to own rows would break the public profile.
--
-- Who is checked:
--   * the join trigger skips when auth.uid() is null (seed.sql / seed_v2.sql in the SQL editor,
--     service-role jobs). It can't use current_user: join_activity() is SECURITY DEFINER, so
--     current_user is the owner (postgres) on the main path. It checks new.user_id, not the caller.
--   * the gender lock and the activities guard only apply when current_user is anon or
--     authenticated, like private.profiles_guard_protected_columns (0001) and
--     private.activities_before_write (0002). Inside SECURITY DEFINER functions (join_activity,
--     leave_activity, cancel_unfilled_activities, confirm_activity_code, mark_no_shows, the OC41-OC44
--     and points functions) current_user is the owner, so they are not affected.
--
-- Safe to re-run: create or replace, drop trigger if exists.

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER: they read other users' profiles and blocks).
-- ---------------------------------------------------------------------------

-- True when a and b may not be in the same activity because of "doar același gen".
-- Someone with the option on and gender M or F only meets people of the same gender
-- (an unknown or 'X' gender counts as different). With gender null or 'X' the option
-- means nothing (onboarding turns it off for 'X'), so it filters nobody.
create or replace function private.same_gender_conflict(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles pa
      join public.profiles pb on pb.id = p_b
     where pa.id = p_a
       and (
         (pa.same_gender_only and pa.gender in ('M', 'F') and pb.gender is distinct from pa.gender)
         or (pb.same_gender_only and pb.gender in ('M', 'F') and pa.gender is distinct from pb.gender)
       )
  );
$$;

-- True when another participant of the activity is blocked by / has blocked p_user,
-- or the same-gender rule fails between them.
create or replace function private.has_participant_conflict(p_activity uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.activity_participants ap
     where ap.activity_id = p_activity
       and ap.user_id <> p_user
       and (private.is_blocked_between(ap.user_id, p_user)
            or private.same_gender_conflict(ap.user_id, p_user))
  );
$$;

revoke all on function private.same_gender_conflict(uuid, uuid)     from public;
revoke all on function private.has_participant_conflict(uuid, uuid) from public;
grant execute on function private.same_gender_conflict(uuid, uuid)     to authenticated, service_role;
grant execute on function private.has_participant_conflict(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- activity_cards: same columns, types and order as 0008 (create or replace keeps the
-- grants). Only the filter changes: an activity the viewer has not joined is hidden
-- when one of its participants is blocked either way or fails the same-gender rule.
-- Joined activities stay visible, so "my activities" and the detail page keep working.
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
        and (not a.women_only or private.can_see_women_only(auth.uid()))
        and not private.has_participant_conflict(a.id, auth.uid()))
  );

revoke all on public.activity_cards from anon, public;
grant select on public.activity_cards to authenticated;

-- ---------------------------------------------------------------------------
-- Joining a generated activity: no blocks either way, same-gender rule on both sides.
-- A trigger rather than a check in join_activity, so every insert path is covered.
-- Non-generated (v1) activities keep their own rules (0003/0008 insert policy).
-- Errors: 42501 with a Romanian message.
-- ---------------------------------------------------------------------------
create or replace function private.activity_participants_check_join()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Seeds and service-role jobs (no signed-in user) are trusted.
  if auth.uid() is null then
    return new;
  end if;
  if not exists (select 1 from public.activities a where a.id = new.activity_id and a.is_generated) then
    return new;
  end if;

  if exists (
    select 1 from public.activity_participants ap
     where ap.activity_id = new.activity_id
       and ap.user_id <> new.user_id
       and private.is_blocked_between(ap.user_id, new.user_id)
  ) then
    raise exception 'Nu te poți înscrie la această activitate.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.activity_participants ap
     where ap.activity_id = new.activity_id
       and ap.user_id <> new.user_id
       and private.same_gender_conflict(ap.user_id, new.user_id)
  ) then
    raise exception 'Nu te poți înscrie: la activitate e cineva care vrea doar persoane de același gen, sau tu ai ales asta.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists activity_participants_check_join on public.activity_participants;
create trigger activity_participants_check_join
  before insert on public.activity_participants
  for each row execute function private.activity_participants_check_join();

-- ---------------------------------------------------------------------------
-- Gender lock: setting it the first time (from null) or re-saving the same value is
-- fine (onboarding upserts the whole row); changing it is not. Seeds and SECURITY
-- DEFINER functions (current_user = owner) are not affected.
-- ---------------------------------------------------------------------------
create or replace function private.profiles_lock_gender()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and old.gender is not null
     and new.gender is distinct from old.gender then
    raise exception 'Genul nu mai poate fi schimbat după ce a fost ales.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_lock_gender on public.profiles;
create trigger profiles_lock_gender
  before update of gender on public.profiles
  for each row execute function private.profiles_lock_gender();

-- ---------------------------------------------------------------------------
-- activities: activities_update_involved (0003) lets any participant update every
-- column of a non-generated activity. Only the creator may change the details; other
-- participants may only change status (the accept route, app/api/activity/[id]/accept).
-- Generated activities can't be updated by users at all (restrictive policy, 0008).
-- Runs after activities_before_write (trigger names fire in alphabetical order), which
-- already pins created_by / created_at and recomputes chat_closes_at.
-- ---------------------------------------------------------------------------
create or replace function private.activities_guard_non_creator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and old.created_by is distinct from auth.uid()
     and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'Doar cel care a propus activitatea îi poate schimba detaliile.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists activities_guard_non_creator on public.activities;
create trigger activities_guard_non_creator
  before update on public.activities
  for each row execute function private.activities_guard_non_creator();
