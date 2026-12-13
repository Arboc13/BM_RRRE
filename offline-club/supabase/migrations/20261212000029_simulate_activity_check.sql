-- Offline Club (OC81): demo button "Simulează check-in" on the activity page.
--
--   simulate_activity_check(p_activity)  what happens at the real meeting when everyone exchanges
--                                        the 4-digit code: every joined participant is confirmed
--                                        and the activity becomes verified. Returns how many
--                                        participants this call confirmed.
--
-- Only while demo mode is on (public.demo_mode(), 0022), like simulate_challenge_success.
--
-- It makes the same two writes as public.confirm_activity_code (latest body in 0012), in the
-- same order, so the same triggers fire and nothing is written to point_events or trust directly:
--   1. activity_participants: confirmed_at = coalesce(confirmed_at, now()), no_show = false
--      -> trust_on_participant (0020) recomputes trust; points_on_participant_confirmed (0014)
--         does nothing yet, because the activity is not verified.
--   2. activities: status = 'verified'
--      -> points_on_activity_verified (0014) runs award_activity_points (0027): verified_activity,
--         offline_week, first_meeting, met_up, streak_day for every confirmed participant;
--         trust_on_activity_status (0012) recomputes trust; impressions become possible
--         (attended_verified / shared_verified_activity, 0021 / 0008); mark_no_shows (0009)
--         finds nobody unconfirmed.
-- The code window (30 min before the start until 24 h after) is skipped on purpose: that is the
-- point of the demo. activities_before_write only blocks 'verified' for anon/authenticated; this
-- function is SECURITY DEFINER (owned by postgres), so the update goes through, as in the real one.
--
-- Withdrawn people are not in activity_participants (leave_activity deletes the row), so every
-- row there is a joined participant.
--
-- Safe to run more than once.

create or replace function public.simulate_activity_check(p_activity uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_act     public.activities%rowtype;
  v_count   integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.demo_mode() then
    raise exception 'Simularea e disponibilă doar în modul demo.';
  end if;

  select * into v_act from public.activities a where a.id = p_activity for update;
  if not found or not (
    v_act.created_by is not distinct from v_user
    or exists (select 1 from public.activity_participants ap
                where ap.activity_id = p_activity and ap.user_id = v_user)
  ) then
    raise exception 'Nu participi la această activitate.' using errcode = '42501';
  end if;
  if v_act.status = 'cancelled' then
    raise exception 'Activitatea a fost anulată.' using errcode = '22023';
  end if;
  if v_act.status = 'verified' then
    return 0;
  end if;

  -- 1. Everyone "entered someone else's code": same columns as confirm_activity_code.
  update public.activity_participants
     set confirmed_at = coalesce(confirmed_at, now()),
         no_show = false
   where activity_id = p_activity
     and confirmed_at is null;
  get diagnostics v_count = row_count;

  -- 2. Verified, the same way as confirm_activity_code. The real flow needs at least 2 confirmed
  -- participants; the demo verifies even an activity with only the caller. Then there is no other
  -- confirmed person, so award_activity_points pays verified_activity / offline_week / streak_day
  -- to the caller but no first_meeting or met_up, and there is nobody to leave an impression for.
  update public.activities set status = 'verified' where id = p_activity;

  return v_count;
end;
$$;

comment on function public.simulate_activity_check(uuid) is
  'Demo only (demo_mode): confirms every participant of the activity and marks it verified, as if '
  'they had exchanged the 4-digit codes. Returns how many participants were newly confirmed.';

revoke all on function public.simulate_activity_check(uuid)    from public, anon;
grant execute on function public.simulate_activity_check(uuid) to authenticated;
